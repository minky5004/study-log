// 프로세스 주소 공간: 코드 · 데이터 · BSS · 힙 · 스택. 위쪽(높은 주소)부터 그린다
const REGIONS = [["stack", "스택"], ["heap", "힙"], ["bss", "BSS"], ["data", "데이터"], ["code", "코드"]];
const regionName = Object.fromEntries(REGIONS);
const mapView = (m, hi = []) =>
  `<div class="groups" style="flex-direction:column;align-items:stretch;max-width:420px;margin:0 auto">${REGIONS.map(([k, name]) =>
    group(`${name}${k === "stack" ? " ↓" : k === "heap" ? " ↑" : ""}`, cells(m[k].length ? m[k].map((x) => cell(x.label, hi.includes(x.id) ? "on" : "", x.sub || "")) : [cell("비어 있음", "empty")]))).join("")}</div>`;

// 1. 어디에 놓일까. 줄마다 [영역에 하는 일] — add 새로 놓기 · set 값 바꾸기 · del 없애기
const PLACE_LINES = ["int limit = 10;", "int total;", "", "int main() {", "  static int calls;", "  int n = 3;", "  int *p = malloc(n * 4);", "  total = n + limit;", "  free(p);", "  return 0;", "}"];
const PLACE = [
  { line: 0, ops: [["add", "data", "limit", "limit = 10"]], text: "처음 값이 있는 전역 변수는 데이터 영역에 놓입니다. 10이 실행 파일에 그대로 적혀 있다가 프로그램이 시작할 때 함께 올라옵니다." },
  { line: 1, ops: [["add", "bss", "total", "total = 0"]], text: "처음 값이 없는 전역 변수는 BSS 영역에 놓입니다. 실행 파일에는 크기만 적어 두고, 시작할 때 0으로 채웁니다." },
  { line: 3, ops: [["add", "code", "main", "main의 명령어"]], text: "함수의 명령어(기계어)는 코드 영역에 있습니다. 실행 중에 바뀌지 않아서 읽기만 할 수 있습니다." },
  { line: 4, ops: [["add", "bss", "calls", "calls = 0"]], text: "함수 안에 있어도 static을 붙이면 스택이 아니라 BSS에 놓입니다. 그래서 함수가 끝나도 값이 남습니다." },
  { line: 5, ops: [["add", "stack", "n", "n = 3", "main"]], text: "지역 변수는 main이 불릴 때 스택에 생깁니다." },
  { line: 6, ops: [["add", "heap", "block", "12바이트", "p가 가리킴"], ["add", "stack", "p", "p → 힙", "main"]], text: "malloc으로 받은 12바이트는 힙에 있고, 그 주소를 담는 p는 지역 변수라 스택에 있습니다. 포인터와 포인터가 가리키는 곳은 다른 영역일 수 있습니다." },
  { line: 7, ops: [["set", "bss", "total", "total = 13"]], text: "더하는 명령어는 코드 영역에서 읽고, 결과 13은 BSS의 total에 씁니다." },
  { line: 8, ops: [["del", "heap", "block"]], text: "free로 12바이트를 힙에 돌려줍니다. p에는 주소가 그대로 남아 있지만 이제 그곳을 쓰면 안 됩니다." },
  { line: 10, ops: [["del", "stack", "n"], ["del", "stack", "p"]], text: "main이 끝나면 스택의 n과 p가 사라집니다. limit · total · calls는 프로그램이 끝날 때까지 남습니다." },
];
function place(steps) {
  const m = Object.fromEntries(REGIONS.map(([k]) => [k, []])), out = [];
  for (const s of steps) {
    const hi = [];
    for (const [op, r, id, label, sub] of s.ops) {
      if (op === "add") { m[r].push({ id, label, sub }); hi.push(id); }
      else if (op === "set") { m[r].find((x) => x.id === id).label = label; hi.push(id); }
      else m[r] = m[r].filter((x) => x.id !== id);
    }
    out.push({ ...s, hi, m: JSON.parse(JSON.stringify(m)) });
  }
  return out;
}
function placeFrames() {
  const empty = Object.fromEntries(REGIONS.map(([k]) => [k, []]));
  return [{ html: code(PLACE_LINES, []) + mapView(empty), text: "프로그램을 실행하면 운영체제가 프로세스마다 주소 공간을 하나 줍니다. 한 줄씩 넘기며 무엇이 어느 영역에 놓이는지 봅니다." },
    ...place(PLACE).map((s, i) => ({ label: `${s.line + 1}번째 줄`, text: s.text, html: code(PLACE_LINES, s.line) + mapView(s.m, s.hi) }))];
}

// 2. 자라는 방향. 주소 공간 16칸(한 칸 4KB). 코드 2칸 · 데이터와 BSS 1칸 · 힙은 3번 칸부터 위로 · 스택은 맨 위에서 아래로 최대 4칸
const SPACE = 16, HEAP0 = 3, STACK_MAX = 4;
const GROW = {
  normal: [["call", "main", 1], ["malloc", "a", 2], ["call", "f", 2], ["malloc", "b", 3], ["ret"], ["call", "g", 1], ["ret"]],
  deep: [["call", "main", 1], ["call", "r", 1], ["call", "r", 1], ["call", "r", 1], ["call", "r", 1]],
  heap: [["call", "main", 1], ["malloc", "a", 3], ["malloc", "b", 3], ["malloc", "c", 3], ["malloc", "d", 3]],
};
function grow(ops) {
  const frames = [], blocks = [], out = [];
  for (const op of ops) {
    const used = (l) => l.reduce((a, x) => a + x.size, 0);
    let ok = true;
    if (op[0] === "call") { ok = used(frames) + op[2] <= STACK_MAX; if (ok) frames.push({ name: op[1], size: op[2] }); }
    else if (op[0] === "ret") frames.pop();
    else { ok = HEAP0 + used(blocks) + op[2] <= SPACE - STACK_MAX; if (ok) blocks.push({ name: op[1], size: op[2] }); }
    out.push({ op, ok, frames: frames.map((x) => ({ ...x })), blocks: blocks.map((x) => ({ ...x })), heapTop: HEAP0 + used(blocks), stackEnd: SPACE - used(frames) });
    if (!ok) break;
  }
  return out;
}
function growView(s) {
  const slot = Array(SPACE).fill(null);
  slot[0] = slot[1] = ["코드", "done"]; slot[2] = ["데이터", "done"];
  let at = HEAP0;
  (s ? s.blocks : []).forEach((b, k, all) => { for (let i = 0; i < b.size; i++) slot[at++] = [`힙 ${b.name}`, s.ok && s.op[0] === "malloc" && k === all.length - 1 ? "good" : ""]; });
  at = SPACE;
  (s ? s.frames : []).forEach((f, k, all) => { for (let i = 0; i < f.size; i++) slot[--at] = [f.name, s.ok && s.op[0] === "call" && k === all.length - 1 ? "on" : ""]; });
  return group("낮은 주소 → 높은 주소 · 한 칸 4KB", cells(slot.map((x, i) => (x ? cell(x[0], x[1]) : cell("빔", "empty", i >= SPACE - STACK_MAX ? "스택 자리" : "")))));
}
function growFrames(key) {
  const st = grow(GROW[key]);
  const frames = [{ html: growView(), text: `힙은 낮은 주소에서 위로, 스택은 맨 위에서 아래로 자랍니다. 스택은 맨 위 ${STACK_MAX}칸까지만 쓸 수 있게 정해 두었습니다.` }];
  st.forEach((s) => {
    const [kind, name, size] = s.op;
    let label, text;
    if (kind === "call") { label = `${name} 부르기`; text = s.ok ? `${name} 함수를 부르면 스택에 ${size}칸짜리 프레임이 쌓이며 아래로 내려옵니다.` : `${name} 함수를 부르려는데 스택 자리 ${STACK_MAX}칸을 다 썼습니다. 바로 아래가 비어 있어도 넘어갈 수 없어서 스택 오버플로로 프로그램이 멈춥니다.`; }
    else if (kind === "ret") { label = "돌아가기"; text = "함수가 끝나면 그 프레임만큼 스택이 다시 올라갑니다. 지역 변수는 이때 사라집니다."; }
    else { label = `malloc ${size}칸`; text = s.ok ? `힙에서 ${size}칸을 받아 ${josa(name, "이라고", "라고")} 부릅니다. 힙은 위로 자랍니다.` : `힙이 스택 자리 바로 아래까지 찼습니다. ${size}칸을 더 받을 수 없어서 malloc이 실패하고 NULL을 돌려줍니다.`; }
    const free = SPACE - STACK_MAX - s.heapTop;
    frames.push({ label, text, html: growView(s) + score(s.ok ? `스택 <b>${SPACE - s.stackEnd}칸</b> · 힙 <b>${s.heapTop - HEAP0}칸</b> · 힙이 더 쓸 수 있는 칸 <b>${free}칸</b>` : `<b>${kind === "call" ? "스택 오버플로" : "malloc 실패"}</b>`) });
  });
  return frames;
}

// 3·5. 힙 블록과 가리키는 변수. 뿌리(스택 · 전역 변수)에서 따라가 닿는 블록만 살아 있다
function reach(roots, edges) {
  const seen = new Set(), todo = [...roots];
  while (todo.length) { const x = todo.pop(); if (x == null || seen.has(x)) continue; seen.add(x); todo.push(...(edges[x] || [])); }
  return seen;
}
// 상태: frames [{fn, vars:{이름: {to: 블록 id} | {at: "프레임:변수"} | {val}}}] · blocks {id: {label, freed}} · edges {id: [id]} · statics {이름: {to}}
function judge(st) {
  const roots = [...st.frames.flatMap((f) => Object.values(f.vars)), ...Object.values(st.statics || {})].map((v) => v.to);
  const live = reach(roots, st.edges || {});
  const slots = new Set(st.frames.flatMap((f) => Object.keys(f.vars).map((n) => `${f.fn}:${n}`)));
  const leaks = Object.keys(st.blocks).filter((id) => !st.blocks[id].freed && !live.has(id));
  const dangling = st.frames.flatMap((f) => Object.entries(f.vars).filter(([, v]) => (v.to && st.blocks[v.to]?.freed) || (v.at && !slots.has(v.at))).map(([n]) => n));
  return { live, leaks, dangling };
}
const clone = (x) => JSON.parse(JSON.stringify(x));
function heapView(st, gc) {
  const j = judge(st), show = (v) => (v.to ? `→ ${st.blocks[v.to].label}` : v.at ? `→ ${v.at.split(":")[1]}의 자리` : `= ${v.val}`);
  const stack = group("스택", st.frames.length ? groups(st.frames.map((f) => group(f.fn, cells(Object.entries(f.vars).map(([n, v]) => cell(`${n} ${show(v)}`, j.dangling.includes(n) ? "bad" : "")))))) : cells([cell("비어 있음", "empty")]));
  const statics = st.statics ? group(gc ? "메서드 영역의 static 변수" : "전역 변수", cells(Object.entries(st.statics).map(([n, v]) => cell(`${n} ${show(v)}`)))) : "";
  const ids = Object.keys(st.blocks).filter((id) => !(gc && st.blocks[id].gone));
  const heap = group("힙", cells(ids.length ? ids.map((id) => { const b = st.blocks[id]; return b.freed ? cell(b.label, "done", "반납함") : j.live.has(id) ? cell(b.label, "good", "닿음") : cell(b.label, "bad", gc ? "못 닿음" : "누수"); }) : [cell("비어 있음", "empty")]));
  return groups([statics, stack, heap].filter(Boolean));
}

const LIFE = {
  heap: { lines: ["int *make() {", "  int *p = malloc(4);", "  *p = 7;", "  return p;", "}", "int main() {", "  int *q = make();", "  printf(\"%d\", *q);", "  free(q);", "}"],
    steps: [
      [6, "main 시작", (s) => s.frames.push({ fn: "main", vars: { q: { val: "?" } } }), "main이 시작하고 q가 스택에 생깁니다."],
      [1, "make 부르기", (s) => { s.blocks.b1 = { label: "7 (4바이트)" }; s.frames.push({ fn: "make", vars: { p: { to: "b1" } } }); }, "make가 힙에서 4바이트를 받아 7을 넣고, 그 주소를 p에 담습니다."],
      [3, "돌려주기", (s) => { s.frames.pop(); s.frames[0].vars.q = { to: "b1" }; }, "make가 끝나 p는 사라지지만, 힙의 블록은 free 전까지 남습니다. 돌려받은 주소가 q에 들어갑니다."],
      [7, "읽기", () => {}, "q가 가리키는 힙 블록을 읽어 7을 찍습니다. 문제없습니다."],
      [9, "free 뒤 끝", (s) => { s.blocks.b1.freed = true; s.frames.pop(); }, "다 쓴 블록을 free로 돌려주고 main이 끝납니다. 누수도, 사라진 곳을 가리키는 변수도 없습니다."],
    ] },
  stack: { lines: ["int *make() {", "  int x = 7;", "  return &amp;x;", "}", "int main() {", "  int *q = make();", "  other();", "  printf(\"%d\", *q);", "}"],
    steps: [
      [5, "main 시작", (s) => s.frames.push({ fn: "main", vars: { q: { val: "?" } } }), "main이 시작하고 q가 스택에 생깁니다."],
      [1, "make 부르기", (s) => s.frames.push({ fn: "make", vars: { x: { val: 7 } } }), "make의 지역 변수 x = 7은 스택의 make 프레임에 있습니다."],
      [2, "돌려주기", (s) => { s.frames.pop(); s.frames[0].vars.q = { at: "make:x" }; }, "x의 주소를 돌려주지만, make가 끝나는 순간 그 프레임은 사라집니다. q는 이제 아무것도 아닌 자리를 가리킵니다."],
      [6, "other 부르기", (s) => s.frames.push({ fn: "other", vars: { y: { val: 99 } } }), "다음 함수 other가 같은 스택 자리를 씁니다. q가 가리키던 곳에 다른 값(예: 99)이 덮어씌워집니다."],
      [7, "읽기", (s) => s.frames.pop(), "q로 읽으면 7이 나온다는 보장이 없습니다. 무엇이 나올지 알 수 없어서 이런 버그는 찾기 어렵습니다."],
    ] },
  leak: { lines: ["for (int i = 0; i < 3; i++) {", "  int *p = malloc(4);", "  *p = i;", "}", "// free를 한 번도 안 함"],
    steps: [0, 1, 2].flatMap((i) => [[1, `${i + 1}번째 malloc`, (s) => { if (!s.frames.length) s.frames.push({ fn: "main", vars: {} }); s.blocks[`b${i}`] = { label: `${i} (4바이트)` }; s.frames[0].vars.p = { to: `b${i}` }; },
      i ? "p에 새 주소를 넣으면 앞에서 받은 블록의 주소는 어디에도 남지 않습니다. 그 블록은 다시 쓸 수도 돌려줄 수도 없습니다." : "힙에서 4바이트를 받아 p에 담습니다."]]).concat([[3, "반복 끝", (s) => delete s.frames[0].vars.p, "반복이 끝나 p도 사라졌습니다. 받은 블록 셋 모두 아무도 가리키지 않는데 반납되지 않았습니다. 이것이 메모리 누수입니다."]]) },
};
function lifeFrames(key) {
  const { lines, steps } = LIFE[key], st = { frames: [], blocks: {} };
  const frames = [{ html: code(lines, []) + heapView(st), text: "함수가 끝날 때 스택의 지역 변수는 저절로 사라지지만, 힙의 블록은 free를 불러야 사라집니다." }];
  steps.forEach(([line, label, run, text], i) => {
    run(st);
    const j = judge(st), end = i === steps.length - 1;
    frames.push({ label, text, html: code(lines, line) + heapView(st) + (end ? score(`누수 <b>${j.leaks.length}개</b> · 사라진 곳을 가리키는 변수 <b>${j.dangling.length}개</b>`) : "") });
  });
  return frames;
}

// 4. 같은 프로그램을 둘 실행하면. 영역마다 페이지 수
const PAGES = [["코드", 2], ["데이터", 1], ["힙", 1], ["스택", 1]];
function share(n, shareCode) {
  let next = 0;
  const tables = [], codeFrames = [];
  for (let p = 0; p < n; p++) {
    const t = [];
    for (const [name, k] of PAGES) for (let i = 0; i < k; i++) {
      if (name === "코드" && shareCode && p > 0) t.push({ name, frame: codeFrames[i], shared: true });
      else { const f = next++; if (name === "코드") codeFrames.push(f); t.push({ name, frame: f, shared: name === "코드" && shareCode && n > 1 }); }
    }
    tables.push(t);
  }
  return { tables, used: next };
}
function shareFrames(key) {
  const view = (r, upto, hi) => groups(r.tables.slice(0, upto).map((t, p) => group(`프로세스 ${"AB"[p]}의 페이지 테이블`, cells(t.map((x) => cell(`${x.name} → ${x.frame}`, hi && x.name === "코드" ? "bad" : x.shared && upto > 1 ? "good" : "", upto < 2 ? "" : x.shared ? "같은 프레임" : "따로"))))));
  if (key === "write") {
    const r = share(1, true);
    return [{ html: code(["void (*f)() = main;", "*(char *)f = 0;  // 코드에 쓰기"], []) + view(r, 1), text: "코드 영역의 페이지는 페이지 테이블에 읽기 전용으로 적혀 있습니다." },
      { label: "코드에 쓰기", html: code(["void (*f)() = main;", "*(char *)f = 0;  // 코드에 쓰기"], 1) + view(r, 1, true) + score("<b>트랩</b> — 읽기 전용 페이지에 쓰기"), text: "명령어가 있는 곳에 쓰려 하면 MMU가 트랩을 일으키고, 운영체제가 프로그램을 멈춥니다. 코드를 바꿀 수 없으니 여러 프로세스가 안심하고 나눠 쓸 수 있습니다." }];
  }
  const one = share(1, key === "share"), two = share(2, key === "share");
  return [{ html: view(one, 1) + score(`쓰는 프레임 <b>${one.used}개</b>`), text: `프로세스 A의 코드 ${PAGES[0][1]}페이지 · 데이터 · 힙 · 스택이 프레임 ${one.used}개에 올라가 있습니다.` },
    { label: "같은 프로그램 하나 더", html: view(two, 2) + score(`쓰는 프레임 <b>${two.used}개</b>`),
      text: key === "share" ? `같은 프로그램이라 코드는 똑같습니다. B의 코드 페이지는 A가 쓰는 프레임을 그대로 가리키고, 값이 저마다 다른 데이터 · 힙 · 스택만 새 프레임을 받습니다. 프레임 ${one.used * 2}개가 아니라 ${two.used}개면 됩니다.` : `코드까지 따로 올리면 같은 내용이 메모리에 두 번 들어가 프레임이 ${two.used}개 듭니다.` }];
}

// 5. 자바에서는. 객체는 힙 · 참조 변수는 스택 · static 변수는 메서드 영역. free 대신 GC가 못 닿는 객체를 치운다
const JAVA = {
  plain: ["void order() {", "  Item a = new Item(\"책\");", "  Item b = new Item(\"펜\");", "  a.next = b;", "  b = null;", "}", "// order가 끝난 뒤 GC"],
  cache: ["static List&lt;Item&gt; cache = new ArrayList&lt;&gt;();", "void order() {", "  Item a = new Item(\"책\");", "  cache.add(a);", "}", "// order가 끝난 뒤 GC"],
};
function javaFrames(key) {
  const lines = JAVA[key], st = { frames: [], blocks: {}, edges: {}, statics: key === "cache" ? { cache: { to: "list" } } : undefined };
  if (key === "cache") st.blocks.list = { label: "ArrayList" };
  const steps = key === "plain" ? [
    [0, "order 부르기", (s) => s.frames.push({ fn: "order", vars: {} }), "order가 불리면 스택에 프레임이 생깁니다. 자바는 스레드마다 스택이 따로 있습니다."],
    [1, "new 책", (s) => { s.blocks.o1 = { label: "Item 책" }; s.frames[0].vars.a = { to: "o1" }; }, "new로 만든 객체는 늘 힙에 있고, 스택의 a에는 그 객체를 가리키는 참조만 들어 있습니다."],
    [2, "new 펜", (s) => { s.blocks.o2 = { label: "Item 펜" }; s.frames[0].vars.b = { to: "o2" }; }, "펜 객체도 힙에 생기고 b가 가리킵니다."],
    [3, "a.next = b", (s) => { s.edges.o1 = ["o2"]; }, "책 객체가 펜 객체를 가리킵니다. 객체끼리 가리키는 선은 힙 안에 있습니다."],
    [4, "b = null", (s) => { s.frames[0].vars.b = { val: "null" }; }, "b가 null이 되어도 책 → 펜으로 따라가면 닿으니 펜은 아직 살아 있습니다."],
    [5, "order 끝", (s) => s.frames.pop(), "order가 끝나 a도 사라졌습니다. 이제 스택에서 출발해 닿을 수 있는 객체가 없습니다."],
  ] : [
    [1, "order 부르기", (s) => s.frames.push({ fn: "order", vars: {} }), "static 변수 cache는 메서드 영역에 있어서 프로그램이 도는 내내 남아 있습니다. 가리키는 목록 객체는 힙에 있습니다."],
    [2, "new 책", (s) => { s.blocks.o1 = { label: "Item 책" }; s.frames[0].vars.a = { to: "o1" }; }, "책 객체가 힙에 생기고 a가 가리킵니다."],
    [3, "cache.add(a)", (s) => { s.edges.list = ["o1"]; }, "목록에 넣으면 목록 객체도 책을 가리킵니다."],
    [4, "order 끝", (s) => s.frames.pop(), "order가 끝나 a는 사라졌지만, static 변수 cache → 목록 → 책으로 여전히 닿습니다."],
  ];
  const frames = [{ html: code(lines, []) + heapView(st, true), text: "자바에는 free가 없습니다. 가비지 컬렉터(GC)가 스택과 static 변수에서 출발해 따라갈 수 없는 객체를 찾아 치웁니다." }];
  steps.forEach(([line, label, run, text]) => { run(st); frames.push({ label, text, html: code(lines, line) + heapView(st, true) }); });
  const before = judge(st);
  before.leaks.forEach((id) => (st.blocks[id].gone = true));
  const left = Object.keys(st.blocks).filter((id) => !st.blocks[id].gone).length;
  frames.push({ label: "GC 실행", html: code(lines, lines.length - 1) + heapView(st, true) + score(`치운 객체 <b>${before.leaks.length}개</b> · 남은 객체 <b>${left}개</b>`),
    text: before.leaks.length ? `닿을 수 없는 객체 ${before.leaks.length}개를 GC가 치웁니다. 책이 펜을 가리키고 있어도, 둘 다 바깥에서 닿지 않으면 함께 치웁니다.` : "모든 객체에 아직 닿을 수 있어서 GC는 아무것도 치우지 못합니다. 목록에 계속 넣기만 하면 힙이 차오릅니다. GC가 있어도 생기는 자바의 메모리 누수입니다." });
  return frames;
}

const ADDRESS_SPACE = [
{ name: "어디에 놓일까",
  head: "변수마다 사는 곳이 정해져 있다",
  sub: "운영체제는 프로세스마다 주소 공간을 하나 주고, 그 안을 코드 · 데이터 · BSS · 힙 · 스택으로 나눠 씁니다. 짧은 C 프로그램을 한 줄씩 실행해 봅니다.",
  show: () => play(placeFrames()),
  items: [
    ["다섯 영역", `<p><b>코드</b>는 명령어, <b>데이터</b>는 처음 값이 있는 전역 · static 변수, <b>BSS</b>는 처음 값이 없는 전역 · static 변수, <b>힙</b>은 실행 중에 malloc이나 new로 받는 메모리, <b>스택</b>은 함수 호출마다 생기는 지역 변수와 돌아갈 주소입니다.</p>`],
    ["데이터와 BSS를 왜 나눌까", `<p>처음 값이 있으면 그 값을 실행 파일에 적어 둬야 하지만, 처음 값이 없으면 "몇 바이트를 0으로" 라고만 적으면 됩니다. 큰 배열을 전역으로 선언해도 실행 파일이 커지지 않습니다.</p>`],
    ["포인터와 가리키는 곳", `<p><code>int *p = malloc(12)</code>에서 p는 지역 변수라 스택에 있고, 12바이트는 힙에 있습니다. "포인터는 힙에 있다" 라고 외우면 틀립니다.</p>`],
    ["주소 공간은 가상 주소", `<p>여기서 말하는 주소는 프로세스가 보는 논리 주소입니다. 프로세스마다 같은 주소를 써도 페이지 테이블이 서로 다른 물리 메모리로 바꿔 주므로 겹치지 않습니다.</p>`],
  ],
  sum: "명령어는 코드, 전역 · static 변수는 데이터와 BSS, malloc · new는 힙, 지역 변수는 스택에 놓인다" },

{ name: "자라는 방향",
  head: "힙은 위로, 스택은 아래로 자란다",
  sub: "힙과 스택은 실행 중에 크기가 바뀌어서 서로 반대쪽 끝에서 자라게 둡니다. 가운데 빈 곳을 둘이 나눠 씁니다.",
  show: () => choose([["보통", "normal"], ["재귀가 깊으면", "deep"], ["힙을 많이 쓰면", "heap"]], (k) => play(growFrames(k))),
  items: [
    ["왜 반대 방향일까", `<p>둘 다 얼마나 커질지 미리 모릅니다. 서로 마주 보고 자라게 하면 한쪽이 적게 쓸 때 다른 쪽이 그 자리를 쓸 수 있습니다.</p>`],
    ["스택에는 한도가 있다", `<p>실제로는 스택이 힙과 만날 때까지 자라지 않습니다. 스레드마다 스택 크기가 정해져 있어서(리눅스 기본 8MB, 자바는 -Xss로 정함) 그 한도를 넘으면 스택 오버플로가 납니다. 깊은 재귀나 아주 큰 지역 배열이 흔한 원인입니다.</p>`],
    ["힙이 모자라면", `<p>C의 malloc은 NULL을, 자바는 OutOfMemoryError를 냅니다. 힙은 운영체제에 더 달라고 해서 늘릴 수 있고, 스택보다 훨씬 크게 쓸 수 있습니다.</p>`],
    ["스택이 빠른 이유", `<p>스택은 스택 포인터 하나만 움직이면 자리를 만들고 지울 수 있습니다. 힙은 맞는 빈 자리를 찾고, 다 쓰면 돌려주는 관리가 필요해서 느립니다.</p>`],
  ],
  sum: "힙과 스택은 반대 방향으로 자라고, 스택은 한도를 넘으면 오버플로, 힙은 모자라면 할당 실패가 난다" },

{ name: "함수가 끝나면",
  head: "스택은 저절로 치워지고, 힙은 치워 줘야 한다",
  sub: "지역 변수는 함수가 끝나면 사라지지만, 힙의 블록은 free를 부를 때까지 남습니다. 이 차이에서 흔한 버그 두 가지가 나옵니다.",
  show: () => choose([["힙 주소를 돌려주면", "heap"], ["지역 변수 주소를 돌려주면", "stack"], ["free를 잊으면", "leak"]], (k) => play(lifeFrames(k))),
  items: [
    ["지역 변수의 주소를 돌려주면", `<p>함수가 끝나면 그 프레임 자리는 다음 함수가 다시 씁니다. 사라진 자리를 가리키는 포인터(댕글링 포인터)로 읽으면 무엇이 나올지 알 수 없습니다.</p>`],
    ["메모리 누수", `<p>힙 블록의 주소를 잃어버리면 다시 쓸 수도 돌려줄 수도 없습니다. 오래 도는 서버에서 조금씩 쌓이면 결국 메모리가 모자랍니다. 프로세스가 끝나면 운영체제가 주소 공간을 통째로 회수합니다.</p>`],
    ["free한 뒤에 쓰면", `<p>돌려준 블록은 다음 malloc이 다른 용도로 줄 수 있습니다. 그 뒤에 옛 포인터로 쓰면 남의 데이터를 망가뜨립니다. 보안 취약점으로도 자주 이어집니다.</p>`],
  ],
  sum: "스택의 지역 변수는 함수와 함께 사라지고, 힙은 직접 돌려줘야 하며, 잊으면 누수가 생긴다" },

{ name: "왜 나눴을까",
  head: "바뀌지 않는 부분은 나눠 쓸 수 있다",
  sub: "영역을 나누면 영역마다 다르게 다룰 수 있습니다. 같은 프로그램을 두 번 실행했을 때 프레임이 몇 개 드는지 봅니다.",
  show: () => choose([["코드를 나눠 쓰면", "share"], ["나눠 쓰지 않으면", "copy"], ["코드에 쓰려 하면", "write"]], (k) => play(shareFrames(k))),
  items: [
    ["코드는 같이 쓴다", `<p>같은 프로그램이면 명령어가 똑같고 읽기만 하므로, 운영체제는 코드 페이지를 한 번만 올리고 여러 프로세스의 페이지 테이블이 같은 프레임을 가리키게 합니다. 공유 라이브러리도 같은 방법으로 나눠 씁니다.</p>`],
    ["값이 다른 곳은 따로", `<p>데이터 · 힙 · 스택은 프로세스마다 값이 다르니 따로 둡니다. fork로 만든 자식 프로세스는 처음엔 부모의 페이지를 같이 보다가, 어느 한쪽이 쓰는 순간에만 복사합니다(copy-on-write).</p>`],
    ["영역마다 권한이 다르다", `<p>코드는 읽기 · 실행만, 데이터 · 힙 · 스택은 읽기 · 쓰기만 허락합니다. 스택에 넣은 데이터를 명령어처럼 실행하게 만드는 공격을 이렇게 막습니다.</p>`],
    ["스레드는", `<p>한 프로세스의 스레드들은 코드 · 데이터 · 힙을 함께 쓰고, 스택만 스레드마다 따로 가집니다. 함수 호출 흐름이 스레드마다 다르기 때문입니다.</p>`],
  ],
  sum: "읽기만 하는 코드는 프로세스끼리 나눠 쓰고, 값이 다른 데이터 · 힙 · 스택은 따로 둔다" },

{ name: "자바에서는",
  head: "free 대신 GC가 못 닿는 객체를 치운다",
  sub: "JVM도 같은 생각으로 메모리를 나눕니다. 객체는 힙, 참조 변수는 스레드마다 있는 스택, 클래스 정보와 static 변수는 메서드 영역에 있습니다.",
  show: () => choose([["그냥 끝나면", "plain"], ["static 목록에 넣으면", "cache"]], (k) => play(javaFrames(k))),
  items: [
    ["닿을 수 있느냐로 판단한다", `<p>GC는 스택의 참조 변수와 static 변수 같은 뿌리(GC root)에서 출발해 참조를 따라갑니다. 끝까지 닿지 않는 객체만 쓰레기로 봅니다. 서로를 가리키는 객체 둘이어도 바깥에서 닿지 않으면 치웁니다.</p>`],
    ["자바에도 누수가 있다", `<p>static 컬렉션이나 오래 사는 캐시에 넣고 빼지 않으면 계속 닿을 수 있어서 GC가 치우지 못합니다. 쓰지 않는데 참조만 남은 객체가 자바의 메모리 누수입니다.</p>`],
    ["기본형 지역 변수", `<p><code>int n = 3</code>처럼 기본형 지역 변수는 값 자체가 스택에 있습니다. 객체를 가리키는 변수만 참조가 스택에 있고 객체는 힙에 있습니다.</p>`],
    ["힙과 스택의 오류", `<p>힙이 모자라면 OutOfMemoryError, 스택 한도를 넘으면 StackOverflowError가 납니다. 오류 이름만 봐도 어느 영역의 문제인지 알 수 있습니다.</p>`],
  ],
  sum: "자바는 객체를 힙에, 참조를 스택에 두고, 뿌리에서 닿지 않는 객체를 GC가 치운다" },
];
