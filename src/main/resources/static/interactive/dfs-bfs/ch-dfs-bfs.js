const num = (x) => x.toLocaleString("ko-KR");

// 그래프. 이웃은 이름 순서로 본다
const SPOTS = { A: [0.5, 0], B: [0.2, 1], C: [0.8, 1], D: [0, 2], E: [0.5, 2], F: [1, 2], G: [0, 3] };
const LINKS = ["AB", "AC", "BD", "BE", "CE", "CF", "DG"];
const NAMES = Object.keys(SPOTS);
const near = (v) => NAMES.filter((u) => LINKS.includes(u + v) || LINKS.includes(v + u));
const map = (color, text = {}) => drawTree(NAMES.map((id) => ({ id, t: text[id] || id, x: SPOTS[id][0], d: SPOTS[id][1], cls: color[id] || "" })), LINKS.map(([a, b]) => [a, b]), "그래프");
const row = (label, list) => group(label, cells(list.length ? list : [cell("비었음", "empty")]));

// 1. 끝까지 가 보고 돌아오기. path 는 시작에서 지금 자리까지 온 길(호출 스택)
function dfs(start) {
  const seen = [], log = [];
  const go = (v, path) => {
    const here = [...path, v];
    seen.push(v);
    log.push({ v, path: here, seen: [...seen] });
    let last = v;
    for (const u of near(v)) {
      if (seen.includes(u)) continue;
      if (last !== v) log.push({ v, path: here, seen: [...seen], from: last });
      last = go(u, here);
    }
    return last;
  };
  go(start, []);
  return log;
}
function deepFrames(start) {
  const log = dfs(start);
  const view = (e) => map({ ...paint(e.seen, "done"), ...paint(e.path, "good"), [e.v]: "on" }) + row("시작에서 온 길", e.path.map((v) => cell(v, v === e.v ? "on" : "good"))) + score(`들른 순서 <b>${e.seen.join(" ")}</b>`);
  return log.map((e, i) => i === 0 ? { html: view(e), text: `${start}에서 출발합니다. 갈 수 있는 곳이 여럿이면 이름이 빠른 곳부터 갑니다.` }
    : e.from ? { label: `${e.v}까지 돌아가기`, html: view(e), text: `${e.from}에서는 새로 갈 곳이 없습니다. 온 길을 되짚어 아직 안 간 이웃이 남은 ${e.v}까지 돌아갑니다.` }
    : { label: `${e.v}로 가기`, html: view(e), text: `${e.path.at(-2)}의 이웃 가운데 아직 안 간 ${e.v}로 갑니다.${e.seen.length === NAMES.length ? " 이제 모든 곳을 들렀습니다." : ""}` });
}

// 2. 가까운 곳부터. 큐에 넣을 때 표시하고 거리를 적는다
function bfs(start) {
  const dist = { [start]: 0 }, line = [start], log = [];
  while (line.length) {
    const v = line.shift(), added = near(v).filter((u) => !(u in dist));
    added.forEach((u) => { dist[u] = dist[v] + 1; line.push(u); });
    log.push({ v, added, line: [...line], dist: { ...dist } });
  }
  return log;
}
function wideFrames(start) {
  const log = bfs(start), order = log.map((e) => e.v);
  const view = (e, k) => map({ ...paint(order.slice(0, k), "done"), ...paint(e.line, "good"), ...(e.v ? { [e.v]: "on" } : {}) }, Object.fromEntries(Object.entries(e.dist).map(([v, d]) => [v, `${v} ${d}`])))
    + row("큐 (왼쪽부터 꺼냄)", e.line.map((v) => cell(v, "good", `거리 ${e.dist[v]}`))) + score(`꺼낸 순서 <b>${order.slice(0, k + (e.v ? 1 : 0)).join(" ") || "없음"}</b>`);
  return [{ html: view({ line: [start], dist: { [start]: 0 } }, 0), text: `${start}를 큐에 넣고 출발합니다. 이름 옆의 숫자는 ${start}에서 몇 칸 떨어져 있는지입니다.` },
    ...log.map((e, k) => ({ label: `${e.v} 꺼내기`, html: view(e, k), text: (e.added.length ? `${e.v}를 꺼내고, 처음 보는 이웃 ${e.added.join(", ")}에 거리 ${josa(e.dist[e.added[0]], "을", "를")} 적어 큐의 끝에 세웁니다.` : `${e.v}를 꺼냈지만 처음 보는 이웃이 없습니다.`) + (e.line.length ? "" : " 큐가 비어 끝났습니다. 거리가 가까운 곳부터 차례로 꺼냈습니다.") }))];
}

// 3. 같은 코드에서 꺼내는 곳만 바꾼다. 꺼낼 때 이미 본 곳이면 넘긴다
const ENDS = { queue: "앞에서", stack: "뒤에서", flip: "뒤에서" };
function takeOut(how, start = "A") {
  const line = [start], seen = [], log = [];
  while (line.length) {
    const v = how === "queue" ? line.shift() : line.pop(), again = seen.includes(v);
    const added = again ? [] : near(v).filter((u) => u !== v && !seen.includes(u));
    if (how === "flip") added.reverse();
    if (!again) seen.push(v);
    line.push(...added);
    log.push({ v, again, added, line: [...line], seen: [...seen] });
  }
  return log;
}
function lineFrames(how) {
  const log = takeOut(how), deep = dfs("A").at(-1).seen.join(" ");
  const end = { queue: "먼저 넣은 것부터 나오니 너비 우선 탐색입니다.", stack: `나중에 넣은 것부터 나오니 깊이 우선 탐색입니다. 이웃을 B, C 순서로 넣어도 C가 먼저 나와서 재귀로 했을 때의 ${deep}와는 순서가 다릅니다.`, flip: "이웃을 거꾸로 넣었더니 재귀로 했을 때와 순서까지 같아졌습니다." }[how];
  const view = (e) => map({ ...paint(e.line, "good"), ...paint(e.seen, "done"), ...(e.v ? { [e.v]: e.again ? "bad" : "on" } : {}) }) + row(`기다리는 줄 (${ENDS[how]} 꺼냄)`, e.line.map((v) => cell(v, e.seen.includes(v) ? "done" : "good"))) + score(`들른 순서 <b>${e.seen.join(" ") || "없음"}</b>`);
  return [{ html: view({ line: ["A"], seen: [] }), text: `기다리는 줄에 A를 넣고 시작합니다. 늘 줄의 ${how === "queue" ? "앞" : "뒤"}에서 꺼냅니다.${how === "flip" ? " 이번에는 이웃을 이름의 거꾸로 순서로 넣습니다." : ""}` },
    ...log.map((e, i) => ({ label: `${ENDS[how]} 꺼내기`, html: view(e), text: (e.again ? `${e.v}는 이미 들른 곳이라 넘깁니다. 들르기 전에 두 번 넣었기 때문입니다.` : e.added.length ? `${e.v}에 들르고, 아직 안 들른 이웃 ${e.added.join(", ")}를 줄의 끝에 넣습니다.` : `${e.v}에 들렀습니다. 새로 넣을 이웃은 없습니다.`) + (i === log.length - 1 ? ` ${end}` : "") }))];
}

// 4. 방문 표시를 언제 하나. n×n 칸에서 각 칸을 큐에 몇 번 넣었는지 센다
const STEPS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function flood(n, when) {
  const seen = Array(n * n).fill(false), put = Array(n * n).fill(0), layers = [];
  let line = [0], total = 1;
  put[0] = 1;
  if (when === "push") seen[0] = true;
  while (line.length) {
    layers.push({ put: [...put], total });
    const next = [];
    for (const at of line) {
      seen[at] = true;
      const r = Math.floor(at / n), c = at % n;
      for (const [dr, dc] of STEPS) {
        const y = r + dr, x = c + dc, to = y * n + x;
        if (y < 0 || x < 0 || y >= n || x >= n || seen[to]) continue;
        if (when === "push") seen[to] = true;
        put[to]++; total++;
        next.push(to);
      }
    }
    line = next;
  }
  return { layers, total };
}
const board = (n, draw) => `<div style="display:grid;gap:5px">${Array.from({ length: n.r }, (_, r) => `<div class="cells" style="flex-wrap:nowrap">${Array.from({ length: n.c }, (_, c) => draw(r, c)).join("")}</div>`).join("")}</div>`;
function markFrames(when) {
  if (when === "size") return growFrames();
  const n = 4, { layers, total } = flood(n, when);
  const view = (k) => board({ r: n, c: n }, (r, c) => { const p = layers[k].put[r * n + c]; return cell(p || "·", !p ? "" : p > 1 ? "bad" : r + c === k ? "on" : "done"); }) + score(`큐에 넣은 횟수 <b>${layers[k].total}번</b>`);
  return layers.map((e, k) => {
    const top = Math.max(...e.put), last = k === layers.length - 1;
    return { label: "한 칸 더 퍼지기", html: view(k), text: k === 0 ? `왼쪽 위에서 상하좌우로 퍼져 나갑니다. 칸의 숫자는 그 칸을 큐에 넣은 횟수입니다. ${when === "push" ? "큐에 넣을 때" : "큐에서 꺼낼 때"} 방문 표시를 합니다.`
      : last ? (when === "push" ? `칸이 ${n * n}개이고 큐에 넣은 것도 ${total}번입니다. 모든 칸을 딱 한 번씩 넣었습니다.` : `칸은 ${n * n}개뿐인데 ${total}번이나 넣었습니다. 마지막 칸은 ${e.put.at(-1)}번 넣었습니다.`)
      : when === "push" ? "이미 표시된 칸은 다시 넣지 않습니다. 새 칸만 한 번씩 들어갑니다."
      : top > 1 ? `꺼내기 전이라 표시가 없으니 여러 이웃이 같은 칸을 또 넣습니다. 한 칸을 많게는 ${top}번 넣었습니다.` : "아직은 겹치는 칸이 없습니다." };
  });
}
const SIDES = [4, 6, 8, 10];
function growFrames() {
  const sums = SIDES.map((n) => [flood(n, "push").total, flood(n, "pop").total]);
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>칸</th><th>넣을 때 표시</th><th>꺼낼 때 표시</th></tr>${SIDES.map((n, i) => `<tr><th>${n}×${n}</th><td>${i < k ? num(sums[i][0]) : "-"}</td><td class="${i < k ? "on" : ""}">${i < k ? num(sums[i][1]) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: "칸을 늘려 가며 큐에 넣은 횟수를 셉니다." },
    ...SIDES.map((n, i) => ({ label: `${n}×${n} 세기`, html: table(i + 1), text: i === 0 ? `${n * n}칸에서는 ${sums[i][0]}번과 ${sums[i][1]}번입니다.` : `칸은 ${SIDES[i - 1] ** 2}개에서 ${n * n}개로 늘었는데, 꺼낼 때 표시하면 넣는 횟수가 ${Math.round(sums[i][1] / sums[i - 1][1])}배쯤으로 뜁니다.` }))];
}

// 5. 미로. # 은 벽, 왼쪽 위에서 오른쪽 아래로 간다
const MAZE = [".....", ".###.", ".....", ".#.##", "....."];
const ROWS = MAZE.length, COLS = MAZE[0].length, GOAL = ROWS * COLS - 1;
const doors = (at) => STEPS.map(([dr, dc]) => [Math.floor(at / COLS) + dr, (at % COLS) + dc]).filter(([y, x]) => MAZE[y]?.[x] === ".").map(([y, x]) => y * COLS + x);
function mazeWide() {
  const dist = { 0: 0 }, from = {}, layers = [[0]];
  while (!(GOAL in dist)) {
    const next = [];
    for (const v of layers.at(-1)) for (const u of doors(v)) if (!(u in dist)) { dist[u] = dist[v] + 1; from[u] = v; next.push(u); }
    layers.push(next);
  }
  const path = [GOAL];
  while (path[0] !== 0) path.unshift(from[path[0]]);
  return { dist, layers, path };
}
// 되돌아 나올 때 표시를 지우면(keep 이 거짓) 모든 길이 나온다
function mazeDeep(keep) {
  const seen = new Set(), found = [];
  let steps = 0;
  const go = (v, path) => {
    steps++;
    seen.add(v);
    if (v === GOAL) found.push([...path, v]);
    else for (const u of doors(v)) if (!seen.has(u) && !(keep && found.length)) go(u, [...path, v]);
    if (!keep) seen.delete(v);
  };
  go(0, []);
  return { found, steps };
}
const maze = (draw) => board({ r: ROWS, c: COLS }, (r, c) => { const at = r * COLS + c, [v, cls] = draw(at); return MAZE[r][c] === "#" ? cell("벽", "done") : cell(v ?? (at === 0 ? "출발" : at === GOAL ? "도착" : "·"), cls); });
const walked = (path, cls = "good") => maze((at) => (path.includes(at) ? [path.indexOf(at), cls] : [undefined, ""]));
function mazeFrames(how) {
  const best = mazeWide().path.length - 1;
  if (how === "wide") {
    const { dist, layers, path } = mazeWide(), view = (k) => maze((at) => (dist[at] <= k ? [dist[at], dist[at] === k ? "on" : "done"] : [undefined, ""]));
    return [{ html: view(0), text: "출발한 칸에 0을 적고 한 칸씩 넓혀 갑니다." },
      ...layers.slice(1).map((l, i) => ({ label: `거리 ${i + 1} 채우기`, html: view(i + 1), text: l.includes(GOAL) ? `도착한 칸에 처음 닿았습니다. 가까운 칸부터 채웠으니 더 짧은 길은 없습니다.` : `${i ? `${i}칸 떨어진 곳` : "출발한 칸"}의 옆 칸 가운데 빈 곳에 ${josa(i + 1, "을", "를")} 적습니다.` })),
      { label: "길 되짚기", html: walked(path) + score(`길의 길이 <b>${best}칸</b>`), text: `어느 칸에서 왔는지 거꾸로 따라가면 가장 짧은 길이 나옵니다. ${best}칸입니다.` }];
  }
  const { found, steps } = mazeDeep(how === "deep");
  if (how === "deep") {
    const path = found[0], len = path.length - 1, cuts = [];
    for (let k = 4; k < len; k += 4) cuts.push(k);
    return [{ html: walked([0]), text: "한 길로 끝까지 갑니다. 갈림길에서는 오른쪽, 아래, 왼쪽, 위 순서로 고릅니다." },
      ...[...cuts, len].map((k) => ({ label: k === len ? "도착까지 가기" : "네 칸 더 가기", html: walked(path.slice(0, k + 1), k === len ? "bad" : "on") + score(`온 길 <b>${k}칸</b>`), text: k === len ? `도착했지만 ${len}칸이나 걸렸습니다. 가장 짧은 길은 ${best}칸입니다. 먼저 찾은 길이 가장 짧다는 보장이 없습니다.` : `${k}칸째입니다. 더 가까운 길이 있는지는 살펴보지 않습니다.` }))];
  }
  return [{ html: walked([0]), text: "도착할 때마다 되돌아 나오면서 방문 표시를 지웁니다. 그래야 다른 길에서 같은 칸을 다시 지날 수 있습니다." },
    ...found.map((p, i) => ({ label: `${i + 1}번째 길 찾기`, html: walked(p, p.length - 1 === best ? "good" : "on") + score(`길의 길이 <b>${p.length - 1}칸</b>`), text: `${i + 1}번째로 찾은 길은 ${p.length - 1}칸입니다.${i === found.length - 1 ? ` 길은 모두 ${found.length}개이고 가장 짧은 것은 ${best}칸입니다. 이걸 알려고 칸에 ${steps}번 들어갔습니다.` : ""}` }))];
}

// 6. 직접 세기. 실제로 돌며 이웃인지 확인한 칸을 센다
function pairs(n, full) {
  const out = [];
  if (full) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]); } else for (let i = 0; i < n; i++) out.push([i, (i + 1) % n], [i, (i + 2) % n]);
  return out;
}
function countLooks(n, full) {
  const edges = pairs(n, full), list = Array.from({ length: n }, () => []), grid = Array.from({ length: n }, () => new Uint8Array(n));
  edges.forEach(([a, b]) => { list[a].push(b); list[b].push(a); grid[a][b] = grid[b][a] = 1; });
  const run = (each) => {
    const seen = new Uint8Array(n), line = [0];
    let looks = 0;
    seen[0] = 1;
    for (let i = 0; i < line.length; i++) each(line[i], (u, ok) => { looks++; if (ok && !seen[u]) { seen[u] = 1; line.push(u); } });
    return looks;
  };
  return { edges: edges.length, grid: run((v, look) => grid[v].forEach((x, u) => look(u, x))), list: run((v, look) => list[v].forEach((u) => look(u, true))) };
}
const COUNTS = [100, 300, 1000];
function costFrames(full) {
  const all = COUNTS.map((n) => countLooks(n, full));
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>정점</th><th>간선</th><th>인접 행렬</th><th>인접 리스트</th></tr>${COUNTS.map((n, i) => `<tr><th>${num(n)}</th><td>${num(all[i].edges)}</td><td>${i < k ? num(all[i].grid) : "-"}</td><td class="${i < k ? "on" : ""}">${i < k ? num(all[i].list) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: full ? "모든 정점이 서로 이어진 그래프입니다. 이웃인지 확인한 횟수를 셉니다." : "정점마다 이웃이 네 개뿐인 그래프입니다. 이웃인지 확인한 횟수를 셉니다." },
    ...COUNTS.map((n, i) => ({ label: `정점 ${num(n)}개 세기`, html: table(i + 1), text: full ? `두 방법이 거의 같습니다. 이웃이 아닌 곳이 자기 자신뿐이라 행렬에도 헛걸음이 거의 없습니다.` : `행렬은 이웃이 아닌 곳까지 모두 확인합니다. 리스트보다 ${num(all[i].grid / all[i].list)}배 많이 봤습니다.` }))];
}

const DFS_BFS = [
{ name: "끝까지 가 보기",
  head: "DFS는 갈 수 있는 데까지 가고, 막히면 돌아온다",
  sub: "미로에서 한 길로 쭉 가다가 막히면 마지막 갈림길로 돌아오는 것과 같습니다. 깊이 우선 탐색(DFS)이라고 합니다.",
  show: () => choose([["A에서 출발", "A"], ["F에서 출발", "F"]], (k) => play(deepFrames(k))),
  items: [
    ["그래프, 정점, 간선", `<p>점과 그 사이를 잇는 선으로 관계를 나타낸 것이 그래프입니다. 점을 정점, 선을 간선이라고 합니다. 지하철 노선도나 친구 관계가 그래프입니다.</p>`],
    ["재귀로 짜면", `<pre>void dfs(int v) {
    visited[v] = true;
    for (int u : graph[v])
        if (!visited[u]) dfs(u);
}</pre><p>돌아갈 길을 따로 적지 않아도 됩니다. 함수 호출이 쌓이는 콜 스택이 온 길을 기억합니다.</p>`],
    ["방문 표시가 꼭 필요하다", `<p>A, B, E, C는 고리로 이어져 있습니다. 표시가 없으면 이 고리를 끝없이 돕니다. 고리가 없는 트리에서는 온 곳으로만 되돌아가지 않으면 됩니다.</p>`],
    ["너무 깊어지면", `<p>정점이 한 줄로 길게 이어져 있으면 재귀가 그만큼 깊어져 스택이 넘칠 수 있습니다. 그럴 때는 스택을 직접 만들어 반복문으로 씁니다.</p>`],
  ],
  sum: "DFS는 한 갈래를 끝까지 본 다음 가장 최근의 갈림길로 돌아간다" },

{ name: "가까운 곳부터",
  head: "BFS는 한 칸 거리를 모두 본 다음 두 칸 거리로 간다",
  sub: "물에 돌을 던지면 물결이 가까운 곳부터 퍼지는 것과 같습니다. 너비 우선 탐색(BFS)이라고 합니다.",
  show: () => choose([["A에서 출발", "A"], ["F에서 출발", "F"]], (k) => play(wideFrames(k))),
  items: [
    ["큐로 짜면", `<pre>Queue&lt;Integer&gt; q = new ArrayDeque&lt;&gt;();
q.add(start);
visited[start] = true;
while (!q.isEmpty()) {
    int v = q.poll();
    for (int u : graph[v])
        if (!visited[u]) {
            visited[u] = true;
            q.add(u);
        }
}</pre>`],
    ["왜 가까운 순서가 되나", `<p>큐는 먼저 넣은 것을 먼저 꺼냅니다. 거리가 1인 곳이 모두 들어간 뒤에야 거리가 2인 곳이 들어가니, 꺼낼 때도 그 순서가 지켜집니다.</p>`],
    ["메모리는 언제 더 드나", `<p>BFS는 다음에 볼 곳을 큐에 모두 담습니다. 한 번에 넓게 퍼지는 그래프에서는 큐가 커집니다. DFS는 지금까지 온 길만 기억하면 되지만, 길이 깊으면 그만큼 쌓입니다.</p>`],
  ],
  sum: "BFS는 큐를 써서 출발한 곳에서 가까운 순서로 본다" },

{ name: "꺼내는 곳만 바꾸면",
  head: "기다리는 줄의 어느 쪽에서 꺼내느냐가 둘을 가른다",
  sub: "볼 곳을 줄에 넣어 두고 하나씩 꺼내는 코드는 똑같습니다. 앞에서 꺼내면 BFS, 뒤에서 꺼내면 DFS가 됩니다.",
  show: () => choose([["앞에서 (큐)", "queue"], ["뒤에서 (스택)", "stack"], ["뒤에서, 거꾸로 넣기", "flip"]], (k) => play(lineFrames(k))),
  items: [
    ["둘을 나란히 보면", `<div class="scroll"><table class="mx"><tr><th></th><th>DFS</th><th>BFS</th></tr><tr><th>꺼내는 순서</th><td>최근 것부터</td><td>먼저 넣은 것부터</td></tr><tr><th>쓰는 것</th><td>재귀나 스택</td><td>큐</td></tr><tr><th>잘 맞는 문제</th><td>모든 경우 해 보기, 고리 찾기</td><td>가장 적은 칸으로 가기</td></tr></table></div>`],
    ["여기서는 꺼낼 때 표시했다", `<p>스택으로 재귀와 같은 순서를 만들려면 꺼낼 때 방문 표시를 해야 합니다. 그래서 같은 곳이 두 번 들어갈 수 있고, 꺼낼 때 이미 들른 곳인지 다시 확인합니다.</p>`],
    ["순서는 하나로 정해져 있지 않다", `<p>이웃을 어떤 순서로 보느냐에 따라 들르는 순서가 달라집니다. 문제에서 "번호가 작은 것부터"라고 하면 이웃을 미리 정렬해 둡니다.</p>`],
  ],
  sum: "큐에서 꺼내면 BFS, 스택에서 꺼내면 DFS다" },

{ name: "방문 표시가 늦으면",
  head: "BFS에서는 꺼낼 때가 아니라 넣을 때 표시한다",
  sub: "표시하는 줄을 몇 줄 아래로 옮겼을 뿐인데 같은 칸이 큐에 여러 번 들어갑니다. 답은 맞게 나와서 알아채기 어렵습니다.",
  show: () => choose([["넣을 때 표시", "push"], ["꺼낼 때 표시", "pop"], ["칸을 늘리면", "size"]], (k) => play(markFrames(k))),
  items: [
    ["왜 이렇게 불어나나", `<p>어떤 칸에 두 이웃이 닿아 있으면 둘 다 그 칸을 넣습니다. 두 번 들어간 칸은 다음 칸을 또 두 번씩 넣습니다. 그래서 칸마다 가장 짧은 길의 개수만큼 들어갑니다.</p>`],
    ["꺼낼 때 표시해야 한다면", `<p>꺼내자마자 이미 표시된 곳인지 확인하고 넘기면 됩니다. 그러면 같은 곳이 간선 수만큼 들어갈 수는 있어도 끝없이 불어나지는 않습니다.</p>`],
    ["증상", `<p>코딩 테스트에서 BFS가 메모리 초과나 시간 초과로 틀린다면 방문 표시를 어디서 하는지부터 확인합니다.</p>`],
  ],
  sum: "큐에 넣는 순간 방문 표시를 해야 한 번씩만 들어간다" },

{ name: "가장 짧은 길",
  head: "한 칸의 값이 모두 같다면 BFS가 처음 닿은 길이 가장 짧다",
  sub: "같은 미로를 세 가지 방법으로 갑니다. 왼쪽 위에서 출발해 오른쪽 아래로 가 보세요.",
  show: () => choose([["BFS", "wide"], ["DFS, 먼저 찾은 길", "deep"], ["DFS, 모든 길", "all"]], (k) => play(mazeFrames(k))),
  items: [
    ["조건이 하나 있다", `<p>BFS는 지나온 간선의 개수가 가장 적은 길을 찾습니다. 길마다 걸리는 시간이나 요금이 다르면 개수가 적은 길이 가장 싼 길이 아닐 수 있습니다. 이때는 다익스트라 알고리즘을 씁니다.</p>`],
    ["정점을 모두 보는 것과 길을 모두 보는 것", `<p>방문 표시를 그대로 두면 모든 정점을 한 번씩 봅니다. 모든 길을 보려면 되돌아 나올 때 표시를 지워야 합니다. 이렇게 해 보고 되돌리는 방법을 백트래킹이라고 합니다. 길의 개수는 금세 불어나니 작은 문제에만 씁니다.</p>`],
    ["이런 문제는", `<ul><li>가장 적은 횟수, 가장 짧은 거리: BFS</li><li>모든 경우 해 보기, 조건에 맞는 조합 찾기: DFS와 백트래킹</li><li>이어져 있는지, 덩어리가 몇 개인지: 둘 다 됩니다</li></ul>`],
  ],
  sum: "간선의 값이 모두 같을 때 가장 짧은 길은 BFS로 찾는다" },

{ name: "직접 세기",
  head: "그래프를 어떻게 적어 두느냐가 시간을 정한다",
  sub: "DFS와 BFS 모두 정점과 간선을 한 번씩 봅니다. 차이는 이웃을 찾는 방법에서 납니다. 실제로 돌려 센 횟수입니다.",
  show: () => choose([["간선이 적을 때", false], ["모두 이어졌을 때", true]], (k) => play(costFrames(k))),
  items: [
    ["인접 행렬", `<p>정점 V개로 V×V 표를 만들고 이어진 칸에 1을 적습니다. 이웃을 찾으려면 한 줄을 모두 봐야 해서 O(V²)입니다. 두 정점이 이어졌는지는 한 번에 알 수 있습니다.</p>`],
    ["인접 리스트", `<p>정점마다 이웃만 적어 둡니다. 정점 V개와 간선 E개를 한 번씩 보니 O(V + E)입니다. 양쪽으로 갈 수 있는 간선은 양쪽 목록에 적혀 두 번 보이지만 O(V + E)인 것은 같습니다.</p>`],
    ["무엇을 고를까", `<p>대개는 간선이 적으니 인접 리스트를 씁니다. 정점이 적고 간선이 빽빽하거나 두 정점이 이어졌는지 자주 묻는다면 인접 행렬이 편합니다.</p>`],
  ],
  sum: "시간은 인접 행렬이면 O(V²), 인접 리스트면 O(V + E)다" },
];
