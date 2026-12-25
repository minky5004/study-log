// 노드 { v 값, l 왼쪽, r 오른쪽 }. 바꾸는 함수는 새 트리를 돌려준다
const node = (v, l = null, r = null) => ({ v, l, r });
const insert = (t, v) => (!t ? node(v) : v < t.v ? { ...t, l: insert(t.l, v) } : v > t.v ? { ...t, r: insert(t.r, v) } : t);
const make = (values) => values.reduce(insert, null);
const inorder = (t) => (t ? [...inorder(t.l), t.v, ...inorder(t.r)] : []);
const flat = (t, d = 0) => (t ? [{ ...t, d }, ...flat(t.l, d + 1), ...flat(t.r, d + 1)] : []);
const path = (t, v) => (!t ? [] : [t.v, ...(v === t.v ? [] : path(v < t.v ? t.l : t.r, v))]);
const at = (t, v) => flat(t).find((n) => n.v === v);
// 가로 자리는 중위 순회 순서. keys 를 넘기면 노드가 늘고 줄어도 자리가 그대로다
const view = (t, color = {}, keys = inorder(t)) => drawTree(flat(t).map((n) => ({ id: n.v, t: n.v, d: n.d, x: keys.length > 1 ? keys.indexOf(n.v) / (keys.length - 1) : 0.5, cls: color[n.v] || "" })), flat(t).flatMap((n) => [n.l, n.r].filter(Boolean).map((k) => [n.v, k.v])));
const BASE = make([50, 30, 70, 20, 40, 60, 80]);

// 1. 찾기. 한 번 견줄 때마다 한쪽을 통째로 버린다
function findFrames(v) {
  const way = path(BASE, v), all = inorder(BASE), hit = way.at(-1) === v;
  const alive = (k) => { let t = BASE; for (const x of way.slice(0, k)) t = v < x ? t.l : v > x ? t.r : t; return inorder(t); };
  return [{ html: view(BASE) + score(`남은 후보 <b>${all.length}개</b>`), text: `${josa(v, "을", "를")} 찾습니다. 맨 위에서 시작합니다.` },
    ...way.map((x, k) => {
      const left = alive(k + 1), same = x === v;
      return { label: `${josa(x, "과", "와")} 견주기`, html: view(BASE, { ...paint(all.filter((n) => !left.includes(n)), "done"), [x]: same ? "good" : "on" }) + score(`견준 횟수 <b>${k + 1}번</b> · 남은 후보 <b>${same ? 0 : left.length}개</b>`),
        text: same ? `${josa(v, "을", "를")} 찾았습니다. 노드 ${all.length}개 가운데 ${k + 1}개만 봤습니다.` : `${josa(v, "은", "는")} ${x}보다 ${v < x ? "작으니 왼쪽" : "크니 오른쪽"}으로 갑니다. ${v < x ? "오른쪽" : "왼쪽"}은 볼 필요가 없습니다.` };
    }),
    ...(hit ? [] : [{ label: "아래로 가기", html: view(BASE, paint(all, "done")) + score(`견준 횟수 <b>${way.length}번</b> · 결과 <b>없음</b>`), text: `${way.at(-1)}의 ${v < way.at(-1) ? "왼쪽" : "오른쪽"}에 아무것도 없습니다. 있었다면 바로 이 자리이니, ${josa(v, "은", "는")} 이 트리에 없습니다.` }])];
}

// 2. 규칙 검사. 위에서 내려오며 들어갈 수 있는 범위를 좁힌다
const TRAP = node(50, node(30, node(20), node(60)), node(70, null, node(80)));
function inspect(t, low = -Infinity, high = Infinity) {
  if (!t) return [];
  const ok = low < t.v && t.v < high, me = { v: t.v, low, high, ok };
  return ok ? [me, ...inspect(t.l, low, t.v), ...inspect(t.r, t.v, high)] : [me];
}
function ruleFrames(key) {
  const tree = key === "good" ? BASE : TRAP, all = inspect(tree), stop = all.findIndex((x) => !x.ok), log = stop < 0 ? all : all.slice(0, stop + 1), line = inorder(tree);
  const span = ({ low, high }) => [low > -Infinity ? `${low}보다 크고` : "", high < Infinity ? `${high}보다 작아야 함` : ""].filter(Boolean).join(" ").replace(/크고$/, "커야 함") || "제한 없음";
  const drop = line.findIndex((v, i) => i && v < line[i - 1]);
  return [{ html: view(tree), text: "이 트리가 이진 탐색 트리가 맞는지 위에서부터 확인합니다. 부모와 자식만 견주면 모두 맞아 보입니다." },
    ...log.map((x, k) => ({ label: `${x.v} 확인`, html: view(tree, { ...paint(log.slice(0, k).map((y) => y.v), "done"), [x.v]: x.ok ? "good" : "bad" }) + score(`${x.v}의 범위 <b>${span(x)}</b>`),
      text: x.ok ? (k ? `${josa(x.v, "은", "는")} 범위 안에 있습니다.` : `맨 위에는 어떤 값이든 올 수 있습니다. 이제 왼쪽은 모두 ${x.v}보다 작아야 하고 오른쪽은 모두 커야 합니다.`) : `${josa(x.v, "은", "는")} 부모와는 맞지만 ${x.v >= x.high ? `${x.high}의 왼쪽에 있는데 ${x.high}보다 큽니다` : `${x.low}의 오른쪽에 있는데 ${x.low}보다 작습니다`}. 규칙이 깨졌습니다.` })),
    { label: "중위 순회로 확인", html: view(tree) + group("왼쪽, 자기, 오른쪽 순서로 읽은 값", cells(line.map((v, i) => cell(v, drop > 0 && (i === drop || i === drop - 1) ? "bad" : "")))) + score(drop < 0 ? "작은 것부터 나옴 · <b>이진 탐색 트리</b>" : "순서가 뒤집힘 · <b>이진 탐색 트리가 아님</b>"),
      text: drop < 0 ? "중위 순회로 읽으면 작은 값부터 차례로 나옵니다. 규칙을 지켰다는 뜻입니다." : `${line[drop - 1]} 다음에 ${josa(line[drop], "이", "가")} 나와 순서가 뒤집혔습니다. 맨 위에서 ${josa(line[drop - 1], "을", "를")} 찾으면 오른쪽으로 가 버려 찾지 못합니다.` }];
}

// 3. 넣기. 같은 값을 정렬된 배열 · 연결 리스트에도 넣어 본다
const NEW = 45;
function arrayInsert(list, v) {
  const seen = [];
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; seen.push(mid); if (v < list[mid]) hi = mid; else lo = mid + 1; }
  return { seen, spot: lo, moved: list.length - lo, out: [...list.slice(0, lo), v, ...list.slice(lo)] };
}
function listInsert(list, v) {
  const spot = list.findIndex((x) => x > v), end = spot < 0 ? list.length : spot;
  return { seen: list.slice(0, end + 1).map((_, i) => i), spot: end, moved: 0, out: [...list.slice(0, end), v, ...list.slice(end)] };
}
function insertFrames(key) {
  const list = inorder(BASE);
  if (key === "tree") {
    const way = path(BASE, NEW), after = insert(BASE, NEW), keys = inorder(after), up = way.at(-1);
    return [{ html: view(BASE, {}, keys), text: `${josa(NEW, "을", "를")} 넣습니다. 찾을 때처럼 내려가다 빈자리를 만나면 거기가 들어갈 자리입니다.` },
      ...way.map((x, k) => ({ label: `${josa(x, "과", "와")} 견주기`, html: view(BASE, { ...paint(way.slice(0, k), "done"), [x]: "on" }, keys) + score(`견준 횟수 <b>${k + 1}번</b>`), text: `${josa(NEW, "은", "는")} ${x}보다 ${NEW < x ? "작으니 왼쪽" : "크니 오른쪽"}입니다.${x === up ? " 그런데 그 자리가 비어 있습니다." : ""}` })),
      { label: `${NEW} 넣기`, html: view(after, { [NEW]: "good" }, keys) + score(`견준 횟수 <b>${way.length}번</b> · 옮긴 값 <b>0개</b>`), text: `${up}의 ${NEW < up ? "왼쪽" : "오른쪽"}에 잇기만 하면 끝입니다. 다른 값은 움직이지 않습니다.` }];
  }
  const isArray = key === "array", r = (isArray ? arrayInsert : listInsert)(list, NEW);
  const row = (values, color = {}) => group(isArray ? "정렬된 배열" : "정렬된 연결 리스트 · 앞에서부터만 갈 수 있음", cells(values.map((v, i) => cell(v ?? "빔", v === null ? "empty" : color[i] || ""))));
  const start = [{ html: row(list), text: isArray ? `정렬된 배열에 ${josa(NEW, "을", "를")} 넣습니다. 가운데부터 견주며 자리를 찾습니다.` : `연결 리스트에 ${josa(NEW, "을", "를")} 넣습니다. 가운데로 바로 갈 수 없으니 앞에서부터 하나씩 봅니다.` },
    ...r.seen.map((i, k) => ({ label: `${josa(list[i], "과", "와")} 견주기`, html: row(list, { ...paint(r.seen.slice(0, k), "done"), [i]: "on" }) + score(`견준 횟수 <b>${k + 1}번</b>`),
      text: `${josa(NEW, "은", "는")} ${list[i]}보다 ${NEW < list[i] ? "작습니다" : "큽니다"}.${k === r.seen.length - 1 ? ` 들어갈 자리는 ${list[r.spot - 1]}과 ${list[r.spot]} 사이입니다.` : ""}` }))];
  const shifts = isArray ? Array.from({ length: r.moved }, (_, k) => {
    const from = list.length - 1 - k, now = [...list.slice(0, from), null, ...list.slice(from)];
    return { label: `${list[from]} 밀기`, html: row(now, { [from + 1]: "bad" }) + score(`견준 횟수 <b>${r.seen.length}번</b> · 옮긴 값 <b>${k + 1}개</b>`), text: `자리를 비우려고 ${josa(list[from], "을", "를")} 한 칸 뒤로 밉니다.` };
  }) : [];
  return [...start, ...shifts, { label: `${NEW} 넣기`, html: row(r.out, { [r.spot]: "good" }) + score(`견준 횟수 <b>${r.seen.length}번</b> · 옮긴 값 <b>${r.moved}개</b>`), text: isArray ? `뒤에 있던 ${r.moved}개를 모두 민 뒤에야 넣었습니다. 값이 많을수록 미는 일이 늘어납니다.` : `옮긴 값은 없지만 자리를 찾느라 앞에서부터 ${r.seen.length}개를 봤습니다. 값이 많을수록 찾는 일이 늘어납니다.` }];
}

// 4. 지우기
const FULL = make([50, 30, 70, 20, 40, 60, 80, 65]);
const least = (t) => (t.l ? least(t.l) : t.v);
function remove(t, v) {
  if (!t) return null;
  if (v !== t.v) return v < t.v ? { ...t, l: remove(t.l, v) } : { ...t, r: remove(t.r, v) };
  if (!t.l || !t.r) return t.l || t.r;
  const next = least(t.r);
  return { v: next, l: t.l, r: remove(t.r, next) };
}
function removeFrames(v) {
  const keys = inorder(FULL), n = at(FULL, v), kids = [n.l, n.r].filter(Boolean), after = remove(FULL, v), next = kids.length === 2 ? least(n.r) : null;
  const plan = ["자식이 없으니 그냥 떼어 내면 됩니다.", `자식이 ${kids[0]?.v} 하나뿐이니 그 자식을 올리면 됩니다.`, "자식이 둘이라 그냥 떼면 두 조각이 남습니다. 이 자리를 대신할 값이 필요합니다."][kids.length];
  const end = [`${josa(v, "을", "를")} 떼어 냈습니다. 다른 노드는 그대로입니다.`, `${josa(v, "이", "가")} 있던 자리에 ${josa(kids[0]?.v, "을", "를")} 이었습니다. ${kids[0]?.v} 아래에 무엇이 있든 통째로 따라옵니다.`,
    next && `${v} 자리에 ${josa(next, "을", "를")} 놓았습니다.${at(FULL, next).r ? ` ${josa(next, "이", "가")} 있던 자리는 그 자식 ${josa(at(FULL, next).r.v, "이", "가")} 채웁니다.` : ""}`][kids.length];
  const hunt = next === null ? [] : [{ label: "대신할 값 찾기", html: view(FULL, { ...paint(path(n.r, next).slice(0, -1), "done"), [next]: "good", [v]: "bad" }, keys) + score(`${v}보다 큰 값 가운데 가장 작은 값 <b>${next}</b>`), text: `오른쪽으로 한 번 간 뒤 왼쪽 끝까지 내려가면 ${v}의 바로 다음 값인 ${josa(next, "이", "가")} 나옵니다. 이 값이면 왼쪽보다 크고 오른쪽보다 작습니다.` }];
  return [{ html: view(FULL, {}, keys), text: `${josa(v, "을", "를")} 지우려고 합니다. 먼저 찾아 내려갑니다.` },
    { label: `${v} 찾기`, html: view(FULL, { ...paint(path(FULL, v).slice(0, -1), "done"), [v]: "bad" }, keys) + score(`자식 <b>${kids.length}개</b>`), text: `${josa(v, "을", "를")} 찾았습니다. ${plan}` },
    ...hunt,
    { label: `${v} 지우기`, html: view(after, next ? { [next]: "good" } : kids.length ? { [kids[0].v]: "good" } : {}, keys), text: end },
    { label: "순서 확인", html: view(after, {}, keys) + group("중위 순회", cells(inorder(after).map((x) => cell(x)))), text: `지운 뒤에도 작은 값부터 차례로 나옵니다. 규칙이 지켜졌습니다.` }];
}

// 5. 넣는 순서와 모양
const ORDER = { mix: [40, 20, 60, 10, 30, 50, 70], sorted: [10, 20, 30, 40, 50, 60, 70], zigzag: [10, 70, 20, 60, 30, 50, 40] };
const heightOf = (t) => Math.max(...flat(t).map((n) => n.d));
const average = (t) => flat(t).reduce((a, n) => a + n.d + 1, 0) / flat(t).length;
function shapeFrames(key) {
  const list = ORDER[key], keys = [...list].sort((a, b) => a - b), trees = list.map((_, i) => make(list.slice(0, i + 1))), last = trees.at(-1);
  return trees.map((t, i) => ({ label: `${list[i]} 넣기`, html: view(t, { [list[i]]: "on" }, keys) + score(i === list.length - 1 ? `높이 <b>${heightOf(t)}</b> · 하나를 찾을 때 평균 <b>${average(t).toFixed(1)}번</b> 견줌` : `높이 <b>${heightOf(t)}</b>`),
    text: i === 0 ? `${list.join(", ")} 순서로 넣겠습니다. 처음 넣은 ${josa(list[0], "이", "가")} 맨 위에 자리 잡습니다.`
      : i === list.length - 1 ? { mix: `양쪽이 고르게 찼습니다. 가장 깊은 값도 ${heightOf(last) + 1}번이면 찾습니다.`, sorted: "오른쪽으로만 이어졌습니다. 연결 리스트와 다를 것이 없어, 끝의 값은 모두 봐야 찾습니다.", zigzag: "양쪽을 오가며 꺾였을 뿐 한 층에 하나씩인 것은 같습니다. 높이도 정렬된 순서로 넣었을 때와 같습니다." }[key]
      : `${josa(list[i], "을", "를")} ${path(t, list[i]).at(-2)}의 ${list[i] < path(t, list[i]).at(-2) ? "왼쪽" : "오른쪽"}에 넣습니다.` }));
}

// 6. 범위로 찾기. 범위 밖으로 벗어난 쪽은 들어가지 않는다
function between(t, lo, hi) {
  if (!t) return [];
  if (t.v < lo) return [{ v: t.v, kind: "small", skip: inorder(t.l) }, ...between(t.r, lo, hi)];
  if (t.v > hi) return [{ v: t.v, kind: "big", skip: inorder(t.r) }, ...between(t.l, lo, hi)];
  return [...between(t.l, lo, hi), { v: t.v, kind: "take", skip: [] }, ...between(t.r, lo, hi)];
}
const RANGE = { mid: [35, 65], low: [0, 25], all: [0, 100] };
function rangeFrames(key) {
  const [lo, hi] = RANGE[key], log = between(BASE, lo, hi), n = inorder(BASE).length;
  return [{ html: view(BASE), text: key === "all" ? "값을 모두 작은 것부터 꺼내겠습니다. 왼쪽을 다 마친 뒤에 자기를 꺼냅니다." : `${lo ? `${lo}부터 ` : ""}${hi}까지의 값을 모두 찾겠습니다. 맨 위에서 시작해 필요한 쪽으로만 내려갑니다.` },
    ...log.map((e, k) => {
      const done = log.slice(0, k + 1), got = done.filter((x) => x.kind === "take").map((x) => x.v), skipped = done.flatMap((x) => x.skip);
      return { label: `${e.v} 보기`, html: view(BASE, { ...paint([...skipped, ...done.filter((x) => x.kind !== "take").map((x) => x.v)], "done"), ...paint(got, "good"), ...(e.kind === "take" ? {} : { [e.v]: "bad" }) }) + group("찾은 값", cells(got.length ? got.map((v) => cell(v, "good")) : [cell("없음", "empty")])) + score(`들른 노드 <b>${k + 1}개</b> · 들르지 않고 버린 노드 <b>${skipped.length}개</b>`),
        text: (e.kind === "take" ? `${josa(e.v, "은", "는")} 범위 안이니 꺼냅니다.` : `${josa(e.v, "은", "는")} ${e.kind === "small" ? `${lo}보다 작습니다` : `${hi}보다 큽니다`}. ${e.skip.length ? `${e.kind === "small" ? "왼쪽은 더 작으니" : "오른쪽은 더 크니"} 보지 않고 버립니다.` : "버릴 아래쪽은 없습니다."}`) + (k === log.length - 1 ? ` 끝났습니다. ${got.length}개가 작은 것부터 나왔${log.length < n ? `고 노드 ${n}개 가운데 ${log.length}개만 들렀습니다` : "습니다"}.` : "") };
    })];
}

const BST = [
{ name: "찾아 내려가기",
  head: "한 번 견줄 때마다 한쪽을 통째로 버린다",
  sub: "이진 탐색 트리는 작은 값은 왼쪽, 큰 값은 오른쪽에 두는 트리입니다. 숫자 맞히기에서 \"더 커요, 더 작아요\"를 듣는 것처럼 찾을 범위가 줄어듭니다.",
  show: () => choose([["60 찾기", 60], ["30 찾기", 30], ["없는 45 찾기", 45]], (v) => play(findFrames(v))),
  items: [
    ["얼마나 빨라질까", `<p>양쪽이 고르게 찬 트리에서는 한 층 내려갈 때마다 후보가 절반쯤으로 줍니다. 노드가 100만 개여도 20번쯤 견주면 찾습니다. 시간은 O(log N)입니다.</p>`],
    ["정확히는 높이만큼", `<p>견주는 횟수는 내려간 층수가 정합니다. 그래서 이진 탐색 트리의 찾기, 넣기, 지우기는 모두 O(높이)입니다. 높이가 늘 log N인 것은 아닙니다. "순서대로 넣으면" 탭에서 볼 수 있습니다.</p>`],
    ["배열의 이진 탐색과 같은 생각", `<p>정렬된 배열도 가운데와 견주며 절반씩 버립니다. 트리는 그 가운데 값들을 미리 노드로 이어 놓은 모양이라고 볼 수 있습니다.</p>`],
  ],
  sum: "작으면 왼쪽, 크면 오른쪽으로 내려가며 나머지는 보지 않는다" },

{ name: "규칙은 어디까지",
  head: "자식만이 아니라 아래 전체가 작거나 커야 한다",
  sub: "\"왼쪽 자식은 작고 오른쪽 자식은 크다\"고만 외우면 틀린 트리를 맞다고 하기 쉽습니다. 두 트리를 확인해 보세요.",
  show: () => choose([["맞는 트리", "good"], ["자식만 보면 맞는 트리", "trap"]], (k) => play(ruleFrames(k))),
  items: [
    ["정확한 규칙", `<p>어떤 노드를 골라도 왼쪽 서브트리의 <b>모든</b> 값은 자기보다 작고, 오른쪽 서브트리의 <b>모든</b> 값은 자기보다 커야 합니다.</p>`],
    ["코드로 확인하기", `<pre>boolean check(Node n, long low, long high) {
    if (n == null) return true;
    if (n.value &lt;= low || n.value &gt;= high) return false;
    return check(n.left, low, n.value)
        &amp;&amp; check(n.right, n.value, high);
}</pre><p>내려가면서 들어갈 수 있는 범위를 함께 넘깁니다. 중위 순회로 읽어 값이 계속 커지는지 봐도 됩니다.</p>`],
    ["같은 값은 어떻게 할까", `<p>보통은 같은 값을 두 번 넣지 않습니다. 개수가 필요하면 노드에 횟수를 함께 적습니다. 같은 값을 늘 오른쪽에 두기로 정하는 방법도 있으니 반드시 안 되는 것은 아닙니다.</p>`],
  ],
  sum: "왼쪽 서브트리 전체가 작고 오른쪽 서브트리 전체가 커야 이진 탐색 트리다" },

{ name: "넣기",
  head: "찾는 일도 빠르고, 넣을 때 밀지 않는다",
  sub: "정렬된 배열은 빨리 찾지만 넣을 때 뒤를 모두 밀어야 합니다. 연결 리스트는 밀지 않지만 찾기가 느립니다. 같은 값 45를 세 곳에 넣어 보세요.",
  show: () => choose([["트리에", "tree"], ["정렬된 배열에", "array"], ["연결 리스트에", "list"]], (k) => play(insertFrames(k))),
  items: [
    ["셋을 나란히", `<table><tr><th></th><th>자리 찾기</th><th>끼워 넣기</th></tr><tr><td>정렬된 배열</td><td>O(log N)</td><td>O(N)</td></tr><tr><td>정렬된 연결 리스트</td><td>O(N)</td><td>O(1)</td></tr><tr><td>고르게 찬 이진 탐색 트리</td><td>O(log N)</td><td>O(1)</td></tr></table>`],
    ["새 값은 언제나 맨 아래에", `<p>넣을 자리는 찾다가 막힌 곳입니다. 그래서 새 노드는 리프로 들어가고, 이미 있던 노드의 자리는 바뀌지 않습니다.</p>`],
    ["배열에는 못 넣는 것이 아니다", `<p>정렬된 배열에도 값을 넣고 뺄 수 있습니다. 뒤의 값을 모두 옮겨야 해서 느릴 뿐입니다. 값이 거의 바뀌지 않는다면 배열이 메모리도 덜 쓰고 빠릅니다.</p>`],
  ],
  sum: "이진 탐색 트리는 배열처럼 빨리 찾고 연결 리스트처럼 밀지 않고 넣는다" },

{ name: "지우기",
  head: "자식이 둘이면 바로 다음 값이 대신한다",
  sub: "지울 노드에 자식이 몇 개인지에 따라 할 일이 다릅니다. 세 경우를 차례로 눌러 보세요.",
  show: () => choose([["자식 없는 20", 20], ["자식 하나인 60", 60], ["자식 둘인 50", 50]], (v) => play(removeFrames(v))),
  items: [
    ["왜 바로 다음 값일까", `<p>대신 들어갈 값은 왼쪽 전체보다 크고 오른쪽 전체보다 작아야 합니다. 그런 값은 둘뿐입니다. 오른쪽에서 가장 작은 값과 왼쪽에서 가장 큰 값입니다. 어느 쪽을 써도 됩니다.</p>`],
    ["대신할 값은 자식이 많아야 하나", `<p>오른쪽에서 가장 작은 값은 왼쪽 자식이 없습니다. 있었다면 그것이 더 작았을 것입니다. 그래서 옮긴 자리를 메우는 일은 언제나 쉬운 두 경우 가운데 하나입니다.</p>`],
    ["걸리는 시간", `<p>찾아 내려가고 대신할 값까지 내려가도 한 번에 한 층씩입니다. 지우기도 O(높이)입니다.</p>`],
  ],
  sum: "없으면 떼고, 하나면 올리고, 둘이면 바로 다음 값으로 바꾼다" },

{ name: "순서대로 넣으면",
  head: "같은 값도 넣는 순서에 따라 모양이 달라진다",
  sub: "일곱 개의 같은 값을 순서만 바꿔 넣어 봅니다. 높이가 얼마나 달라지는지 보세요.",
  show: () => choose([["섞어서", "mix"], ["작은 것부터", "sorted"], ["양 끝을 번갈아", "zigzag"]], (k) => play(shapeFrames(k))),
  items: [
    ["정렬된 자료가 가장 나쁘다", `<p>번호나 날짜는 커지는 순서로 들어올 때가 많습니다. 그대로 넣으면 한 줄로 이어져 찾기가 O(N)이 됩니다. 빠르려고 쓴 트리가 연결 리스트가 되는 셈입니다.</p>`],
    ["스스로 균형을 잡는 트리", `<p>넣고 지울 때마다 모양을 고쳐 높이를 log N 가까이로 지키는 트리가 있습니다. AVL 트리와 레드-블랙 트리가 대표적입니다. 자바의 <code>TreeMap</code>과 <code>TreeSet</code>은 레드-블랙 트리입니다.</p>`],
    ["무작위로 넣으면", `<p>완전히 섞인 순서로 넣으면 평균 높이는 log N에 비례합니다. 하지만 들어오는 순서를 믿을 수 없으니 실제로는 균형을 잡는 트리를 씁니다.</p>`],
  ],
  sum: "이진 탐색 트리의 속도는 높이가 정하고, 정렬된 순서로 넣으면 한 줄이 된다" },

{ name: "범위로 찾기",
  head: "순서가 있어 사이의 값도 찾는다",
  sub: "해시 테이블은 값 하나를 아주 빨리 찾지만 \"35부터 65까지\"는 모두 뒤져야 합니다. 이진 탐색 트리는 범위 밖을 건너뜁니다.",
  show: () => choose([["35부터 65까지", "mid"], ["25까지", "low"], ["모두 차례로", "all"]], (k) => play(rangeFrames(k))),
  items: [
    ["해시 테이블과 비교", `<table><tr><th></th><th>해시 테이블</th><th>균형 잡힌 탐색 트리</th></tr><tr><td>하나 찾기</td><td>평균 O(1)</td><td>O(log N)</td></tr><tr><td>차례로 꺼내기</td><td>따로 정렬해야 함</td><td>중위 순회로 O(N)</td></tr><tr><td>범위, 가장 가까운 값</td><td>모두 봐야 함</td><td>내려가며 찾음</td></tr></table>`],
    ["자바에서는", `<p><code>TreeMap</code>의 <code>subMap(35, true, 65, true)</code>는 35부터 65까지, <code>ceilingKey(45)</code>는 45와 같거나 큰 값 가운데 가장 작은 키를 돌려줍니다.</p>`],
    ["데이터베이스 인덱스도 같은 생각", `<p>많은 데이터베이스가 인덱스로 B+ 트리를 씁니다. 자식을 여럿 두어 높이를 더 낮춘 탐색 트리입니다. <code>BETWEEN</code> 조건에 인덱스를 쓸 수 있는 것도 순서대로 놓여 있기 때문입니다.</p>`],
  ],
  sum: "순서를 지키고 있어 범위와 차례로 꺼내기에 강하다" },
];
