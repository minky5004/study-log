const num = (x) => x.toLocaleString("ko-KR");
// 괄호나 단위 뒤에 붙일 조사. 숫자의 받침으로 고른다
const fib = (k, closed = "", open = "") => `fib(${k})${josa(k, closed, open).slice(String(k).length)}`;

// 1. 같은 계산을 또 한다. 부르는 순서대로 노드를 적고, 가로 자리는 왼쪽 가지부터 센다
function fibTree(n) {
  const nodes = [];
  let pos = 0;
  (function go(k, d, up) {
    const me = { id: nodes.length, k, d, up };
    nodes.push(me);
    if (k > 1) go(k - 1, d + 1, me.id);
    me.x = pos++;
    if (k > 1) go(k - 2, d + 1, me.id);
  })(n, 0, null);
  return nodes.map((v) => ({ ...v, x: v.x / (pos - 1) }));
}
const drawCalls = (nodes, color) => drawTree(nodes.map((v) => ({ id: v.id, t: v.k, x: v.x, d: v.d, cls: color[v.id] || "" })), nodes.filter((v) => v.up !== null).map((v) => [v.up, v.id]), "호출");
function repeatFrames(n) {
  const nodes = fibTree(n), kinds = Array.from({ length: n }, (_, i) => n - 1 - i);
  return [{ html: drawCalls(nodes, {}) + score(`부른 횟수 <b>${nodes.length}번</b>`), text: `피보나치 수 ${fib(n, "을", "를")} 재귀로 구할 때 부르는 것을 모두 그렸습니다. 동그라미 안의 숫자가 몇 번째 수인지입니다.` },
    ...kinds.map((k) => { const same = nodes.filter((v) => v.k === k); return { label: `${fib(k)} 세기`, html: drawCalls(nodes, paint(same.map((v) => v.id), same.length > 1 ? "bad" : "good")) + score(`${fib(k)} <b>${same.length}번</b> · 모두 <b>${nodes.length}번</b>`),
      text: (same.length > 1 ? `${fib(k, "을", "를")} ${same.length}번이나 부릅니다. 답은 매번 똑같습니다.` : `${fib(k, "은", "는")} 한 번만 부릅니다.`) + (k ? "" : ` 서로 다른 문제는 ${n + 1}개뿐인데 모두 ${nodes.length}번 불렀습니다.`) }; })];
}

// 2. 적어 두고 꺼내 쓰기. 이미 구한 것을 만나면 그 아래는 부르지 않는다
function memoWalk(n) {
  const nodes = fibTree(n), value = [0, 1], saved = new Set(), cut = new Set(), log = [];
  for (let i = 2; i <= n; i++) value[i] = value[i - 1] + value[i - 2];
  for (const v of nodes) {
    if (cut.has(v.up)) { cut.add(v.id); continue; }
    const kind = v.k < 2 ? "base" : saved.has(v.k) ? "hit" : "new";
    if (kind === "hit") cut.add(v.id);
    if (kind === "new") saved.add(v.k);
    log.push({ ...v, kind, value: value[v.k] });
  }
  return { nodes, value, cut, log };
}
const under = (nodes, id) => nodes.filter((v) => v.up === id).flatMap((v) => [v.id, ...under(nodes, v.id)]);
function memoFrames(n) {
  const { nodes, value, log } = memoWalk(n), up = (id) => (id === null ? [] : [id, ...up(nodes[id].up)]);
  const view = (i) => {
    const color = {}, seen = log.slice(0, i + 1), me = log[i];
    seen.forEach((e) => { color[e.id] = e.kind === "hit" ? "good" : "on"; if (e.kind === "hit") Object.assign(color, paint(under(nodes, e.id), "done")); });
    // 지금 계산하고 있는 것(부른 쪽을 거슬러 올라간 것)은 아직 답을 모른다
    const busy = me ? up(me.id) : [], known = i === log.length - 1 ? seen : seen.filter((e) => !busy.includes(e.id));
    return drawCalls(nodes, color) + group("적어 둔 답", cells(Array.from({ length: n - 1 }, (_, j) => j + 2).map((k) => { const have = known.some((e) => e.k === k && e.kind === "new"); return cell(have ? value[k] : "?", have ? (me.kind === "hit" && me.k === k ? "good" : "") : "empty", fib(k)); }))) + score(`부른 횟수 <b>${seen.length}번</b>`);
  };
  return [{ html: view(-1), text: `이번에는 한 번 구한 답을 적어 두겠습니다. 그냥 부르면 ${nodes.length}번입니다.` },
    ...log.map((e, i) => { const skip = under(nodes, e.id).length; return { label: `${fib(e.k)} 부르기`, html: view(i),
      text: (e.kind === "base" ? `${fib(e.k, "은", "는")} ${josa(e.value, "이라", "라")} 바로 답합니다.` : e.kind === "hit" ? `${fib(e.k, "은", "는")} 이미 적어 두었습니다. ${josa(e.value, "을", "를")} 꺼내 쓰고 아래의 ${skip}개는 부르지 않습니다.` : `${fib(e.k, "은", "는")} 처음이라 계산하러 내려갑니다.`) + (i === log.length - 1 ? ` 다 끝났습니다. ${nodes.length}번이 ${log.length}번으로 줄었습니다.` : "") }; })];
}

// 3. 작은 것부터 채우기. 한 번에 한 칸이나 두 칸 오를 때 계단을 오르는 방법의 수
const STEPS = 8;
function stairs(n) {
  const ways = [1, 1];
  for (let i = 2; i <= n; i++) ways[i] = ways[i - 1] + ways[i - 2];
  return ways;
}
function stairFrames(keep) {
  const ways = stairs(STEPS), all = ways.map((_, i) => i);
  const view = (top) => {
    const show = keep === "two" ? all.filter((i) => i <= top && i >= top - (top > 1 ? 2 : 1)) : all;
    return group("오르는 방법의 수", cells(show.map((i) => cell(i <= top ? ways[i] : "?", i > top ? "empty" : i === top && top > 1 ? "good" : top > 1 && i >= top - 2 ? "on" : "", `${i}칸`)))) + score(`기억하는 칸 <b>${keep === "two" ? 2 : top + 1}개</b>`);
  };
  return [{ html: view(1), text: `한 번에 한 칸이나 두 칸을 오를 수 있습니다. ${STEPS}칸을 오르는 방법은 몇 가지일까요? 0칸은 가만히 있는 1가지, 1칸도 1가지입니다.` },
    ...all.slice(2).map((i) => ({ label: `${i}칸 채우기`, html: view(i), text: `마지막에 한 칸을 올랐다면 ${i - 1}칸까지 ${ways[i - 1]}가지, 두 칸을 올랐다면 ${i - 2}칸까지 ${ways[i - 2]}가지입니다. 더하면 ${ways[i]}가지입니다.${i < STEPS ? "" : keep === "two" ? " 바로 앞의 두 칸만 기억하고도 같은 답을 구했습니다." : " 재귀 없이 앞에서부터 한 번씩만 계산했습니다."}` }))];
}

// 4. 동전 바꾸기. best[i] 는 i원을 만드는 가장 적은 개수, last[i] 는 그때 마지막에 낸 동전
function change(coins, amount) {
  const best = [0], last = [null], tries = [[]];
  for (let i = 1; i <= amount; i++) {
    tries[i] = coins.filter((c) => c <= i && best[i - c] < Infinity).map((c) => [c, best[i - c] + 1]);
    best[i] = Math.min(...tries[i].map(([, k]) => k));
    last[i] = tries[i].length ? tries[i].find(([, k]) => k === best[i])[0] : null;
  }
  return { best, last, tries };
}
// 큰 동전부터 고르기. 남은 돈을 맞추지 못하면 left 가 0보다 크다
function greedy(coins, amount) {
  const used = [];
  for (const c of [...coins].sort((a, b) => b - a)) while (amount >= c) { used.push(c); amount -= c; }
  return { used, left: amount };
}
const pickBack = (last, n) => (n ? [last[n], ...pickBack(last, n - last[n])] : []);
const SHOPS = { wrong: [[1, 4, 5], 8], right: [[1, 4, 5], 10], none: [[4, 5], 8] };
const coinRow = (label, list, cls) => group(label, cells(list.map((c) => cell(`${c}원`, cls))));
function coinFrames(key) {
  const [coins, amount] = SHOPS[key], { best, last, tries } = change(coins, amount), g = greedy(coins, amount), back = pickBack(last, amount), show = (v) => (v === Infinity ? "∞" : v);
  const table = (top, from = []) => group("가장 적은 동전 수", cells(best.map((v, i) => cell(i <= top ? show(v) : "?", i > top ? "empty" : i === top && top ? (v === Infinity ? "bad" : "good") : from.includes(i) ? "on" : "", `${i}원`))));
  return [{ html: groups([coinRow("쓸 수 있는 동전", coins, ""), coinRow("큰 동전부터 고르면", g.used, g.left ? "bad" : "on")]) + score(g.left ? `남은 돈 <b>${g.left}원</b>` : `동전 <b>${g.used.length}개</b>`), text: `${amount}원을 가장 적은 동전으로 만들려고 합니다. ${g.left ? `큰 동전부터 고르면 ${g.left}원이 남아 맞출 수 없습니다. 정말 만들 수 없을까요?` : `큰 동전부터 고르면 ${g.used.length}개입니다. 더 적게 낼 수 있을까요?`}` },
    { label: "표 만들기", html: table(0), text: "0원부터 차례로 채우겠습니다. 0원은 동전이 필요 없으니 0개입니다." },
    ...best.slice(1).map((v, j) => { const i = j + 1, t = tries[i]; return { label: `${i}원 채우기`, html: table(i, t.map(([c]) => i - c)),
      text: !t.length ? `어떤 동전으로도 ${i}원을 만들 수 없습니다. ∞로 적어 둡니다.` : t.length === 1 ? `마지막에 낼 수 있는 동전은 ${t[0][0]}원뿐입니다. ${i - t[0][0]}원의 ${best[i - t[0][0]]}개에 하나를 더해 ${v}개입니다.` : `마지막에 낸 동전이 ${t.map(([c, k]) => `${c}원이면 ${k}개`).join(", ")}입니다. 가장 적은 ${v}개를 적습니다.` }; }),
    { label: "낸 동전 되짚기", html: groups([coinRow("큰 동전부터", g.used, g.left || g.used.length > back.length ? "bad" : "good"), coinRow("동적 계획법", back, "good")]) + score(`가장 적은 동전 <b>${back.length}개</b>`),
      text: `칸마다 마지막에 낸 동전을 따라가면 ${back.map((c) => `${c}원`).join(", ")}입니다. ${g.left ? "큰 동전부터 고르는 방법은 만들 수 있는 금액도 놓쳤습니다." : g.used.length > back.length ? `큰 동전부터 고른 ${g.used.length}개보다 적습니다.` : "이 금액에서는 큰 동전부터 골라도 답이 같습니다."}` }];
}

// 5. 언제 쓸 수 있나. 네모난 길에서 가장 짧은 길과 가장 긴 길
const SQUARE = { A: [0.2, 0], B: [0.8, 0], C: [0.2, 1.6], D: [0.8, 1.6] }, SIDES = ["AB", "AC", "BD", "CD"];
function everyWay(from, to, path = [from]) {
  const v = path.at(-1);
  if (v === to) return [path];
  return SIDES.filter((s) => s.includes(v)).map((s) => s.replace(v, "")).filter((u) => !path.includes(u)).flatMap((u) => everyWay(from, to, [...path, u]));
}
const pickWay = (from, to, long) => everyWay(from, to).sort((p, q) => (long ? q.length - p.length : p.length - q.length))[0];
function wayFrames(long) {
  const one = pickWay("A", "B", long), two = pickWay("B", "D", long), whole = [...one, ...two.slice(1)], twice = Object.keys(SQUARE).filter((v) => whole.filter((u) => u === v).length > 1), word = long ? "가장 긴" : "가장 짧은";
  const draw = (path, cls, bad = []) => { const used = path.slice(1).map((v, i) => [path[i], v].sort().join("")); return drawTree(Object.keys(SQUARE).map((id) => ({ id, t: id, x: SQUARE[id][0], d: SQUARE[id][1], cls: bad.includes(id) ? "bad" : path.includes(id) ? cls : "" })), SIDES.map((s) => [s[0], s[1], used.includes(s) ? cls : ""]), "길"); };
  return [{ html: draw([], ""), text: `A에서 B를 거쳐 D까지 ${word} 길을 찾습니다. 같은 곳을 두 번 지날 수는 없습니다. A에서 B까지와 B에서 D까지로 나눠 풀어 보겠습니다.` },
    { label: "A에서 B까지", html: draw(one, "on") + score(`<b>${one.join(" ")}</b> · ${one.length - 1}칸`), text: `A에서 B까지 ${word} 길은 ${one.length - 1}칸입니다.` },
    { label: "B에서 D까지", html: draw(two, "on") + score(`<b>${two.join(" ")}</b> · ${two.length - 1}칸`), text: `B에서 D까지 ${word} 길은 ${two.length - 1}칸입니다.` },
    { label: "이어 붙이기", html: draw(whole, twice.length ? "on" : "good", twice) + score(`<b>${whole.join(" ")}</b>`), text: twice.length ? `이어 붙이면 ${twice.join(", ")}를 두 번 지나니 길이 될 수 없습니다. 작은 문제의 가장 좋은 답을 모아도 큰 문제의 답이 되지 않습니다.` : `이어 붙인 ${whole.length - 1}칸이 그대로 답입니다. 작은 문제의 가장 좋은 답으로 큰 문제의 답을 만들 수 있습니다.` }];
}
// 병합 정렬이 나누는 구간. 겹치는 것이 하나도 없다
function halves(n) {
  const nodes = [];
  let pos = 0;
  (function go(lo, hi, d, up) {
    const me = { id: `${lo}~${hi}`, t: lo === hi ? `${lo}` : `${lo}~${hi}`, d, up }, mid = Math.floor((lo + hi) / 2);
    nodes.push(me);
    if (lo < hi) go(lo, mid, d + 1, me.id);
    me.x = pos++;
    if (lo < hi) go(mid + 1, hi, d + 1, me.id);
  })(0, n - 1, 0, null);
  return nodes.map((v) => ({ ...v, x: v.x / (pos - 1) }));
}
function halfFrames() {
  const nodes = halves(8), deep = Math.max(...nodes.map((v) => v.d)), kinds = new Set(nodes.map((v) => v.id)).size;
  const draw = (d) => drawTree(nodes.map((v) => ({ ...v, cls: v.d === d ? "on" : v.d < d ? "done" : "" })), nodes.filter((v) => v.up).map((v) => [v.up, v.id]), "구간");
  return [{ html: draw(0), text: "병합 정렬은 여덟 칸을 반씩 나눠 풉니다. 0~7은 0번부터 7번 칸까지라는 뜻입니다." },
    ...Array.from({ length: deep }, (_, i) => i + 1).map((d) => { const n = nodes.filter((v) => v.d === d).length; return { label: `${n}개로 나누기`, html: draw(d) + score(`지금까지 나온 문제 <b>${nodes.filter((v) => v.d <= d).length}개</b> · 겹친 것 <b>0개</b>`), text: d < deep ? `${n}개로 나뉘었습니다. 서로 다른 구간이라 같은 문제가 없습니다.` : `문제 ${nodes.length}개가 ${kinds === nodes.length ? "모두 다릅니다" : "겹칩니다"}. 답을 적어 두어도 다시 꺼낼 일이 없으니 동적 계획법이 아니라 분할 정복입니다.` }; })];
}

// 6. 직접 세기
const COINS = [1, 4, 5], AMOUNTS = [10, 20, 30, 40];
// 적어 두지 않고 부르는 횟수. calls[i] = 자기 하나 + 동전마다 남은 금액을 부르는 횟수
function plainCalls(coins, amount) {
  const calls = [1];
  for (let i = 1; i <= amount; i++) calls[i] = 1 + coins.filter((c) => c <= i).reduce((s, c) => s + calls[i - c], 0);
  return calls[amount];
}
// 적어 두며 부르는 횟수와 실제로 계산한 금액의 수(0원 제외)
function memoCalls(coins, amount) {
  const seen = new Set();
  let calls = 0;
  (function go(n) { calls++; if (!n || seen.has(n)) return; seen.add(n); coins.forEach((c) => { if (c <= n) go(n - c); }); })(amount);
  return { calls, solved: seen.size };
}
function growFrames() {
  const rows = AMOUNTS.map((n) => [plainCalls(COINS, n), memoCalls(COINS, n).calls, n]);
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>금액</th><th>그냥 부르기</th><th>적어 두기</th><th>채운 칸</th></tr>${AMOUNTS.map((n, i) => `<tr><th>${n}원</th>${rows[i].map((v, j) => `<td class="${i < k && j ? "on" : ""}">${i < k ? num(v) : "-"}</td>`).join("")}</tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: `${COINS.map((c) => `${c}원`).join(", ")} 동전으로 금액을 만듭니다. 재귀로 부른 횟수와 표에서 채운 칸을 셉니다.` },
    ...AMOUNTS.map((n, i) => ({ label: `${n}원 세기`, html: table(i + 1), text: i ? `10원이 늘 때 그냥 부르면 약 ${Math.round(rows[i][0] / rows[i - 1][0])}배가 됩니다. 적어 두면 ${rows[i][1] - rows[i - 1][1]}번 늘어날 뿐입니다.` : `그냥 부르면 ${num(rows[i][0])}번, 적어 두면 ${rows[i][1]}번입니다. 표는 ${n}칸을 채웁니다.` }))];
}
const WALLETS = [[1, 5, 10], [5, 10, 50], [50, 100, 500]];
function needFrames() {
  const total = 1000, solved = WALLETS.map((w) => memoCalls(w, total).solved);
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>동전</th><th>위에서부터</th><th>아래에서부터</th></tr>${WALLETS.map((w, i) => `<tr><th>${w.join(", ")}원</th><td class="${i < k && solved[i] < total ? "on" : ""}">${i < k ? num(solved[i]) : "-"}</td><td>${i < k ? num(total) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: `${num(total)}원을 만듭니다. 답을 구한 금액이 몇 개인지 셉니다.` },
    ...WALLETS.map((w, i) => ({ label: `${w[0]}원부터 있을 때`, html: table(i + 1), text: solved[i] === total ? `${w[0]}원이 있으면 ${num(total)}원까지의 모든 금액이 필요합니다. 두 방법이 구한 금액의 수가 같습니다.` : `위에서부터 부르면 ${w[0]}원의 배수만 필요해서 ${num(solved[i])}개만 구합니다. 아래에서부터 1원씩 채우면 쓰지 않을 금액도 모두 거칩니다.` }))];
}

const DP = [
{ name: "같은 계산을 또 한다",
  head: "재귀는 이미 푼 문제를 모르고 다시 푼다",
  sub: "같은 질문을 받을 때마다 처음부터 다시 조사하는 것과 같습니다. 같은 색으로 칠해지는 칸이 몇 개인지 보세요.",
  show: () => choose([["fib(5)", 5], ["fib(4)", 4]], (n) => play(repeatFrames(n))),
  items: [
    ["겹치는 부분 문제", `<p>큰 문제를 풀다 보면 같은 작은 문제가 거듭 나오는 것을 겹치는 부분 문제(overlapping subproblems)라고 합니다. 동적 계획법은 이 성질이 있을 때 힘을 냅니다.</p>`],
    ["동적 계획법", `<p>작은 문제의 답을 한 번만 구해 적어 두고, 큰 문제를 풀 때 꺼내 쓰는 방법입니다. 영어로 dynamic programming이라 줄여서 DP라고 부릅니다. 여기서 programming은 코드를 짠다는 뜻이 아니라 계획을 세운다는 뜻입니다.</p>`],
    ["얼마나 늘어나나", `<p>n이 1 늘 때마다 부르는 횟수가 약 1.6배가 됩니다. 직접 센 값은 <a href="../recursion/index.html">재귀 페이지</a>에 있습니다.</p>`],
  ],
  sum: "서로 다른 문제는 몇 개 없는데 같은 문제를 거듭 풀어서 느리다" },

{ name: "적어 두고 꺼내 쓰기",
  head: "한 번 구한 답을 적어 두면 가지가 통째로 사라진다",
  sub: "재귀의 모양은 그대로 두고 답을 적는 일만 더합니다. 이미 적힌 답을 만나는 순간 그 아래는 부르지 않습니다.",
  show: () => choose([["fib(5)", 5], ["fib(4)", 4]], (n) => play(memoFrames(n))),
  items: [
    ["메모이제이션", `<p>구한 답을 적어 두고 다시 쓰는 것을 메모이제이션(memoization)이라고 합니다. 큰 문제에서 시작해 필요한 작은 문제로 내려가므로 위에서부터(top-down) 푼다고 말합니다.</p>`],
    ["코드", `<pre>long[] memo = new long[n + 1];
Arrays.fill(memo, -1);

long fib(int k) {
    if (k &lt; 2) return k;
    if (memo[k] != -1) return memo[k];
    return memo[k] = fib(k - 1) + fib(k - 2);
}</pre>`],
    ["아직 안 구했다는 표시", `<p>표를 0으로 두고 "0이면 안 구한 것"으로 보면 안 됩니다. 답이 정말 0인 문제는 적어 두어도 매번 다시 계산합니다. 답이 될 수 없는 -1 같은 값으로 채웁니다.</p>`],
  ],
  sum: "메모이제이션은 재귀에 '적어 두기'를 더해 같은 문제를 한 번만 풀게 한다" },

{ name: "작은 것부터 채우기",
  head: "필요한 답이 늘 먼저 준비되도록 순서를 정한다",
  sub: "재귀로 내려가지 않고 작은 칸부터 채워 올라갑니다. 계단을 오르는 방법의 수를 0칸부터 구해 보세요.",
  show: () => choose([["모두 기억하기", "all"], ["두 칸만 기억하기", "two"]], (k) => play(stairFrames(k))),
  items: [
    ["점화식", `<p>작은 답으로 큰 답을 만드는 식을 점화식이라고 합니다. 이 문제는 <code>ways[i] = ways[i-1] + ways[i-2]</code>입니다. 마지막에 무엇을 했는지로 나누면 식이 잘 떠오릅니다.</p>`],
    ["아래에서부터", `<p>작은 문제부터 차례로 푸는 것을 아래에서부터(bottom-up) 푼다고 합니다. 재귀를 쓰지 않으니 깊이 때문에 스택이 넘칠 일이 없습니다.</p>`],
    ["기억할 칸 줄이기", `<p>바로 앞의 두 칸만 보는 식이라면 나머지는 버려도 됩니다. O(N)이던 메모리가 O(1)이 됩니다. 대신 어떻게 그 답에 닿았는지는 되짚을 수 없습니다.</p>`],
  ],
  sum: "점화식을 세우고, 필요한 칸이 먼저 채워지는 순서로 표를 채운다" },

{ name: "동전 바꾸기",
  head: "눈앞의 가장 큰 동전이 늘 정답은 아니다",
  sub: "1원, 4원, 5원 동전이 있는 가게에서 거스름돈을 가장 적은 개수로 주려고 합니다. 큰 동전부터 고른 답과 견줘 보세요.",
  show: () => choose([["8원", "wrong"], ["10원", "right"], ["1원 없이 8원", "none"]], (k) => play(coinFrames(k))),
  items: [
    ["칸의 뜻부터 정한다", `<p>i번 칸에 무엇을 적을지 한 문장으로 정합니다. 여기서는 "i원을 만드는 가장 적은 동전 수"입니다. 뜻이 분명하면 식은 "마지막에 낸 동전"을 하나씩 가정해서 나옵니다.</p>`],
    ["코드", `<pre>int[] best = new int[amount + 1];
Arrays.fill(best, amount + 1);
best[0] = 0;
for (int i = 1; i &lt;= amount; i++)
    for (int c : coins)
        if (c &lt;= i) best[i] = Math.min(best[i], best[i - c] + 1);
return best[amount] &gt; amount ? -1 : best[amount];</pre><p>∞ 대신 <code>amount + 1</code>을 씁니다. 1원짜리로만 내도 amount개이니 이보다 큰 답은 없습니다. <code>Integer.MAX_VALUE</code>를 쓰면 1을 더할 때 넘쳐서 음수가 됩니다.</p>`],
    ["그리디 알고리즘과 다른 점", `<p>그리디는 지금 가장 좋아 보이는 것 하나만 골라 나아갑니다. 동적 계획법은 가능한 선택을 모두 견줍니다. 우리나라 동전처럼 큰 동전이 작은 동전의 배수이면 그리디로도 맞습니다.</p>`],
    ["걸리는 시간", `<p>채울 칸의 수에 한 칸을 채우는 일을 곱합니다. 금액이 N이고 동전이 K가지면 O(NK)입니다.</p>`],
  ],
  sum: "칸의 뜻을 정하고, 마지막 선택을 모두 견줘 가장 좋은 것을 적는다" },

{ name: "언제 쓸 수 있나",
  head: "작은 답으로 큰 답을 만들 수 있고, 작은 문제가 겹쳐야 한다",
  sub: "두 조건 가운데 하나라도 없으면 동적 계획법이 맞지 않습니다. 비슷해 보이는 세 문제를 견줘 보세요.",
  show: () => choose([["가장 짧은 길", "short"], ["가장 긴 길", "long"], ["병합 정렬", "half"]], (k) => play(k === "half" ? halfFrames() : wayFrames(k === "long"))),
  items: [
    ["최적 부분 구조", `<p>큰 문제의 가장 좋은 답 안에 작은 문제의 가장 좋은 답이 들어 있는 성질입니다. 영어로 optimal substructure라고 합니다. 같은 계산이 반복된다는 뜻이 아닙니다.</p>`],
    ["두 조건", `<table><tr><th>조건</th><th>없으면</th></tr><tr><td>최적 부분 구조</td><td>이어 붙인 답이 틀린다</td></tr><tr><td>겹치는 부분 문제</td><td>답은 맞지만 적어 둘 까닭이 없다</td></tr></table>`],
    ["분할 정복과 다른 점", `<p>둘 다 문제를 작게 나눕니다. 분할 정복은 나눈 문제가 서로 겹치지 않고, 동적 계획법은 겹칩니다. 병합 정렬과 퀵 정렬은 분할 정복입니다.</p>`],
  ],
  sum: "최적 부분 구조와 겹치는 부분 문제가 함께 있을 때 동적 계획법을 쓴다" },

{ name: "직접 세기",
  head: "위에서부터는 필요한 것만, 아래에서부터는 모두 구한다",
  sub: "동전 문제를 여러 방법으로 풀며 일한 횟수를 셉니다. 적어 두는 두 방법 사이에도 차이가 있습니다.",
  show: () => choose([["적어 두면 얼마나", "grow"], ["위에서와 아래에서", "need"]], (k) => play(k === "grow" ? growFrames() : needFrames())),
  items: [
    ["두 방법 고르기", `<table><tr><th></th><th>위에서부터</th><th>아래에서부터</th></tr><tr><td>모양</td><td>재귀와 적어 두기</td><td>반복문과 표</td></tr><tr><td>구하는 문제</td><td>필요한 것만</td><td>대개 모두</td></tr><tr><td>조심할 것</td><td>깊으면 스택이 넘침</td><td>채우는 순서</td></tr></table>`],
    ["구한 수가 적다고 늘 빠른 것은 아니다", `<p>함수를 부르는 데도 시간이 듭니다. 모든 칸이 필요한 문제라면 반복문이 대개 더 빠릅니다.</p>`],
  ],
  sum: "필요한 칸이 드문드문하면 위에서부터, 거의 다 필요하면 아래에서부터 푼다" },
];
