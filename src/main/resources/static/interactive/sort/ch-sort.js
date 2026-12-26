// 정렬할 값은 숫자이거나 { name, score }. 견줄 때마다 count 를 1 늘린다
const keyOf = (x) => x.score ?? x;
const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };

// 퀵 정렬의 나누기. 피벗을 맨 앞에 두고 오른쪽에서 작은 값, 왼쪽에서 큰 값을 찾아 바꾼다
function partition(a, lo, hi, at, count, note = () => {}) {
  swap(a, lo, at);
  const pivot = keyOf(a[lo]);
  let i = lo, j = hi;
  while (i < j) {
    while (count.n++, pivot < keyOf(a[j])) j--;
    while (i < j && (count.n++, pivot >= keyOf(a[i]))) i++;
    if (i < j) { note("found", i, j); swap(a, i, j); note("swapped", i, j); }
  }
  swap(a, lo, i);
  return i;
}
const FIRST = (lo) => lo, MIDDLE = (lo, hi) => (lo + hi) >> 1;
function quick(list, pick) {
  const a = [...list], count = { n: 0 }, log = [];
  (function go(lo, hi, depth, up) {
    if (lo > hi) return;
    const before = count.n, spot = lo === hi ? lo : partition(a, lo, hi, pick(lo, hi), count);
    log.push({ v: a[spot], spot, lo, hi, depth, up, a: list.length < 20 ? [...a] : null, n: count.n - before });
    const me = a[spot];
    go(lo, spot - 1, depth + 1, me);
    go(spot + 1, hi, depth + 1, me);
  })(0, a.length - 1, 0, null);
  return { out: a, n: count.n, log, extra: Math.max(...log.map((x) => x.depth)) + 1 };
}
// 병합 정렬. 정렬된 두 줄의 맨 앞끼리 견주어 작은 쪽을 가져온다. 같으면 왼쪽이 먼저다
function mergeSteps(left, right) {
  const steps = [], out = [];
  let i = 0, j = 0;
  while (i < left.length || j < right.length) {
    const both = i < left.length && j < right.length, fromLeft = both ? keyOf(left[i]) <= keyOf(right[j]) : i < left.length;
    out.push(fromLeft ? left[i++] : right[j++]);
    steps.push({ v: out.at(-1), both, fromLeft, i, j, out: list20(left, right) ? [...out] : null });
  }
  return { out, steps, n: steps.filter((s) => s.both).length };
}
const list20 = (l, r) => l.length + r.length < 20;
function merge(list) {
  const a = [...list], log = [];
  let n = 0;
  (function go(lo, hi) {
    if (lo >= hi) return;
    const mid = (lo + hi) >> 1;
    go(lo, mid); go(mid + 1, hi);
    const m = mergeSteps(a.slice(lo, mid + 1), a.slice(mid + 1, hi + 1));
    a.splice(lo, hi - lo + 1, ...m.out); n += m.n;
    log.push({ lo, mid, hi, a: list.length < 20 ? [...a] : null });
  })(0, a.length - 1);
  return { out: a, n, log, extra: list.length };
}
// 힙 정렬. 앞쪽 size 칸이 최대 힙이고 그 뒤는 정렬이 끝난 칸이다
function sink(a, i, size, count) {
  for (let k; (k = 2 * i + 1) < size; i = k) {
    if (k + 1 < size && (count.n++, keyOf(a[k + 1]) > keyOf(a[k]))) k++;
    count.n++;
    if (keyOf(a[i]) >= keyOf(a[k])) break;
    swap(a, i, k);
  }
}
function heap(list) {
  const a = [...list], count = { n: 0 }, log = [], keep = (size) => log.push({ a: list.length < 20 ? [...a] : null, size });
  for (let i = (a.length >> 1) - 1; i >= 0; i--) sink(a, i, a.length, count);
  keep(a.length);
  for (let size = a.length - 1; size > 0; size--) { swap(a, 0, size); sink(a, 0, size, count); keep(size); }
  return { out: a, n: count.n, log, extra: 1 };
}

// 1. 퀵 정렬
const MIXED = [50, 80, 30, 70, 20, 60, 40];
function splitFrames() {
  const a = [...MIXED], pivot = a[0], notes = [], count = { n: 0 };
  const spot = partition(a, 0, a.length - 1, 0, count, (kind, i, j) => notes.push({ kind, i, j, a: [...a] }));
  const row = (list, small = {}, color = {}) => group("배열", cells(list.map((v, i) => cell(v, color[i] || "", small[i] || ""))));
  return [{ html: row(MIXED), text: "작은 값은 왼쪽, 큰 값은 오른쪽으로 나누겠습니다. 가를 기준이 되는 값을 피벗이라고 합니다." },
    { label: "피벗 고르기", html: row(MIXED, { 0: "피벗" }, { 0: "on" }), text: `맨 앞의 ${josa(pivot, "을", "를")} 피벗으로 고릅니다.` },
    ...notes.map(({ kind, i, j, a: now }) => kind === "found"
      ? { label: "바꿀 짝 찾기", html: row(now, { 0: "피벗", [i]: "큰 값", [j]: "작은 값" }, { 0: "on", [i]: "bad", [j]: "bad" }), text: `오른쪽 끝에서 오며 ${pivot}보다 크지 않은 ${josa(now[j], "을", "를")}, 왼쪽에서 가며 ${pivot}보다 큰 ${josa(now[i], "을", "를")} 찾았습니다.` }
      : { label: "둘을 바꾸기", html: row(now, { 0: "피벗" }, { 0: "on", [i]: "good", [j]: "good" }), text: `${josa(now[i], "은", "는")} 왼쪽으로, ${josa(now[j], "은", "는")} 오른쪽으로 갔습니다. 멀리 떨어진 값도 한 번에 옮깁니다.` }),
    { label: "피벗 자리 정하기", html: row(a, { [spot]: "제자리" }, { ...paint(a.map((_, i) => i).filter((i) => i !== spot), "done"), [spot]: "good" }) + score(`피벗 ${pivot}의 자리 <b>${spot}번 칸</b>`), text: `양쪽에서 온 자리가 만났습니다. 그 자리와 피벗을 바꾸면 ${pivot}의 왼쪽은 모두 작고 오른쪽은 모두 큽니다. ${josa(pivot, "은", "는")} 이제 움직이지 않습니다.` }];
}
function quickFrames() {
  const r = quick(MIXED, FIRST);
  const row = (a, fixed, e) => group("배열", cells(a.map((v, i) => cell(v, fixed.includes(i) ? "good" : e && i >= e.lo && i <= e.hi ? "on" : "", fixed.includes(i) ? "제자리" : ""))));
  return [{ html: row(MIXED, []), text: "나누기를 되풀이하겠습니다. 피벗이 자리 잡을 때마다 왼쪽과 오른쪽을 따로 나눕니다." },
    ...r.log.map((e, k) => ({ label: e.lo === e.hi ? `${e.v} 확정` : `${e.lo}~${e.hi}번 칸 나누기`, html: row(e.a, r.log.slice(0, k + 1).map((x) => x.spot), e) + score(`자리가 정해진 값 <b>${k + 1}개</b>`),
      text: (e.lo === e.hi ? `남은 값이 ${e.v} 하나뿐이라 더 나눌 것이 없습니다.` : `피벗 ${josa(e.v, "이", "가")} ${e.spot}번 칸에 자리 잡았습니다.`) + (k === r.log.length - 1 ? " 모든 값이 제자리를 찾아 정렬이 끝났습니다." : "") }))];
}

// 2. 피벗 고르기. 나눈 모양을 트리로 그린다: 위의 피벗이 왼쪽과 오른쪽을 가른다
const LINE = [10, 20, 30, 40, 50, 60, 70];
const TRAP = [20, 10, 60, 70, 30, 40, 50];
const PIVOTS = { first: [MIXED, FIRST, "맨 앞"], sorted: [LINE, FIRST, "맨 앞"], middle: [LINE, MIDDLE, "가운데"], trap: [TRAP, MIDDLE, "가운데"] };
function pivotFrames(key) {
  const [list, pick, name] = PIVOTS[key], r = quick(list, pick), order = [...list].sort((a, b) => a - b), deep = r.extra;
  const tree = (k) => drawTree(r.log.slice(0, k).map((e, i) => ({ id: e.v, t: e.v, d: e.depth, x: order.indexOf(e.v) / (order.length - 1), cls: i === k - 1 ? "on" : "" })), r.log.slice(1, k).map((e) => [e.up, e.v]));
  let sum = 0;
  return [{ html: group("정렬할 값", cells(list.map((v) => cell(v)))), text: `${name} 값을 피벗으로 골라 나눕니다. 피벗을 노드로, 갈라진 양쪽을 자식으로 그리겠습니다.` },
    ...r.log.map((e, k) => {
      sum += e.n;
      const last = k === r.log.length - 1, left = e.spot - e.lo, right = e.hi - e.spot;
      return { label: "다음 나누기", html: group("정렬할 값", cells(list.map((v) => cell(v)))) + tree(k + 1) + score(`나눈 깊이 <b>${Math.max(...r.log.slice(0, k + 1).map((x) => x.depth)) + 1}층</b> · 견준 횟수 <b>${sum}번</b>`),
        text: last ? { first: `값 ${list.length}개가 ${deep}층으로 끝났습니다. 양쪽으로 갈라질수록 층이 낮습니다.`, sorted: `한 번에 하나씩만 떨어져 나가 ${deep}층이 됐습니다. 이미 정렬된 값이 오히려 가장 나쁜 경우입니다.`, middle: `늘 절반으로 갈라져 ${deep}층이면 됩니다. 정렬된 값에서는 가운데가 가장 좋은 피벗입니다.`, trap: `가운데를 골라도 ${deep}층이 됐습니다. 고르는 규칙이 정해져 있으면 그 규칙에 나쁜 순서도 있습니다.` }[key]
          : e.lo === e.hi ? `${e.v} 하나만 남았습니다.` : `피벗 ${josa(e.v, "이", "가")} 왼쪽 ${left}개, 오른쪽 ${right}개로 갈랐습니다.` };
    })];
}

// 3. 병합 정렬
const HALVES = [[20, 50, 70, 80], [30, 40, 60]];
function joinFrames() {
  const [L, R] = HALVES, m = mergeSteps(L, R);
  const row = (name, list, from) => group(name, cells(list.map((v, k) => cell(v, k < from ? "done" : k === from ? "on" : ""))));
  const view = (i, j, out) => groups([row("왼쪽 줄", L, i), row("오른쪽 줄", R, j)]) + group("합친 줄", cells(out.length ? out.map((v, k) => cell(v, k === out.length - 1 ? "good" : "")) : [cell("빔", "empty")]));
  let n = 0;
  return [{ html: view(0, 0, []), text: "양쪽 줄은 이미 정렬돼 있습니다. 그러면 맨 앞끼리만 견주면 됩니다." },
    ...m.steps.map((s, k) => {
      const i = s.i - (s.fromLeft ? 1 : 0), j = s.j - (s.fromLeft ? 0 : 1); n += s.both ? 1 : 0;
      return { label: s.both ? `${josa(L[i], "과", "와")} ${R[j]} 견주기` : `남은 ${s.v} 가져오기`, html: view(s.i, s.j, s.out) + score(`견준 횟수 <b>${n}번</b>`), text: (s.both ? `더 작은 ${josa(s.v, "을", "를")} 가져옵니다.` : `한쪽 줄이 비었습니다. 남은 ${josa(s.v, "은", "는")} 견주지 않고 그대로 가져옵니다.`) + (k === m.steps.length - 1 ? ` 값 ${s.out.length}개를 ${n}번 견주어 합쳤습니다.` : "") };
    })];
}
function mergeFrames() {
  const span = (lo, hi) => (lo === hi ? `${lo}번` : `${lo}~${hi}번`);
  const r = merge(MIXED);
  return [{ html: group("배열", cells(MIXED.map((v) => cell(v)))), text: "값이 하나씩 남을 때까지 반으로 가른 뒤, 정렬된 줄끼리 합치며 올라옵니다." },
    ...r.log.map((e, k) => ({ label: `${e.lo}~${e.hi}번 칸 합치기`, html: group("배열", cells(e.a.map((v, i) => cell(v, i >= e.lo && i <= e.hi ? "good" : "")))) + score(`정렬된 줄의 길이 <b>${e.hi - e.lo + 1}칸</b>`),
      text: k === r.log.length - 1 ? "마지막으로 앞의 절반과 뒤의 절반을 합쳤습니다. 정렬이 끝났습니다." : `${span(e.lo, e.mid)}과 ${span(e.mid + 1, e.hi)}을 합쳤습니다. 초록 칸은 서로 순서가 맞습니다.` }))];
}

// 4. 힙 정렬
function heapFrames() {
  const r = heap(MIXED), n = MIXED.length, slot = [3, 1, 4, 0, 5, 2, 6];
  const view = (a, size, color = {}) => drawTree(a.slice(0, size).map((v, i) => ({ id: i, t: v, d: Math.floor(Math.log2(i + 1)), x: slot.indexOf(i) / (n - 1), cls: color[i] || "" })), a.slice(1, size).map((_, k) => [k >> 1, k + 1]))
    + group("배열", cells(a.map((v, i) => cell(v, i >= size ? "good" : color[i] || "", i >= size ? "끝남" : ""))));
  return [{ html: view(MIXED, n), text: "배열을 트리로 봅니다. 먼저 부모가 자식보다 크거나 같은 최대 힙으로 만들겠습니다." },
    ...r.log.map((e, k) => k === 0
      ? { label: "힙으로 만들기", html: view(e.a, n, { 0: "on" }), text: `자식이 있는 마지막 값부터 거꾸로 내려보냈습니다. 가장 큰 ${josa(e.a[0], "이", "가")} 맨 위에 왔습니다.` }
      : { label: `${r.log[k - 1].a[0]} 뒤로 보내기`, html: view(e.a, e.size, { 0: "on" }) + score(`자리가 정해진 값 <b>${n - e.size}개</b>`), text: `맨 위의 ${josa(r.log[k - 1].a[0], "을", "를")} 힙의 마지막 칸과 바꿨습니다. ${e.size > 1 ? `남은 ${e.size}개를 다시 힙으로 맞추니 ${josa(e.a[0], "이", "가")} 맨 위입니다.` : "하나만 남았으니 정렬이 끝났습니다. 다른 배열은 쓰지 않았습니다."}` })];
}

// 5. 안정 정렬. 이름순으로 온 학생을 점수순으로 다시 정렬한다
const CLASS = [["가", 80], ["나", 70], ["다", 80], ["라", 60], ["마", 70]].map(([name, points]) => ({ name, score: points }));
const SORTS = { merge: ["병합 정렬", merge], quick: ["퀵 정렬", (l) => quick(l, FIRST)], heap: ["힙 정렬", heap] };
const flipped = (out) => out.flatMap((x, i) => out.slice(i + 1).filter((y) => y.score === x.score && y.name < x.name).map((y) => [x, y]));
function stableFrames(key) {
  const [name, run] = SORTS[key], out = run(CLASS).out, bad = flipped(out), mark = new Set(bad.flat().map((x) => x.name));
  const row = (label, list, color) => group(label, cells(list.map((x) => cell(x.name, color(x), `${x.score}점`))));
  return [{ html: row("이름순", CLASS, () => ""), text: `이름순으로 줄 선 학생을 점수가 낮은 순서로 다시 세우겠습니다. 점수가 같은 학생은 이름순을 지키면 좋겠습니다.` },
    { label: `${name}로 세우기`, html: row("이름순", CLASS, () => "") + row("점수순", out, () => "on"), text: "점수는 낮은 것부터 잘 놓였습니다. 이제 점수가 같은 학생끼리 순서를 봅니다." },
    { label: "같은 점수 확인", html: row("이름순", CLASS, () => "") + row("점수순", out, (x) => (mark.has(x.name) ? "bad" : "good")) + score(`순서가 뒤집힌 짝 <b>${bad.length}쌍</b>`),
      text: bad.length ? `${bad.map(([x, y]) => `${y.name}보다 ${josa(x.name, "이", "가")}`).join(", ")} 앞에 왔습니다. 점수가 같을 때 원래 순서가 바뀌었으니 불안정 정렬입니다.` : "70점인 나와 마, 80점인 가와 다가 이름순 그대로입니다. 이런 정렬을 안정 정렬이라고 합니다." }];
}

// 6. 직접 세기
function inputs(n) {
  let s = 7;
  const mixed = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) { s = (s * 48271) % 2147483647; swap(mixed, i, s % (i + 1)); }
  return { mixed, sorted: [...mixed].sort((a, b) => a - b), same: mixed.map(() => 5) };
}
const RACE = { first: ["퀵 · 맨 앞 피벗", (l) => quick(l, FIRST)], middle: ["퀵 · 가운데 피벗", (l) => quick(l, MIDDLE)], merge: ["병합", merge], heap: ["힙", heap] };
function raceFrames(key) {
  const list = inputs(1000)[key], rows = Object.entries(RACE).map(([id, [name, run]]) => ({ id, name, ...run(list) })), num = (x) => x.toLocaleString("ko-KR"), least = Math.min(...rows.map((r) => r.n));
  const by = Object.fromEntries(rows.map((r) => [r.id, r])), slow = (r) => r.n > 100000;
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th></th><th>견준 횟수</th><th>더 쓴 자리</th></tr>${rows.map((r, i) => `<tr><th>${r.name}</th><td class="${k === rows.length && r.n === least ? "on" : ""}">${i < k ? num(r.n) : "-"}</td><td>${i < k ? { merge: `${num(r.extra)}칸`, heap: "거의 없음" }[r.id] ?? `호출 ${num(r.extra)}층` : "-"}</td></tr>`).join("")}</table></div>`;
  const why = {
    first: { mixed: "섞여 있으면 양쪽으로 잘 갈라져 층이 낮습니다.", sorted: "한 번에 하나씩만 떨어져 나가 거의 모든 짝을 견줬습니다.", same: "모두 같으면 어떤 피벗을 골라도 한쪽으로 몰립니다." }[key],
    middle: { mixed: "섞인 값에서는 맨 앞을 고른 것과 큰 차이가 없습니다.", sorted: "늘 절반으로 갈라져 훨씬 적게 견줬습니다.", same: "가운데를 골라도 값이 모두 같으면 소용이 없습니다." }[key],
    merge: `어떤 순서로 와도 반으로 가르니 크게 느려지지 않습니다. 대신 값을 옮겨 둘 자리가 ${num(by.merge.extra)}칸 더 필요합니다.`,
    heap: key === "same" ? "내려보낼 일이 없어 가장 적게 견줬습니다. 배열 안에서 끝나 자리도 더 쓰지 않습니다." : `견준 횟수는 병합의 ${(by.heap.n / by.merge.n).toFixed(1)}배이지만 자리를 더 쓰지 않습니다. 가장 나쁠 때도 크게 느려지지 않습니다.`,
  };
  return [{ html: table(0), text: `${{ mixed: "섞인 값", sorted: "이미 정렬된 값", same: "모두 같은 값" }[key]} 1,000개를 정렬하며 값을 견준 횟수를 셉니다.` },
    ...rows.map((r, i) => ({ label: `${r.name} 세기`, html: table(i + 1), text: why[r.id] }))];
}

const SORT = [
{ name: "퀵 정렬",
  head: "기준 하나를 골라 작은 쪽과 큰 쪽으로 나눈다",
  sub: "키 순서로 줄을 세울 때, 한 사람을 기준으로 작은 사람은 왼쪽, 큰 사람은 오른쪽으로 보내는 방법입니다. 양쪽에서 같은 일을 되풀이합니다.",
  show: () => choose([["한 번 나누기", "split"], ["끝까지", "all"]], (k) => play(k === "split" ? splitFrames() : quickFrames())),
  items: [
    ["나누면 하나가 끝난다", `<p>한 번 나눌 때마다 피벗은 마지막에 있을 자리에 놓입니다. 그래서 합치는 일이 따로 없습니다.</p>`],
    ["걸리는 시간", `<p>한 층에서 모든 값을 한 번쯤 견주고, 잘 갈라지면 층이 log N에 가깝습니다. 그래서 평균 O(N log N)입니다. 한쪽으로만 몰리면 N층이 되어 O(N²)입니다.</p>`],
    ["왜 실제로 빠를까", `<p>배열을 앞뒤에서 차례로 읽어 캐시에 잘 맞고, 다른 배열로 옮겨 적지 않습니다. 견준 횟수가 병합 정렬보다 많아도 실제 시간은 더 짧을 때가 많습니다.</p>`],
  ],
  sum: "퀵 정렬은 피벗으로 나누기를 되풀이하고, 나눌 때마다 피벗의 자리가 정해진다" },

{ name: "피벗 고르기",
  head: "가운데를 골라도 가장 나쁜 경우는 남는다",
  sub: "피벗이 값을 절반으로 가르면 빨리 끝나고, 한쪽으로 몰리면 느려집니다. 같은 일곱 개를 네 가지로 나눠 보세요.",
  show: () => choose([["섞인 값 · 맨 앞", "first"], ["정렬된 값 · 맨 앞", "sorted"], ["정렬된 값 · 가운데", "middle"], ["나쁜 순서 · 가운데", "trap"]], (k) => play(pivotFrames(k))),
  items: [
    ["가운데 고르기로 충분할까", `<p>이미 정렬된 값에는 잘 듣습니다. 하지만 가운데에 늘 큰 값이나 작은 값이 오는 순서도 있어 O(N²)가 없어지지는 않습니다. 드물게 만들 뿐입니다.</p>`],
    ["더 나은 방법", `<ul><li><b>무작위로 고르기</b>: 미리 나쁜 순서를 만들어 둘 수 없습니다.</li><li><b>셋 가운데 중간값</b>: 맨 앞, 가운데, 맨 뒤 가운데 중간 값을 고릅니다.</li><li><b>너무 깊어지면 바꾸기</b>: 정해 둔 깊이를 넘으면 힙 정렬로 넘어가 O(N log N)을 지킵니다. 인트로 정렬이라고 합니다.</li></ul>`],
    ["이진 탐색 트리와 닮았다", `<p>그림은 피벗을 차례로 넣은 이진 탐색 트리와 같은 모양입니다. 정렬된 순서로 넣으면 한 줄이 되는 까닭도 같습니다.</p>`],
  ],
  sum: "퀵 정렬의 속도는 피벗이 얼마나 고르게 가르는지가 정한다" },

{ name: "병합 정렬",
  head: "정렬된 두 줄은 맨 앞만 견주면 합칠 수 있다",
  sub: "번호순으로 정리한 시험지 두 묶음을 합칠 때, 두 묶음의 맨 위만 보고 작은 쪽을 가져오면 됩니다.",
  show: () => choose([["두 줄 합치기", "join"], ["끝까지", "all"]], (k) => play(k === "join" ? joinFrames() : mergeFrames())),
  items: [
    ["퀵 정렬과 순서가 반대다", `<p>퀵 정렬은 먼저 견주어 나누고 끝납니다. 병합 정렬은 견주지 않고 반으로 가른 뒤, 합칠 때 견줍니다. 큰 문제를 작게 나눠 푸는 이런 방법을 분할 정복이라고 합니다.</p>`],
    ["언제나 O(N log N)", `<p>값이 어떤 순서로 와도 똑같이 반으로 가릅니다. 층은 늘 log N이고 한 층에서 N개를 옮깁니다. 대신 배열에서는 옮겨 적을 자리가 N칸 더 필요합니다.</p>`],
    ["연결 리스트에 잘 맞는다", `<p>앞에서부터 차례로만 읽으면 되고, 연결만 바꾸면 되니 옮겨 적을 배열도 필요 없습니다. 번호로 바로 갈 수 없는 연결 리스트에는 힙 정렬처럼 여기저기를 건너뛰는 방법이 맞지 않습니다.</p>`],
    ["메모리보다 큰 자료", `<p>차례로 읽고 쓰기만 하므로 파일에도 쓸 수 있습니다. 메모리에 들어가는 만큼씩 정렬해 파일로 적어 두고, 나중에 합칩니다. 이것을 외부 정렬이라고 합니다.</p>`],
  ],
  sum: "병합 정렬은 늘 반으로 가르고 합치며, 빠르기가 고른 대신 자리를 더 쓴다" },

{ name: "힙 정렬",
  head: "가장 큰 값을 꺼내 뒤에서부터 채운다",
  sub: "배열을 최대 힙으로 만들면 맨 위가 늘 가장 큽니다. 그것을 맨 뒤로 보내고 남은 것을 다시 힙으로 맞추기를 되풀이합니다.",
  show: () => play(heapFrames()),
  items: [
    ["배열 하나로 끝난다", `<p>힙이 한 칸 줄어든 자리에 꺼낸 값을 넣으니 다른 배열이 필요 없습니다. 가장 나쁠 때도 O(N log N)입니다.</p>`],
    ["그런데 왜 덜 쓸까", `<p>부모와 자식의 자리가 멀어 메모리를 건너뛰며 읽습니다. 캐시에 잘 맞지 않아 견준 횟수가 비슷해도 퀵 정렬보다 느린 때가 많습니다. 대신 퀵 정렬이 나쁜 경우에 빠졌을 때 받쳐 주는 역할로 쓰입니다.</p>`],
    ["거의 정렬된 자료", `<p>모든 값이 제자리에서 K칸 안에 있다면, 크기가 K + 1인 최소 힙만으로 O(N log K)에 정렬할 수 있습니다. 다음에 올 값이 늘 그 힙 안에 있기 때문입니다.</p>`],
  ],
  sum: "힙 정렬은 자리를 더 쓰지 않고 가장 나쁠 때도 O(N log N)이다" },

{ name: "안정 정렬",
  head: "같은 값끼리 원래 순서를 지키는지가 다르다",
  sub: "이름순으로 정리한 명단을 점수순으로 다시 정렬했을 때, 점수가 같은 사람이 이름순으로 남아 있으면 안정 정렬입니다.",
  show: () => choose([["병합 정렬", "merge"], ["퀵 정렬", "quick"], ["힙 정렬", "heap"]], (k) => play(stableFrames(k))),
  items: [
    ["언제 중요할까", `<p>두 번에 나눠 정렬할 때입니다. 이름순으로 먼저, 점수순으로 나중에 정렬하면 점수가 같을 때 이름순이 되길 바랍니다. 숫자만 정렬할 때는 같은 값을 구별할 수 없으니 상관없습니다.</p>`],
    ["왜 뒤집힐까", `<p>퀵 정렬과 힙 정렬은 멀리 떨어진 값을 서로 바꿉니다. 그때 같은 값을 뛰어넘을 수 있습니다. 병합 정렬은 값이 같으면 왼쪽 것을 먼저 가져와 순서를 지킵니다.</p>`],
    ["자바에서는", `<p><code>int[]</code>를 <code>Arrays.sort</code>로 정렬하면 피벗이 둘인 퀵 정렬을 바탕으로 합니다. 객체 배열과 <code>List</code>는 안정 정렬이 보장되고, 병합 정렬을 다듬은 팀 정렬(TimSort)을 씁니다.</p>`],
  ],
  sum: "병합 정렬은 안정 정렬이고, 퀵 정렬과 힙 정렬은 보통 그렇지 않다" },

{ name: "직접 세기",
  head: "값이 어떤 순서로 오느냐에 따라 순위가 바뀐다",
  sub: "값 1,000개를 네 방법으로 정렬하며 값을 견준 횟수를 직접 셉니다. 들어오는 값을 바꿔 보세요.",
  show: () => choose([["섞인 값", "mixed"], ["정렬된 값", "sorted"], ["모두 같은 값", "same"]], (k) => play(raceFrames(k))),
  items: [
    ["한눈에 보기", `<div class="scroll"><table class="mx"><tr><th></th><th>평균</th><th>가장 나쁠 때</th><th>더 쓰는 자리</th><th>안정</th></tr><tr><td>퀵</td><td>O(N log N)</td><td>O(N²)</td><td>평균 O(log N)</td><td>아님</td></tr><tr><td>병합</td><td>O(N log N)</td><td>O(N log N)</td><td>O(N)</td><td>맞음</td></tr><tr><td>힙</td><td>O(N log N)</td><td>O(N log N)</td><td>O(1)</td><td>아님</td></tr></table></div><p>모두 배열을 정렬할 때입니다.</p>`],
    ["같은 값이 많을 때", `<p>여기서 쓴 나누기는 피벗과 같은 값을 모두 한쪽에 둡니다. 그래서 같은 값이 많으면 한쪽으로 몰립니다. 작은 값, 같은 값, 큰 값의 세 무리로 나누면 이 문제가 없어집니다.</p>`],
    ["더 빨라질 수는 없을까", `<p>두 값을 견주어 정렬하는 방법은 가장 나쁠 때 N log N에 비례하는 횟수보다 적게 견줄 수 없습니다. N개를 늘어놓는 방법은 N!가지인데, 한 번 견주면 많아야 절반으로 줄기 때문입니다. 견주지 않는 정렬은 이 한계에 걸리지 않습니다.</p>`],
    ["적을 때는 삽입 정렬", `<p>값이 수십 개뿐이면 단순한 삽입 정렬이 더 빠를 때가 많습니다. 그래서 실제 라이브러리는 잘게 나눈 뒤 작은 조각은 삽입 정렬로 마무리합니다.</p>`],
  ],
  sum: "평균은 비슷하지만 나쁜 경우, 더 쓰는 자리, 안정성이 달라 상황에 맞게 고른다" },
];
