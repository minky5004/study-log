const num = (x) => x.toLocaleString("ko-KR");

// 트리는 { 정점: 부모 }. 뿌리는 1번이고 부모가 없다
const TREE = { 2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 3, 8: 4, 9: 4, 10: 8, 11: 7 };
const SPOT = { 1: 0.57, 2: 0.29, 3: 0.85, 4: 0.125, 5: 0.45, 6: 0.7, 7: 1, 8: 0, 9: 0.25, 10: 0, 11: 1 };
const depth = (up, v) => (up[v] ? 1 + depth(up, up[v]) : 0);
const toRoot = (up, v) => (up[v] ? [v, ...toRoot(up, up[v])] : [v]);
const draw = (color, lines = {}) => drawTree(Object.keys(SPOT).map((v) => ({ id: v, t: v, x: SPOT[v], d: depth(TREE, v), cls: color[v] || "" })), Object.entries(TREE).map(([v, p]) => [String(p), v, lines[v] || ""]));

// 1 · 2. 한 칸씩 올라가기. rule 이 "parent" 면 두 정점의 부모끼리 견주는 틀린 방법
function climb(up, a, b, rule = "node") {
  const log = [];
  for (;;) {
    const da = depth(up, a), db = depth(up, b);
    if (da !== db) {
      if (da > db) a = up[a]; else b = up[b];
      log.push({ kind: "level", a, b });
    } else if (rule === "node" ? a === b : up[a] === up[b]) return { log, answer: rule === "node" ? a : up[a] };
    else { a = up[a]; b = up[b]; log.push({ kind: "together", a, b }); }
  }
}
function climbView(log, a, b, answer) {
  const past = [{ a, b }, ...log], now = past.at(-1);
  return draw({ ...paint(past.flatMap((e) => [e.a, e.b]), "done"), ...paint([now.a, now.b], "on"), ...(answer ? { [answer]: "good" } : {}) });
}
function climbFrames([a, b]) {
  const { log, answer } = climb(TREE, a, b), da = depth(TREE, a), db = depth(TREE, b);
  return [{ html: climbView([], a, b), text: `${a}번의 깊이는 ${da}, ${b}번의 깊이는 ${db}입니다. ${da === db ? "깊이가 같으니 바로 함께 올라갑니다." : "깊이부터 맞추겠습니다."}` },
    ...log.map((e, i) => { const end = i === log.length - 1; return { label: e.kind === "level" ? "깊이 맞추기" : "함께 올라가기", html: climbView(log.slice(0, i + 1), a, b, end && answer) + (end ? score(`최소 공통 조상 <b>${answer}번</b>`) : ""),
      text: end ? `둘 다 ${answer}번에서 만났습니다. 처음 만난 곳이 가장 가까운 공통 조상입니다.` : e.kind === "level" ? `더 깊은 쪽만 한 칸 올려 ${e.a}번과 ${e.b}번이 되었습니다.${depth(TREE, e.a) === depth(TREE, e.b) ? " 이제 깊이가 같습니다." : ""}` : `둘 다 한 칸씩 올라가 ${e.a}번과 ${e.b}번이 되었습니다. 아직 다릅니다.` }; })];
}

// 2. 한쪽이 조상이면
const INSIDE = [10, 2];
function insideFrames(rule) {
  const [a, b] = INSIDE, { log, answer } = climb(TREE, a, b, rule), right = climb(TREE, a, b).answer;
  return [{ html: climbView([], a, b), text: `${b}번은 ${a}번의 조상입니다. 자기 자신도 조상으로 치니 답은 ${right}번이어야 합니다.` },
    ...log.map((e, i) => ({ label: "깊이 맞추기", html: climbView(log.slice(0, i + 1), a, b), text: `${a}번 쪽을 한 칸 올려 ${e.a}번이 되었습니다.${e.a === e.b ? " 벌써 같은 정점에 있습니다." : ""}` })),
    { label: rule === "node" ? "같은 정점인지 보기" : "부모가 같은지 보기", html: draw({ [right]: "on", [answer]: answer === right ? "good" : "bad" }) + score(`이 방법의 답 <b>${answer}번</b>`),
      text: answer === right ? `두 정점이 같으니 ${answer}번에서 멈춥니다. 맞는 답입니다.` : `둘 다 ${right}번이라 부모도 ${answer}번으로 같습니다. 그래서 ${answer}번을 답으로 내지만 틀렸습니다. 한 칸 더 올라가 버렸습니다.` }];
}

// 3. 두 정점 사이 거리
function route(up, a, b) {
  const top = climb(up, a, b).answer, side = (v) => toRoot(up, v).slice(0, toRoot(up, v).indexOf(top));
  return { top, path: [...side(a), top, ...side(b).reverse()] };
}
function routeFrames([a, b]) {
  const { top, path } = route(TREE, a, b), da = depth(TREE, a), db = depth(TREE, b), dt = depth(TREE, top), edges = (v) => toRoot(TREE, v).slice(0, -1);
  const shared = edges(top), mine = path.filter((v) => v !== top);
  return [{ html: draw(paint([a, b], "on")), text: `${a}번에서 ${b}번까지 선을 몇 개 지나야 할까요?` },
    { label: `뿌리에서 ${a}번까지`, html: draw(paint([1, a], "on"), paint(edges(a), "on")) + score(`<b>${da}칸</b>`), text: `뿌리에서 ${a}번까지는 깊이와 같은 ${da}칸입니다.` },
    { label: `뿌리에서 ${b}번까지`, html: draw(paint([1, b], "on"), paint(edges(b), "on")) + score(`<b>${da} + ${db} = ${da + db}칸</b>`), text: `뿌리에서 ${b}번까지는 ${db}칸입니다. 더하면 ${da + db}칸입니다.` },
    { label: "겹친 길 빼기", html: draw({ ...paint([a, b], "on"), [top]: "bad" }, { ...paint(mine, "on"), ...paint(shared, "bad") }) + score(`<b>${da} + ${db} - 2 × ${dt} = ${path.length - 1}칸</b>`), text: dt ? `뿌리에서 최소 공통 조상 ${top}번까지의 ${dt}칸은 두 번 더했고 지나갈 필요도 없습니다. 두 번 뺍니다.` : `최소 공통 조상이 뿌리라 겹친 길이 없습니다. 뺄 것이 0칸입니다.` },
    { label: "길 확인하기", html: draw({ ...paint(path, "on"), [top]: "good" }, paint(mine, "good")) + score(`<b>${path.join(" → ")}</b>`), text: `실제로 지나는 선도 ${path.length - 1}개입니다. 최소 공통 조상에서 방향이 바뀝니다.` }];
}

// 4. 두 배씩 건너뛰기. 3번에서 두 갈래로 길게 늘어진 트리
const LONG = Object.fromEntries([...Array.from({ length: 11 }, (_, i) => [i + 2, i + 1]), [13, 3], ...Array.from({ length: 5 }, (_, i) => [i + 14, i + 13])]);
// table[k][v] = v 에서 2^k 칸 위. 뿌리 위는 뿌리로 둔다
function jumpTable(up) {
  const all = [1, ...Object.keys(up).map(Number)], deep = Math.max(...all.map((v) => depth(up, v))), table = [Object.fromEntries(all.map((v) => [v, up[v] || 1]))];
  while (2 ** table.length <= deep) { const last = table.at(-1); table.push(Object.fromEntries(all.map((v) => [v, last[last[v]]]))); }
  return table;
}
function leap(up, a, b) {
  const table = jumpTable(up), log = [];
  if (depth(up, a) < depth(up, b)) [a, b] = [b, a];
  const gap = depth(up, a) - depth(up, b);
  for (let k = table.length - 1; k >= 0; k--) if ((gap >> k) & 1) { a = table[k][a]; log.push({ kind: "level", size: 2 ** k, a, b }); }
  if (a === b) return { log, gap, answer: a };
  for (let k = table.length - 1; k >= 0; k--) {
    const to = [table[k][a], table[k][b]], go = to[0] !== to[1];
    if (go) [a, b] = to;
    log.push({ kind: go ? "go" : "stay", size: 2 ** k, a, b, to });
  }
  return { log, gap, answer: table[0][a] };
}
const powers = (n) => Array.from({ length: 31 }, (_, k) => 30 - k).filter((k) => (n >> k) & 1).map((k) => 2 ** k);
function leapFrames([a, b]) {
  const { log, gap, answer } = leap(LONG, a, b), da = depth(LONG, a), db = depth(LONG, b);
  const view = (x, y, extra = {}) => [[a, x], [b, y]].map(([from, now]) => group(`뿌리에서 ${from}번까지`, cells(toRoot(LONG, from).reverse().map((v) => cell(v, extra[v] || (v === now ? "on" : depth(LONG, v) > depth(LONG, now) ? "done" : ""), depth(LONG, v)))))).join("");
  const frames = [{ html: view(a, b), text: `큰 숫자가 정점, 작은 숫자가 깊이입니다. ${a}번은 깊이 ${da}, ${b}번은 깊이 ${josa(db, "이라", "라")} ${gap}칸 차이가 납니다. ${gap}칸은 ${powers(gap).join(" + ")}칸입니다.` }];
  log.forEach((e) => frames.push(e.kind === "level" ? { label: `${e.size}칸 올리기`, html: view(e.a, e.b), text: `${a}번 쪽을 한 번에 ${e.size}칸 올려 ${e.a}번이 되었습니다.${e.a === e.b ? ` 두 정점이 같아졌으니 ${e.a}번이 답입니다.` : depth(LONG, e.a) === depth(LONG, e.b) ? " 깊이가 같아졌습니다." : ""}` }
    : e.kind === "stay" ? { label: `${e.size}칸 위 보기`, html: view(e.a, e.b, { [e.to[0]]: "bad" }), text: `${e.size}칸 위는 둘 다 ${e.to[0]}번입니다. 같으면 너무 많이 올라간 것일 수 있어 뛰지 않습니다.` }
    : { label: `${e.size}칸 위 보기`, html: view(e.a, e.b), text: `${e.size}칸 위가 ${e.to[0]}번과 ${e.to[1]}번으로 다릅니다. 아직 만나지 않았으니 둘 다 뜁니다.` }));
  const last = log.at(-1);
  if (last.a === last.b) frames.at(-1).html = view(last.a, last.b, { [answer]: "good" }) + score(`최소 공통 조상 <b>${answer}번</b>`);
  else frames.push({ label: "한 칸 위가 답", html: view(last.a, last.b, { [answer]: "good" }) + score(`최소 공통 조상 <b>${answer}번</b>`), text: `더 뛸 수 있는 크기가 없습니다. 지금은 만나기 바로 아래이니 한 칸 위인 ${answer}번이 답입니다.` });
  return frames;
}

// 5. 표 채우기
function tableFrames() {
  const table = jumpTable(TREE), all = Object.keys(SPOT).map(Number), sizes = table.map((_, k) => 2 ** k), me = 10;
  const view = (full, one = false, mark = []) => `<div class="scroll"><table class="mx"><tr><th>정점</th>${sizes.map((s) => `<th>${s}칸 위</th>`).join("")}</tr>${all.map((v) => `<tr><th>${v}번</th>${sizes.map((_, k) => `<td class="${mark.includes(`${k},${v}`) ? "on" : ""}">${k < full || (one && k === full && v === me) ? table[k][v] : "-"}</td>`).join("")}</tr>`).join("")}</table></div>`;
  return [{ html: draw({}), text: "이 트리의 정점마다 1칸 위, 2칸 위, 4칸 위를 미리 적어 두겠습니다." },
    { label: "1칸 위 적기", html: view(1), text: "1칸 위는 부모입니다. 뿌리인 1번은 위가 없으니 자기 자신을 적습니다." },
    ...sizes.slice(1).flatMap((s, i) => { const k = i + 1, mid = table[k - 1][me]; return [
      { label: `${me}번의 ${s}칸 위`, html: view(k, true, [`${k - 1},${me}`, `${k - 1},${mid}`, `${k},${me}`]), text: `${me}번의 ${s / 2}칸 위는 ${mid}번이고, ${mid}번의 ${s / 2}칸 위는 ${table[k][me]}번입니다. 그래서 ${me}번의 ${s}칸 위는 ${table[k][me]}번입니다.` },
      { label: `${s}칸 위 모두 적기`, html: view(k + 1), text: `나머지도 ${s / 2}칸을 두 번 올라가 채웁니다. 뿌리를 넘어가면 1번에 머뭅니다.${k === sizes.length - 1 ? ` 가장 깊은 곳이 깊이 ${josa(depth(TREE, me), "이라", "라")} 여기까지면 충분합니다.` : ""}` }]; })];
}

// 6. 직접 세기. 큰 트리는 배열로 만든다. 부모나 표를 한 번 읽을 때마다 1로 센다
const SHAPES = { line: (v) => Math.max(1, v - 2), even: (v) => Math.max(1, v >> 1) };
function bigTree(n, shape) {
  const up = new Int32Array(n + 1), deep = new Int32Array(n + 1), table = [up];
  up[1] = 1;
  for (let v = 2; v <= n; v++) { up[v] = SHAPES[shape](v); deep[v] = deep[up[v]] + 1; }
  const top = deep.reduce((a, b) => Math.max(a, b), 0);
  while (2 ** table.length <= top) { const last = table.at(-1); table.push(last.map((p) => last[p])); }
  return { n, deep, table, filled: (table.length - 1) * n };
}
function slowCount({ deep, table: [up] }, a, b) {
  let looks = 0;
  while (deep[a] > deep[b]) { a = up[a]; looks++; }
  while (deep[b] > deep[a]) { b = up[b]; looks++; }
  while (a !== b) { a = up[a]; b = up[b]; looks += 2; }
  return { looks, answer: a };
}
function fastCount({ deep, table }, a, b) {
  let looks = 0;
  if (deep[a] < deep[b]) [a, b] = [b, a];
  const gap = deep[a] - deep[b];
  for (let k = table.length - 1; k >= 0; k--) if ((gap >> k) & 1) { a = table[k][a]; looks++; }
  if (a === b) return { looks, answer: a };
  for (let k = table.length - 1; k >= 0; k--) { const x = table[k][a], y = table[k][b]; looks += 2; if (x !== y) { a = x; b = y; } }
  return { looks: looks + 1, answer: table[0][a] };
}
const grid = (heads, rows, k) => `<div class="scroll"><table class="mx"><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map(([name, ...list], i) => `<tr><th>${name}</th>${list.map((v, j) => `<td class="${i < k && v === Math.min(...list) && list.some((x) => x !== v) ? "on" : ""}">${i < k ? num(v) : "-"}</td>`).join("")}</tr>`).join("")}</table></div>`;
const SIZES = [100, 1000, 10000, 100000];
function sizeFrames(shape) {
  const rows = SIZES.map((n) => { const t = bigTree(n, shape), pair = shape === "line" ? [n, n - 1] : [n, 2 ** Math.floor(Math.log2(n))]; return [num(n), slowCount(t, ...pair).looks, fastCount(t, ...pair).looks]; });
  const heads = ["정점 수", "한 칸씩", "두 배씩"];
  return [{ html: grid(heads, rows, 0), text: shape === "line" ? "뿌리에서 두 줄로 길게 늘어진 트리입니다. 두 줄의 끝에 있는 정점끼리 최소 공통 조상을 찾으며 위를 읽은 횟수를 셉니다." : "정점마다 자식이 둘씩 있어 고르게 퍼진 트리입니다. 맨 아래에 있는 두 정점의 최소 공통 조상을 찾습니다." },
    ...rows.map((r, i) => ({ label: `${r[0]}개 세기`, html: grid(heads, rows, i + 1), text: shape === "line" ? `한 칸씩 올라가면 ${num(r[1])}번, 두 배씩 건너뛰면 ${r[2]}번입니다.${i === rows.length - 1 ? " 깊은 트리일수록 차이가 벌어집니다." : ""}` : `한 칸씩 올라가도 ${r[1]}번이면 됩니다. 두 배씩 건너뛰면 ${r[2]}번입니다.${i === rows.length - 1 ? ` 정점이 ${num(SIZES[i])}개여도 깊이가 얕아 한 칸씩 올라가도 괜찮습니다.` : ""}` }))];
}
const ASKS = [1, 10, 100, 1000];
function askRows() {
  const n = 10000, t = bigTree(n, "line"), rows = [];
  let seed = 7, slow = 0, fast = t.filled;
  const pick = () => (seed = (seed * 48271) % 2147483647) % n + 1;
  for (let q = 1; q <= ASKS.at(-1); q++) { const a = pick(), b = pick(); slow += slowCount(t, a, b).looks; fast += fastCount(t, a, b).looks; if (ASKS.includes(q)) rows.push([`${num(q)}번`, slow, fast]); }
  return { rows, filled: t.filled };
}
function askFrames() {
  const { rows, filled } = askRows(), heads = ["질문 수", "한 칸씩", "두 배씩"];
  return [{ html: grid(heads, rows, 0), text: `정점 10,000개가 두 줄로 늘어진 트리에서 아무 두 정점이나 골라 묻습니다. 두 배씩 건너뛰는 쪽은 표를 채운 ${num(filled)}칸도 일한 횟수에 넣습니다.` },
    ...rows.map((r, i) => ({ label: `${r[0]} 묻기`, html: grid(heads, rows, i + 1), text: r[1] < r[2] ? "표를 채우는 일이 더 큽니다. 몇 번 묻지 않을 때는 한 칸씩 올라가는 편이 낫습니다." : `표를 한 번 채워 둔 값을 합니다. 한 칸씩 올라가는 쪽이 약 ${num(Math.round(r[1] / r[2]))}배 많이 일했습니다.` }))];
}

const LCA = [
{ name: "함께 올라가기",
  head: "깊이를 맞춘 뒤 함께 올라가면 처음 만나는 곳이 답이다",
  sub: "가계도에서 두 사람의 가장 가까운 공통 조상을 찾는 것과 같습니다. 두 정점을 골라 한 칸씩 올려 보세요.",
  show: () => choose([["10번과 5번", [10, 5]], ["9번과 11번", [9, 11]], ["8번과 9번", [8, 9]]], (p) => play(climbFrames(p))),
  items: [
    ["최소 공통 조상", `<p>두 정점에서 뿌리로 올라갈 때 둘 다 지나는 정점이 공통 조상입니다. 그 가운데 가장 깊은 것, 곧 두 정점에 가장 가까운 것을 최소 공통 조상이라고 합니다. 영어 lowest common ancestor를 줄여 LCA라고 부릅니다.</p>`],
    ["왜 깊이부터 맞추나", `<p>깊이가 다르면 한 칸씩 함께 올라가도 엇갈려서 만나지 못합니다. 깊이를 맞춰 두면 뿌리까지 남은 칸이 같아서 반드시 같은 때에 만납니다.</p>`],
    ["코드", `<pre>int lca(int a, int b) {
    while (depth[a] &gt; depth[b]) a = parent[a];
    while (depth[b] &gt; depth[a]) b = parent[b];
    while (a != b) {
        a = parent[a];
        b = parent[b];
    }
    return a;
}</pre>`],
    ["깊이와 부모 구하기", `<p>뿌리에서 시작해 <a href="../dfs-bfs/index.html">DFS나 BFS</a>로 한 번 훑으면 정점마다 깊이와 부모를 적을 수 있습니다. O(N)입니다.</p>`],
  ],
  sum: "더 깊은 쪽을 올려 깊이를 맞추고, 같은 정점이 될 때까지 함께 올라간다" },

{ name: "한쪽이 조상이면",
  head: "부모를 견주지 말고 정점이 같은지부터 본다",
  sub: "10번과 2번을 고르면 2번이 10번의 조상입니다. 멈추는 조건을 바꿔 가며 답이 어떻게 달라지는지 보세요.",
  show: () => choose([["부모끼리 견주기", "parent"], ["정점끼리 견주기", "node"]], (r) => play(insideFrames(r))),
  items: [
    ["자기 자신도 조상이다", `<p>최소 공통 조상을 찾을 때는 정점 자신도 자기 조상으로 칩니다. 그래서 한쪽이 다른 쪽의 조상이면 그 조상이 바로 답입니다.</p>`],
    ["찾기 어려운 실수", `<p>부모끼리 견주는 코드는 두 정점이 다른 가지에 있으면 늘 맞습니다. 한쪽이 조상이거나 두 정점이 같을 때만 틀려서 예제 몇 개로는 드러나지 않습니다.</p>`],
    ["시험해 볼 입력", `<ul><li>한쪽이 다른 쪽의 조상인 두 정점</li><li>같은 정점 두 개</li><li>한쪽이 뿌리인 두 정점</li></ul>`],
  ],
  sum: "깊이를 맞춘 뒤 두 정점이 같으면 그 자리가 답이다" },

{ name: "두 정점 사이 거리",
  head: "거리는 깊이 둘을 더하고 겹친 길을 두 번 뺀 값이다",
  sub: "트리에서는 두 정점을 잇는 길이 하나뿐입니다. 그 길은 최소 공통 조상까지 올라갔다가 내려옵니다.",
  show: () => choose([["10번과 5번", [10, 5]], ["9번과 11번", [9, 11]], ["10번과 2번", [10, 2]]], (p) => play(routeFrames(p))),
  items: [
    ["식", `<p><code>거리 = depth[a] + depth[b] - 2 × depth[lca]</code></p><p>한쪽이 조상이어도 그대로 맞습니다.</p>`],
    ["선마다 길이가 다르면", `<p>깊이 대신 뿌리에서부터의 거리를 적어 두고 같은 식을 씁니다. 깊이는 최소 공통 조상을 찾는 데 여전히 필요합니다.</p>`],
    ["어디에 쓰나", `<ul><li>트리에서 두 정점 사이의 거리와 길</li><li>조직도에서 두 사람이 함께 속한 가장 작은 부서</li></ul><p>깃에서 두 브랜치를 합칠 때 찾는 공통 커밋도 비슷한 문제입니다. 커밋은 부모가 둘일 수 있어 트리보다 복잡합니다.</p>`],
  ],
  sum: "최소 공통 조상을 알면 두 정점 사이의 거리와 길을 바로 구한다" },

{ name: "두 배씩 건너뛰기",
  head: "한 칸씩 말고 8칸, 4칸, 2칸, 1칸으로 뛴다",
  sub: "트리가 길게 늘어지면 한 칸씩 올라가는 일이 오래 걸립니다. 1칸, 2칸, 4칸, 8칸 위가 어디인지 미리 적어 두었다면 몇 번 만에 갈 수 있을까요?",
  show: () => choose([["12번과 18번", [12, 18]], ["12번과 3번", [12, 3]]], (p) => play(leapFrames(p))),
  items: [
    ["어떤 칸 수든 만들 수 있다", `<p>모든 수는 1, 2, 4, 8을 골라 더해 만들 수 있습니다. 13칸은 8 + 4 + 1칸입니다. 그래서 백만 칸을 올라가도 스무 번이면 됩니다.</p>`],
    ["왜 큰 칸부터 보나", `<p>만나기 바로 아래까지 가는 칸 수를 큰 자리부터 정하는 것입니다. 뛴 곳이 다르면 아직 덜 올라간 것이니 뛰고, 같으면 뛰지 않습니다. <a href="../binary-search/index.html">이분 탐색</a>처럼 남은 범위가 절반씩 줄어듭니다.</p>`],
    ["코드", `<pre>int lca(int a, int b) {
    if (depth[a] &lt; depth[b]) { int t = a; a = b; b = t; }
    int gap = depth[a] - depth[b];
    for (int k = LOG - 1; k &gt;= 0; k--)
        if ((gap &gt;&gt; k &amp; 1) == 1) a = up[k][a];
    if (a == b) return a;
    for (int k = LOG - 1; k &gt;= 0; k--)
        if (up[k][a] != up[k][b]) {
            a = up[k][a];
            b = up[k][b];
        }
    return up[0][a];
}</pre>`],
  ],
  sum: "큰 칸부터 뛰어 보고, 만나기 바로 아래에서 멈춘 뒤 한 칸 올라간다" },

{ name: "표 채우기",
  head: "2칸 위는 1칸을 두 번, 4칸 위는 2칸을 두 번 올라간 곳이다",
  sub: "건너뛰려면 정점마다 1칸, 2칸, 4칸 위를 미리 알아야 합니다. 이미 채운 열로 다음 열을 채웁니다.",
  show: () => play(tableFrames()),
  items: [
    ["점화식", `<p><code>up[k][v] = up[k-1][up[k-1][v]]</code></p><p>앞에서 구한 답으로 다음 답을 만드니 <a href="../dp/index.html">동적 계획법</a>입니다.</p>`],
    ["코드", `<pre>// up[0][v] = v의 부모, 뿌리는 자기 자신
for (int k = 1; k &lt; LOG; k++)
    for (int v = 1; v &lt;= n; v++)
        up[k][v] = up[k - 1][up[k - 1][v]];</pre>`],
    ["열이 몇 개 필요한가", `<p>가장 큰 깊이만큼 뛸 수 있으면 됩니다. 정점이 10만 개면 깊이는 많아야 99,999이니 17열이면 충분합니다. 칸은 모두 N log N개입니다.</p>`],
    ["뿌리의 부모", `<p>뿌리의 위를 뿌리로 두면 너무 많이 뛰어도 배열 밖으로 나가지 않습니다. 두 정점이 모두 뿌리에 닿아 같아지니 뛰지 않는 쪽으로 처리됩니다.</p>`],
  ],
  sum: "앞 열을 두 번 따라가 다음 열을 채운다. 표를 만드는 데 O(N log N)이 든다" },

{ name: "직접 세기",
  head: "깊은 트리에서 여러 번 물을 때 표가 값을 한다",
  sub: "두 방법이 위를 몇 번 읽는지 셉니다. 트리의 모양과 질문의 수를 바꿔 가며 견줘 보세요.",
  show: () => choose([["길게 늘어진 트리", "line"], ["고르게 퍼진 트리", "even"], ["질문이 많으면", "ask"]], (k) => play(k === "ask" ? askFrames() : sizeFrames(k))),
  items: [
    ["두 방법 고르기", `<table><tr><th></th><th>한 칸씩</th><th>두 배씩</th></tr><tr><td>준비</td><td>O(N)</td><td>O(N log N)</td></tr><tr><td>질문 하나</td><td>O(깊이)</td><td>O(log N)</td></tr><tr><td>더 쓰는 칸</td><td>깊이와 부모</td><td>표 N log N칸</td></tr></table>`],
    ["준비에 든 일", `<p>깊이와 부모를 구하는 O(N)은 두 방법이 모두 하는 일이라 세지 않았습니다.</p>`],
  ],
  sum: "얕은 트리나 질문이 적을 때는 한 칸씩, 깊고 질문이 많으면 두 배씩" },
];
