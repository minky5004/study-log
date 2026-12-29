const num = (x) => x.toLocaleString("ko-KR");
// 집합은 정수 하나. i번 비트가 1이면 i번 과일이 들어 있다
const FRUIT = ["사과", "배", "귤", "감", "밤"], N = FRUIT.length;
const has = (mask, i) => (mask >>> i) & 1;
const members = (mask, n = 32) => Array.from({ length: n }, (_, i) => i).filter((i) => has(mask, i));
const bin = (v, n = N) => (v >>> 0).toString(2).padStart(32, "0").slice(-n);
const names = (mask) => members(mask, N).map((i) => FRUIT[i]).join(", ") || "아무것도 없음";
// 비트 한 줄. 오른쪽 끝이 0번이다
const bits = (label, v, color = {}, small = (i) => `${i}번`, n = N) => group(label, cells(Array.from({ length: n }, (_, j) => n - 1 - j).map((i) => cell(has(v, i), color[i] || "", small(i)))));

// 1. 집합을 수 하나로
function setFrames(mask) {
  const list = members(mask, N), sum = (k) => list.slice(0, k).reduce((s, i) => s + 2 ** i, 0);
  const view = (k) => { const v = sum(k); return bits("바구니", v, { ...paint(list.slice(0, k), "on"), ...(k ? { [list[k - 1]]: "good" } : {}) }, (i) => FRUIT[i]) + score(`${list.slice(0, k).map((i) => 2 ** i).join(" + ") || "0"}${k > 1 ? ` = <b>${v}</b>` : ""}`); };
  return [{ html: view(0), text: `과일마다 자리를 하나씩 정했습니다. 오른쪽 끝부터 0번입니다. 담으면 1, 담지 않으면 0입니다.` },
    ...(list.length ? [] : [{ label: "수로 읽기", html: view(0), text: "아무것도 담지 않으면 모두 0이라 수로도 0입니다. 빈 집합도 수 하나로 나타냅니다." }]),
    ...list.map((i, k) => ({ label: `${FRUIT[i]} 담기`, html: view(k + 1), text: `${FRUIT[i]}의 자리는 ${i}번이라 ${josa(2 ** i, "을", "를")} 더합니다.` + (k === list.length - 1 ? ` 이 바구니는 수 ${sum(k + 1)} 하나로 적을 수 있습니다.` : "") }))];
}

// 2. 넣기, 빼기, 확인하기
const OPS = {
  add: { mask: 0b10101, i: 3, sign: "|", run: (m, p) => m | p },
  remove: { mask: 0b11101, i: 3, sign: "&", flip: true, run: (m, p) => m & p },
  check: { mask: 0b10101, i: 4, sign: "&", run: (m, p) => m & p },
  toggle: { mask: 0b10101, i: 2, sign: "^", run: (m, p) => m ^ p },
};
function opFrames(key) {
  const { mask, i, sign, flip, run } = OPS[key], one = 1 << i, probe = flip ? ~one : one, out = run(mask, probe), me = { [i]: "on" };
  const start = bits("바구니", mask, {}, (j) => FRUIT[j]), show = (v) => bits(flip && v !== one ? `~(1 << ${i})`.replace("<<", "&lt;&lt;") : `1 &lt;&lt; ${i}`, v, me);
  const ask = { add: `${josa(FRUIT[i], "을", "를")} 넣으려고 합니다. 다른 과일은 그대로 두어야 합니다.`, remove: `${josa(FRUIT[i], "을", "를")} 빼려고 합니다. 다른 과일은 그대로 두어야 합니다.`, check: `${josa(FRUIT[i], "이", "가")} 들어 있는지 확인하려고 합니다.`, toggle: `${josa(FRUIT[i], "이", "가")} 있으면 빼고, 없으면 넣으려고 합니다.` }[key];
  const done = { add: `| 는 한쪽이라도 1이면 1입니다. ${i}번만 1로 바뀌고 나머지는 그대로입니다. 이미 1이었어도 결과는 같습니다.`, remove: `& 는 둘 다 1일 때만 1입니다. 0을 만난 ${i}번만 지워지고 나머지는 그대로입니다.`, check: `${i}번만 남고 나머지는 모두 0이 됩니다. 결과가 0이 아니니 들어 있습니다. 결과는 1이 아니라 ${out}입니다.`, toggle: `^ 는 서로 다를 때 1입니다. 1을 만난 ${i}번만 뒤집힙니다. 한 번 더 하면 처음으로 돌아옵니다.` }[key];
  return [{ html: start, text: ask },
    { label: `${i}번 자리 만들기`, html: start + show(one), text: `1을 왼쪽으로 ${i}칸 밀면 ${i}번 자리만 1인 수가 됩니다.` },
    ...(flip ? [{ label: "0과 1 뒤집기", html: start + show(probe), text: `~ 로 뒤집으면 ${i}번만 0이고 나머지는 모두 1인 수가 됩니다.` }] : []),
    { label: `${sign} 하기`, html: start + show(probe) + bits("결과", out, { [i]: key === "check" || key === "add" ? "good" : has(out, i) ? "good" : "bad" }, (j) => FRUIT[j]) + score(key === "check" ? `<b>${out}</b> ≠ 0` : `<b>${names(out)}</b>`), text: done }];
}

// 3. 괄호와 칸 수. 여덟 자리만 보인다
const line = (name, v) => `${name.padEnd(12).replaceAll("<", "&lt;")}${bin(v, 8).replace(/(....)/, "$1 ")}`;
function parenFrames(right) {
  const mask = 0b11101, i = 3, steps = right ? [["1 << 3", 1 << i], ["~(1 << 3)", ~(1 << i)]] : [["~1", ~1], ["~1 << 3", ~1 << i]], out = mask & steps[1][1], want = mask & ~(1 << i);
  const rows = [["mask", mask], ...steps, ["mask & ...", out]], view = (k) => code(rows.slice(0, k).map(([n, v]) => line(n, v)), k - 1);
  return [{ html: view(1), text: `${bin(mask)}에서 ${i}번 비트만 지워 ${bin(want)}을 만들려고 합니다. 끝의 여덟 자리만 보이겠습니다.` },
    { label: right ? "먼저 밀기" : "먼저 뒤집기", html: view(2), text: right ? `괄호가 있어 1을 ${i}칸 미는 일을 먼저 합니다.` : "괄호가 없으면 ~ 를 << 보다 먼저 계산합니다. 1을 뒤집으면 0번만 0입니다." },
    { label: right ? "뒤집기" : "밀기", html: view(3), text: right ? `뒤집으면 ${i}번만 0입니다.` : `${i}칸 밀면 오른쪽에 0이 채워집니다. 0번부터 ${i}번까지 모두 0이 되었습니다.` },
    { label: "& 하기", html: view(4) + score(`<b>${bin(out)}</b> · 바란 값 ${bin(want)}`), text: out === want ? `${i}번만 지워졌습니다. 바란 값과 같습니다.` : `${i}번만 지우려고 했는데 ${members(want & ~out).join("번, ")}번까지 지워졌습니다.` }];
}
function wideFrames() {
  const rows = [["1 << 30", 1 << 30], ["1 << 31", 1 << 31], ["1 << 32", 1 << 32], ["1L << 32", 2 ** 32]], view = (k) => code(rows.slice(0, k).map(([n, v]) => `${n.padEnd(10).replaceAll("<", "&lt;")}${num(v).padStart(14)}`), k - 1);
  return [{ html: view(1), text: "자바의 int는 32칸입니다. 30번 자리까지는 양수입니다." },
    { label: "31칸 밀기", html: view(2), text: "31번 자리는 부호를 나타내는 칸이라 음수가 됩니다. 비트로는 멀쩡하지만 크기를 견주면 틀립니다." },
    { label: "32칸 밀기", html: view(3), text: "32칸을 밀면 0이 될 것 같지만 1입니다. 자바는 미는 칸 수를 32로 나눈 나머지만 씁니다. 32번 원소를 넣으려다 0번을 넣게 됩니다." },
    { label: "long으로 바꾸기", html: view(4), text: "원소가 32개를 넘으면 long을 쓰고 1도 1L로 적습니다. long도 64칸까지입니다." }];
}

// 4. 모든 부분집합
const allSets = (n) => Array.from({ length: 2 ** n }, (_, m) => m);
function lowBits(mask) {
  const log = [];
  for (; mask; mask &= mask - 1) log.push({ mask, low: mask & -mask, rest: mask & (mask - 1) });
  return log;
}
function subsets(mask) {
  const out = [];
  for (let s = mask; ; s = (s - 1) & mask) { out.push(s); if (!s) return out; }
}
function listFrames(n, sets, ask, tell) {
  const view = (k) => group("지금까지 나온 부분집합", cells(sets.map((s, i) => cell(i < k ? bin(s, n) : "?", i < k ? (i === k - 1 ? "good" : "") : "empty", i < k ? s : " ")))) + score(`<b>${k}개</b>`);
  return [{ html: view(0), text: ask }, ...sets.map((s, i) => ({ label: i ? "다음" : "시작", html: view(i + 1), text: tell(s, i) }))];
}
function everyFrames() {
  const n = 3, sets = allSets(n);
  return listFrames(n, sets, `${FRUIT.slice(0, n).join(", ")}로 만들 수 있는 바구니를 모두 봅니다. 0부터 ${sets.length - 1}까지 세기만 하면 됩니다.`, (s, i) => `${josa(s, "은", "는")} ${s ? names(s) : "빈 바구니"}입니다.${i === sets.length - 1 ? ` 빠진 것도 겹친 것도 없이 ${sets.length}개가 나왔습니다.` : ""}`);
}
function lowFrames() {
  const mask = 0b10110, log = lowBits(mask), view = (v, low, got) => bits("남은 바구니", v, low ? { [Math.log2(low)]: "on" } : {}, (i) => FRUIT[i]) + score(`꺼낸 것 <b>${got.map((e) => FRUIT[Math.log2(e.low)]).join(", ") || "없음"}</b>`);
  return [{ html: view(mask, 0, []), text: "바구니에 든 것만 하나씩 꺼내려고 합니다. 다섯 자리를 다 보지 않고 1인 자리만 골라 갑니다." },
    ...log.map((e, k) => ({ label: `${k + 1}번째 꺼내기`, html: view(e.mask, e.low, log.slice(0, k + 1)), text: `mask & -mask 는 가장 오른쪽 1만 남깁니다. ${josa(e.low, "이", "가")} 나왔으니 ${Math.log2(e.low)}번 ${FRUIT[Math.log2(e.low)]}입니다. mask & (mask - 1) 로 그 1을 지웁니다.` })),
    { label: "남은 것 보기", html: view(0, 0, log), text: `0이 되어 멈춥니다. 자리는 ${N}개지만 ${log.length}번 만에 끝났습니다.` }];
}
function insideFrames() {
  const n = 4, mask = 0b1011, sets = subsets(mask);
  return listFrames(n, sets, `${bin(mask, n)} 안에 든 것만으로 만들 수 있는 부분집합을 봅니다. 1을 빼고 원래 집합과 & 합니다.`, (s, i) => (i === 0 ? "자기 자신부터 시작합니다." : `${bin(sets[i - 1], n)}에서 1을 빼면 ${bin(sets[i - 1] - 1, n)}이고, & 하면 ${bin(s, n)}입니다.`) + (i === sets.length - 1 ? ` 0까지 ${sets.length}개를 모두 봤습니다. 16개를 다 돌지 않았습니다.` : ""));
}

// 5. 들른 도시 기억하기. 상태는 (들른 도시 집합, 지금 있는 도시)
const CITY = "ABCD", COST = [[0, 2, 7, 3], [2, 0, 4, 6], [7, 4, 0, 5], [3, 6, 5, 0]];
const MAP = [[0.5, 0], [0, 2.4], [1, 2.4], [0.5, 1.4]];
function orders(cost) {
  const n = cost.length, out = [];
  (function go(path, sum) {
    if (path.length === n) return void out.push({ path: [...path, 0], sum: sum + cost[path.at(-1)][0] });
    for (let v = 1; v < n; v++) if (!path.includes(v)) go([...path, v], sum + cost[path.at(-1)][v]);
  })([0], 0);
  return out;
}
function tour(cost) {
  const n = cost.length, full = 2 ** n - 1, best = new Map([["1,0", { mask: 1, at: 0, sum: 0, from: null, tries: [] }]]);
  // 도시를 더하면 수가 커지므로 mask 를 작은 것부터 보면 필요한 답이 늘 먼저 나와 있다
  for (let mask = 1; mask <= full; mask += 2) for (let at = 0; at < n; at++) {
    const me = best.get(`${mask},${at}`);
    if (!me) continue;
    for (let v = 1; v < n; v++) {
      if (has(mask, v)) continue;
      const key = `${mask | (1 << v)},${v}`, sum = me.sum + cost[at][v], old = best.get(key), tries = [...(old ? old.tries : []), { at, sum }];
      best.set(key, !old || sum < old.sum ? { mask: mask | (1 << v), at: v, sum, from: at, tries } : { ...old, tries });
    }
  }
  const ends = Array.from({ length: n - 1 }, (_, i) => ({ at: i + 1, sum: best.get(`${full},${i + 1}`).sum + cost[i + 1][0] })), win = ends.reduce((a, b) => (b.sum < a.sum ? b : a)), path = [0];
  for (let mask = full, at = win.at; at; ) { const me = best.get(`${mask},${at}`); path.splice(1, 0, at); mask ^= 1 << at; at = me.from; }
  return { best: [...best.values()], ends, sum: win.sum, path: [...path, 0] };
}
const road = (path) => path.map((v) => CITY[v]).join(" → ");
const cityMap = (path) => { const used = path.slice(1).map((v, i) => [path[i], v].sort().join()); return drawTree(MAP.map(([x, d], id) => ({ id, t: CITY[id], x, d, cls: path.length ? "good" : id ? "" : "on" })), MAP.flatMap((_, a) => MAP.map((_, b) => [a, b]).filter(([a, b]) => a < b)).map(([a, b]) => [a, b, used.includes(`${a},${b}`) ? "good" : "", COST[a][b]]), "도시 지도"); };
function orderFrames() {
  const all = orders(COST), low = Math.min(...all.map((o) => o.sum)), view = (k) => `<div class="scroll"><table class="mx"><tr><th>순서</th><th>비용</th></tr>${all.map((o, i) => `<tr><th>${road(o.path)}</th><td class="${k === all.length && o.sum === low ? "on" : ""}">${i < k ? o.sum : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: cityMap([]), text: "A에서 출발해 모든 도시를 한 번씩 들르고 돌아옵니다. 선 위의 수가 비용입니다. 가장 싼 순서는 무엇일까요?" },
    { label: "모든 순서 더하기", html: view(all.length), text: `도시가 넷이면 순서는 ${all.length}가지입니다. 가장 싼 비용은 ${low}입니다. 도시가 늘면 순서가 걷잡을 수 없이 많아집니다.` }];
}
function tourFrames() {
  const { best, ends, sum, path } = tour(COST), n = CITY.length, size = (m) => members(m, n).length;
  const view = (k) => { const show = best.filter((s) => size(s.mask) === k).sort((a, b) => a.mask - b.mask || a.at - b.at); return `<div class="scroll"><table class="mx"><tr><th>들른 도시</th><th>비트</th><th>지금</th><th>가장 싼 비용</th></tr>${show.map((s) => `<tr><td>${members(s.mask, n).map((i) => CITY[i]).join(" ")}</td><td>${bin(s.mask, n)}</td><td>${CITY[s.at]}</td><td class="${s.tries.length > 1 ? "on" : ""}">${s.sum}</td></tr>`).join("")}</table></div>`; };
  const last = best.find((s) => size(s.mask) === n && s.at === n - 1), other = last.tries.find((t) => t.at !== last.from);
  return [{ html: cityMap([]), text: "순서를 다 기억하지 않고 \"어디를 들렀고 지금 어디인가\"만 기억하겠습니다. A는 0번, D는 3번 비트입니다." },
    { label: "한 곳 더 가기", html: view(2), text: "A에서 바로 간 세 가지입니다. 0011은 A와 B를 들렀다는 뜻입니다." },
    { label: "또 한 곳 가기", html: view(3), text: "세 도시를 들른 여섯 가지입니다. 같은 집합이라도 지금 있는 곳이 다르면 따로 적습니다." },
    { label: "마지막 도시 가기", html: view(4), text: `모두 들르고 ${CITY[last.at]}에 온 길은 둘입니다. ${CITY[last.from]}에서 오면 ${last.sum}, ${CITY[other.at]}에서 오면 ${other.sum}입니다. 앞으로 갈 길이 같으니 싼 ${last.sum}만 남깁니다.` },
    { label: "A로 돌아가기", html: cityMap(path) + score(`<b>${road(path)}</b> · 비용 <b>${sum}</b>`), text: `돌아가는 비용까지 더하면 ${ends.map((e) => `${CITY[e.at]}에서 ${e.sum}`).join(", ")}입니다. 가장 싼 비용은 ${sum}입니다.` }];
}

// 6. 직접 세기
const TOWNS = [5, 10, 16];
// 모든 순서를 하나씩 만들 때 다음 도시로 넘어가는 횟수. 남은 도시가 r 곳이면 r 번 넘어가고 그 뒤마다 되풀이한다
const orderWork = (r) => (r ? r * (1 + orderWork(r - 1)) : 0);
// 상태마다 다음 도시를 살펴본 횟수. 실제로 돌며 센다
function tourWork(n) {
  const seen = new Uint8Array(2 ** n * n);
  let work = 0;
  seen[1 * n] = 1;
  for (let mask = 1; mask < 2 ** n; mask += 2) for (let at = 0; at < n; at++) if (seen[mask * n + at]) for (let v = 1; v < n; v++) if (!has(mask, v)) { work++; seen[(mask | (1 << v)) * n + v] = 1; }
  return work;
}
const grid = (heads, rows, k) => `<div class="scroll"><table class="mx"><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map(([name, a, b], i) => `<tr><th>${name}</th><td>${i < k ? num(a) : "-"}</td><td class="${i < k && b < a ? "on" : ""}">${i < k ? num(b) : "-"}</td></tr>`).join("")}</table></div>`;
function townFrames() {
  const rows = TOWNS.map((n) => [`${n}곳`, orderWork(n - 1), tourWork(n)]), heads = ["도시", "모든 순서", "집합으로 기억"];
  return [{ html: grid(heads, rows, 0), text: "두 방법이 다음 도시로 넘어가 보는 횟수를 셉니다. 출발 도시는 정해 두었습니다." },
    ...rows.map((r, i) => ({ label: `${r[0]} 세기`, html: grid(heads, rows, i + 1), text: i === 0 ? `모든 순서는 ${num(r[1])}번, 집합으로 기억하면 ${num(r[2])}번입니다. 도시가 적으면 큰 차이가 없습니다.` : i === rows.length - 1 ? `모든 순서는 3조 번이 넘지만 집합으로 기억하면 약 ${Math.round(r[2] / 10000)}만 번입니다. 그래도 도시가 하나 늘 때마다 두 배 넘게 늘어납니다.` : `모든 순서는 ${num(r[1])}번, 집합으로 기억하면 ${num(r[2])}번입니다.` }))];
}
const CROWDS = [32, 1000, 1000000];
// 두 집합의 교집합을 구하며 & 한 횟수. 한 번에 width 칸씩 본다
function meetWork(n, width) { let work = 0; for (let i = 0; i < n; i += width) work++; return work; }
function meetFrames() {
  const rows = CROWDS.map((n) => [`${num(n)}개`, meetWork(n, 1), meetWork(n, 32)]), heads = ["원소 수", "하나씩", "int로 묶어서"];
  return [{ html: grid(heads, rows, 0), text: "두 집합에 모두 든 것을 찾습니다. boolean 배열로 하나씩 보는 횟수와, int 하나에 32개씩 묶어 & 한 번으로 보는 횟수를 셉니다." },
    ...rows.map((r) => ({ label: `${r[0]} 세기`, html: grid(heads, rows, rows.indexOf(r) + 1), text: `하나씩 보면 ${num(r[1])}번, 묶어서 보면 ${num(r[2])}번입니다.${r[2] === 1 ? " & 한 번이 32칸을 한꺼번에 견줍니다." : ""}` }))];
}

const BITMASK = [
{ name: "집합을 수 하나로",
  head: "담았으면 1, 안 담았으면 0. 집합이 수 하나가 된다",
  sub: "출석부에 동그라미를 치는 것과 같습니다. 자리마다 뜻을 정해 두면 표시만으로 누가 있는지 알 수 있습니다.",
  show: () => choose([["사과, 귤, 밤", 0b10101], ["모두", 0b11111], ["빈 바구니", 0]], (m) => play(setFrames(m))),
  items: [
    ["비트마스크", `<p>정수의 비트 하나하나를 켜고 끄는 표시로 쓰는 방법을 비트마스크(bitmask)라고 합니다. 비트는 0이나 1을 담는 한 칸입니다. <a href="../number/index.html">수 표현 페이지</a>에서 더 볼 수 있습니다.</p>`],
    ["무엇이 좋은가", `<ul><li>집합 하나를 정수 하나에 담아 메모리를 적게 씁니다.</li><li>집합끼리 합치고 견주는 일이 연산 한 번입니다.</li><li>정수라서 배열의 번호로 바로 쓸 수 있습니다.</li></ul>`],
    ["왜 오른쪽이 0번인가", `<p>오른쪽 끝이 1의 자리이기 때문입니다. i번 비트의 크기는 2를 i번 곱한 수입니다. 그래서 글로 적은 순서와 비트의 순서가 거꾸로 보입니다.</p>`],
  ],
  sum: "원소마다 비트 한 자리를 주면 집합을 정수 하나로 나타낼 수 있다" },

{ name: "넣기, 빼기, 확인하기",
  head: "바꿀 자리만 1인 수를 만들어 한 번에 계산한다",
  sub: "다른 자리는 건드리지 않고 한 자리만 바꿔야 합니다. 네 가지 일을 하나씩 눌러 보세요.",
  show: () => choose([["넣기", "add"], ["빼기", "remove"], ["확인하기", "check"], ["뒤집기", "toggle"]], (k) => play(opFrames(k))),
  items: [
    ["모아 보기", `<table><tr><th>하는 일</th><th>식</th></tr><tr><td>넣기</td><td><code>mask | (1 &lt;&lt; i)</code></td></tr><tr><td>빼기</td><td><code>mask &amp; ~(1 &lt;&lt; i)</code></td></tr><tr><td>확인</td><td><code>(mask &amp; (1 &lt;&lt; i)) != 0</code></td></tr><tr><td>뒤집기</td><td><code>mask ^ (1 &lt;&lt; i)</code></td></tr></table>`],
    ["집합끼리", `<table><tr><th>하는 일</th><th>식</th></tr><tr><td>합집합</td><td><code>a | b</code></td></tr><tr><td>교집합</td><td><code>a &amp; b</code></td></tr><tr><td>차집합</td><td><code>a &amp; ~b</code></td></tr><tr><td>b가 a에 모두 들어 있나</td><td><code>(a &amp; b) == b</code></td></tr><tr><td>원소의 수</td><td><code>Integer.bitCount(a)</code></td></tr></table>`],
    ["확인한 값은 1이 아닐 수 있다", `<p>4번 비트가 켜져 있으면 결과는 16입니다. <code>== 1</code>로 견주면 0번 말고는 모두 틀립니다. <code>!= 0</code>으로 견줍니다.</p>`],
  ],
  sum: "넣기는 |, 빼기는 & ~, 확인은 &, 뒤집기는 ^ 이다" },

{ name: "괄호를 빠뜨리면",
  head: "계산 순서와 칸 수를 놓치면 조용히 틀린다",
  sub: "오류 없이 엉뚱한 값이 나와서 찾기 어렵습니다. 괄호 하나가 있고 없고의 차이를 견줘 보세요.",
  show: () => choose([["~1 << 3", "bad"], ["~(1 << 3)", "good"], ["32칸을 밀면", "wide"]], (k) => play(k === "wide" ? wideFrames() : parenFrames(k === "good"))),
  items: [
    ["계산하는 순서", `<p>자바에서는 <code>~</code>, <code>+ -</code>, <code>&lt;&lt; &gt;&gt;</code>, <code>== !=</code>, <code>&amp;</code>, <code>^</code>, <code>|</code> 순서로 먼저 계산합니다. <code>==</code>가 <code>&amp;</code>보다 먼저라 <code>mask &amp; 1 == 0</code>은 컴파일되지 않습니다. C에서는 그대로 실행되어 틀린 값이 나옵니다.</p>`],
    ["몇 개까지 담나", `<p>int는 32개, long은 64개입니다. 더 많으면 자바의 <code>BitSet</code>을 씁니다. 안에서 long 여러 개를 이어 붙여 줍니다.</p>`],
    ["밀기와 곱셈, 나눗셈", `<p>왼쪽으로 한 칸 밀면 2를 곱한 값이 됩니다. 칸을 넘치면 틀립니다. 오른쪽으로 밀 때 음수는 나눗셈과 다릅니다. <code>-3 / 2</code>는 -1이지만 <code>-3 &gt;&gt; 1</code>은 -2입니다.</p>`],
  ],
  sum: "비트 연산에는 괄호를 아끼지 말고, 원소가 32개를 넘으면 1L을 쓴다" },

{ name: "모든 부분집합 돌기",
  head: "0부터 하나씩 세면 모든 부분집합이 나온다",
  sub: "고르거나 고르지 않는 모든 경우를 재귀 없이 반복문 하나로 볼 수 있습니다.",
  show: () => choose([["모든 부분집합", "all"], ["켜진 자리만 꺼내기", "low"], ["부분집합의 부분집합", "in"]], (k) => play(k === "all" ? everyFrames() : k === "low" ? lowFrames() : insideFrames())),
  items: [
    ["모든 부분집합", `<pre>for (int mask = 0; mask &lt; (1 &lt;&lt; n); mask++)
    for (int i = 0; i &lt; n; i++)
        if ((mask &amp; (1 &lt;&lt; i)) != 0) {
            // i번 원소가 들어 있다
        }</pre><p>부분집합이 2<sup>n</sup>개라 O(n × 2<sup>n</sup>)입니다. n이 20이면 약 2,100만 번입니다.</p>`],
    ["켜진 자리만 꺼내기", `<pre>for (int m = mask; m != 0; m &amp;= m - 1) {
    int i = Integer.numberOfTrailingZeros(m);
}</pre><p>1을 빼면 가장 오른쪽 1이 0이 되고 그 아래가 모두 1이 됩니다. 원래 수와 &amp; 하면 그 1만 사라집니다.</p>`],
    ["부분집합의 부분집합", `<pre>for (int sub = mask; ; sub = (sub - 1) &amp; mask) {
    // sub를 쓴다. 0인 빈 집합까지 나온다
    if (sub == 0) break;
}</pre>`],
  ],
  sum: "0부터 2의 n제곱보다 하나 작은 수까지 세면 부분집합이 빠짐없이 한 번씩 나온다" },

{ name: "들른 도시 기억하기",
  head: "순서는 잊고 어디를 들렀는지만 기억한다",
  sub: "모든 도시를 한 번씩 들르고 돌아오는 가장 싼 길을 찾습니다. 들른 도시의 집합을 수 하나로 적으면 표의 번호로 쓸 수 있습니다.",
  show: () => choose([["모든 순서 보기", "order"], ["집합으로 기억하기", "tour"]], (k) => play(k === "order" ? orderFrames() : tourFrames())),
  items: [
    ["왜 순서를 잊어도 되나", `<p>A, B, C를 들르고 지금 D에 있다면 어떤 순서로 왔든 앞으로 갈 곳과 비용은 같습니다. 그래서 지금까지의 비용이 가장 싼 것 하나만 남기면 됩니다. <a href="../dp/index.html">동적 계획법</a>입니다.</p>`],
    ["코드", `<pre>int[][] best = new int[1 &lt;&lt; n][n];
for (int[] row : best) Arrays.fill(row, INF);
best[1][0] = 0;
for (int mask = 1; mask &lt; (1 &lt;&lt; n); mask++)
    for (int at = 0; at &lt; n; at++) {
        if (best[mask][at] == INF) continue;
        for (int v = 0; v &lt; n; v++) {
            if ((mask &amp; (1 &lt;&lt; v)) != 0) continue;
            int next = mask | (1 &lt;&lt; v);
            best[next][v] = Math.min(best[next][v], best[mask][at] + cost[at][v]);
        }
    }
int answer = INF;
for (int at = 1; at &lt; n; at++)
    answer = Math.min(answer, best[(1 &lt;&lt; n) - 1][at] + cost[at][0]);</pre><p>INF는 나올 수 있는 어떤 비용보다 크되, 비용을 더해도 넘치지 않는 값으로 정합니다. 도시는 둘 이상이고 모든 도시끼리 길이 있다고 봅니다.</p>`],
    ["외판원 문제", `<p>이 문제를 외판원 문제(traveling salesman problem, TSP)라고 부릅니다. 이 방법은 O(2<sup>n</sup> × n<sup>2</sup>)이고 도시가 스무 곳 안팎일 때까지 쓸 만합니다.</p>`],
  ],
  sum: "들른 곳의 집합을 정수로 적으면 표의 번호가 되어 동적 계획법에 쓸 수 있다" },

{ name: "직접 세기",
  head: "순서를 집합으로 줄이고, 여러 칸을 한 번에 본다",
  sub: "비트마스크가 일을 줄여 주는 두 가지 까닭을 따로 셉니다.",
  show: () => choose([["도시가 늘면", "town"], ["교집합 구하기", "meet"]], (k) => play(k === "town" ? townFrames() : meetFrames())),
  items: [
    ["줄지 않는 것", `<p>부분집합의 수 자체는 줄지 않습니다. 원소가 하나 늘면 두 배가 됩니다. 그래서 모든 부분집합을 보는 방법은 원소가 스물 몇 개일 때까지만 씁니다.</p>`],
    ["실제로 쓰는 곳", `<ul><li>리눅스 파일 권한: 읽기 4, 쓰기 2, 실행 1을 더한 수</li><li>IP 주소에서 네트워크 부분을 가려내는 서브넷 마스크</li><li>자바의 <code>EnumSet</code>: 값이 64개 이하인 enum을 long 하나로 저장</li></ul>`],
  ],
  sum: "원소가 적으면 집합을 표의 번호로, 원소가 많으면 32칸이나 64칸씩 묶어서 쓴다" },
];
