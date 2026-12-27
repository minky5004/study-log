const num = (x) => x.toLocaleString("ko-KR");
const far = (d) => (d === undefined || d === Infinity ? "∞" : d);
// 7로 · 10으로. 받침이 ㄹ인 1 · 7 · 8은 "로"를 쓴다
const into = (d) => d + ("036".includes(String(d).at(-1)) ? "으로" : "로");

// 간선은 [한쪽, 다른 쪽, 비용]. oneWay 면 적힌 방향으로만 갈 수 있다
const ROADS = [["A", "B", 7], ["A", "C", 2], ["B", "C", 3], ["B", "D", 1], ["C", "E", 8], ["D", "E", 3], ["D", "F", 6], ["E", "F", 1]];
const SPOTS = { A: [0, 1], B: [0.33, 0], C: [0.33, 2], D: [0.67, 0], E: [0.67, 2], F: [1, 1] };
const namesOf = (spots) => Object.keys(spots);
const near = (v, roads, oneWay) => roads.flatMap(([a, b, w]) => (a === v ? [[b, w]] : b === v && !oneWay ? [[a, w]] : [])).sort((p, q) => (p[0] < q[0] ? -1 : 1));
// 길 하나를 색칠한 지도
const map = (color = {}, path = [], cls = "good", roads = ROADS, spots = SPOTS) => {
  const used = (a, b) => path.some((v, i) => i && ((path[i - 1] === a && v === b) || (path[i - 1] === b && v === a)));
  return drawTree(namesOf(spots).map((id) => ({ id, t: id, x: spots[id][0], d: spots[id][1], cls: color[id] || "" })), roads.map(([a, b, w]) => [a, b, used(a, b) ? cls : "", w]), "그래프");
};
const price = (path, roads = ROADS) => path.slice(1).reduce((s, v, i) => s + near(path[i], roads).find(([u]) => u === v)[1], 0);

// 가장 가까운 정점을 하나씩 확정한다
function dijkstra(start, roads = ROADS, spots = SPOTS, oneWay = false) {
  const dist = Object.fromEntries(namesOf(spots).map((v) => [v, Infinity])), prev = {}, done = [], log = [];
  dist[start] = 0;
  for (;;) {
    const v = namesOf(spots).filter((u) => !done.includes(u) && dist[u] < Infinity).sort((a, b) => dist[a] - dist[b])[0];
    if (v === undefined) return { dist, prev, done, log };
    done.push(v);
    const better = [];
    for (const [u, w] of near(v, roads, oneWay)) if (!done.includes(u) && dist[v] + w < dist[u]) { better.push({ u, old: dist[u], now: dist[v] + w }); dist[u] = dist[v] + w; prev[u] = v; }
    log.push({ v, better, dist: { ...dist }, done: [...done] });
  }
}
const route = (prev, to) => (prev[to] === undefined ? [to] : [...route(prev, prev[to]), to]);
const distRow = (label, dist, color = {}) => group(label, cells(Object.keys(dist).map((v) => cell(far(dist[v]), color[v] || (dist[v] === Infinity ? "empty" : ""), v))));
const changes = (list) => list.map((e) => `${e.u} ${far(e.old)} → ${e.now}`).join(", ");

// 1. 간선이 적은 길과 싼 길
function fewest(from, to) {
  const prev = {}, line = [from], seen = [from];
  for (const v of line) for (const [u] of near(v, ROADS)) if (!seen.includes(u)) { seen.push(u); prev[u] = v; line.push(u); }
  return route(prev, to);
}
function everyPath(from, to, path = [from]) {
  const v = path.at(-1);
  return v === to ? [path] : near(v, ROADS).filter(([u]) => !path.includes(u)).flatMap(([u]) => everyPath(from, to, [...path, u]));
}
function roadFrames(key) {
  const cheap = route(dijkstra("A").prev, "F"), few = fewest("A", "F");
  if (key === "all") {
    const list = everyPath("A", "F").sort((p, q) => price(p) - price(q));
    return [{ html: map({ A: "on", F: "on" }), text: "A에서 F까지 같은 곳을 두 번 지나지 않는 길을 모두 늘어놓겠습니다." },
      { label: "비용 순으로 보기", html: `<div class="scroll"><table class="mx"><tr><th>길</th><th>간선</th><th>비용</th></tr>${list.map((p, i) => `<tr><td class="${i ? "" : "on"}" style="white-space:nowrap">${p.join(" ")}</td><td class="${i ? "" : "on"}">${p.length - 1}</td><td class="${i ? "" : "on"}">${price(p)}</td></tr>`).join("")}</table></div>`, text: `정점이 여섯 개뿐인데 길이 ${list.length}개입니다. 정점이 늘면 길은 훨씬 빠르게 늘어나 모두 해 볼 수 없습니다.` }];
  }
  const path = key === "few" ? few : cheap, cls = key === "few" ? "bad" : "good";
  return [{ html: map({ A: "on" }) + score("비용 <b>0</b>"), text: `선 위의 숫자는 지나가는 데 드는 비용입니다. ${key === "few" ? "간선을 가장 적게 지나는 길로" : "비용이 가장 적은 길로"} A에서 F까지 갑니다.` },
    ...path.slice(1).map((v, i) => { const p = path.slice(0, i + 2), last = v === "F"; return { label: `${v}로 가기`, html: map({ ...paint(p, last ? cls : "done"), [v]: last ? cls : "on" }, p, last ? cls : "on") + score(`간선 ${i + 1}개 · 비용 <b>${price(p)}</b>`),
      text: last ? (key === "few" ? `간선은 ${few.length - 1}개뿐이지만 비용은 ${price(few)}입니다. 간선 ${cheap.length - 1}개를 지나 비용 ${into(price(cheap))} 가는 길이 따로 있습니다.` : `간선은 ${cheap.length - 1}개나 지났지만 비용은 ${into(price(cheap))} 가장 적습니다.`) : `${path[i]}에서 ${v}까지 ${josa(price([path[i], v]), "이", "가")} 듭니다.` }; })];
}

// 2. 가까운 곳부터 확정하기
function settleFrames(key) {
  const start = key === "D" ? "D" : "A", roads = key === "cut" ? ROADS.filter((r) => !r.includes("F")) : ROADS, { log } = dijkstra(start, roads);
  const first = Object.fromEntries(namesOf(SPOTS).map((v) => [v, v === start ? 0 : Infinity]));
  const frames = [{ html: map({}, [], "", roads) + distRow(`${start}에서 드는 비용`, first), text: `출발하는 ${start}는 0, 나머지는 아직 모르니 끝없이 크다는 뜻의 ∞로 둡니다.` },
    ...log.map((e) => { const color = { ...paint(e.better.map((b) => b.u), "on"), ...paint(e.done, "done"), [e.v]: "good" };
      return { label: `${e.v} 확정하기`, html: map(color, [], "", roads) + distRow(`${start}에서 드는 비용`, e.dist, color) + score(`확정한 순서 <b>${e.done.join(" ")}</b>`),
        text: `아직 확정하지 않은 곳 가운데 ${e.v}가 ${into(e.dist[e.v])} 가장 가깝습니다. ${e.better.length ? `${e.v}를 거쳐 가는 비용으로 줄입니다: ${changes(e.better)}.` : "여기를 거쳐 더 싸지는 곳은 없습니다."}` }; })];
  const left = namesOf(SPOTS).filter((v) => !log.at(-1).done.includes(v));
  if (left.length) frames.push({ label: "남은 곳 확인", html: map({ ...paint(log.at(-1).done, "done"), ...paint(left, "bad") }, [], "", roads) + distRow(`${start}에서 드는 비용`, log.at(-1).dist, paint(left, "bad")), text: `남은 ${left.join(", ")}는 여전히 ∞입니다. 갈 길이 없다는 뜻이니 여기서 멈춥니다.` });
  else frames.at(-1).text += " 모두 확정했습니다.";
  return frames;
}

// 3. 어디에서 왔는지 되짚기
function backFrames(to) {
  const { dist, prev } = dijkstra("A"), path = route(prev, to), back = [...path].reverse();
  const table = (on) => group("바로 앞에 들른 곳", cells(namesOf(SPOTS).map((v) => cell(prev[v] || "없음", v === on ? "on" : back.includes(v) && on && back.indexOf(v) < back.indexOf(on) ? "done" : "", v))));
  return [{ html: map({ [to]: "on" }) + table(), text: `비용을 줄일 때마다 어디를 거쳐 왔는지도 적어 두었습니다. ${to}부터 거꾸로 따라가겠습니다.` },
    ...back.slice(0, -1).map((v, i) => ({ label: `${v}의 앞 보기`, html: map({ ...paint(back.slice(0, i + 1), "done"), [prev[v]]: "on" }, back.slice(0, i + 2), "on") + table(v), text: `${v}에는 ${prev[v]}에서 왔습니다.` })),
    { label: "뒤집기", html: map(paint(path, "good"), path) + score(`길 <b>${path.join(" ")}</b> · 비용 <b>${dist[to]}</b>`), text: `출발한 A에 닿았습니다. 따라온 순서를 뒤집으면 ${path.join(", ")} 순서로 가는 길입니다.` }];
}

// 4. 음수 간선. 위에서 아래로만 갈 수 있다
const DOWN = { S: [0.5, 0], B: [0.1, 1], A: [0.75, 2], C: [0.75, 3] };
const WEIGHTS = { minus: [2, 5, -4, 1], shift: [6, 9, 0, 5], zero: [6, 5, 0, 1] };
const downRoads = (key) => [["S", "A"], ["S", "B"], ["B", "A"], ["A", "C"]].map((e, i) => [...e, WEIGHTS[key][i]]);
// 간선을 모두 훑어 줄이기를 정점 수만큼 되풀이한다(벨만-포드)
function bellman(start, roads, spots) {
  const dist = Object.fromEntries(namesOf(spots).map((v) => [v, v === start ? 0 : Infinity])), prev = {};
  for (const _ of namesOf(spots)) for (const [a, b, w] of roads) if (dist[a] + w < dist[b]) { dist[b] = dist[a] + w; prev[b] = a; }
  return { dist, prev };
}
function minusFrames(key) {
  const roads = downRoads(key), real = bellman("S", roads, DOWN), truth = bellman("S", downRoads("minus"), DOWN), r = dijkstra("S", roads, DOWN, true);
  const view = (color, path, cls) => map(color, path, cls, roads, DOWN), wrong = namesOf(DOWN).filter((v) => r.dist[v] !== real.dist[v]);
  const mine = route(r.prev, "A"), best = route(truth.prev, "A");
  const end = {
    minus: `다익스트라는 A까지 ${r.dist.A}라고 답했지만 B를 거치면 ${real.dist.A}입니다. A를 이미 확정해서 나중에 찾은 더 싼 길을 반영하지 못했습니다.`,
    shift: `음수를 없애려고 모든 간선에 4를 더했습니다. 원래 가장 싼 길은 ${best.join(", ")} 순서인데 이제는 ${mine.join(", ")}로 바로 가는 길이 뽑힙니다. 간선을 많이 지나는 길일수록 4가 더 많이 붙기 때문입니다.`,
    zero: "0인 간선이 있어도 답이 맞습니다. 지나갈수록 비용이 줄어드는 일만 없으면 됩니다.",
  }[key];
  return [{ html: view({ S: "on" }) + distRow("S에서 드는 비용", { S: 0, B: Infinity, A: Infinity, C: Infinity }), text: `간선은 위에서 아래로만 갈 수 있습니다. ${{ minus: "B에서 A로 가면 비용이 4만큼 줄어듭니다.", shift: "앞의 그래프에서 모든 간선에 4를 더했습니다.", zero: "B에서 A로 갈 때는 비용이 들지 않습니다." }[key]}` },
    ...r.log.map((e) => { const color = { ...paint(e.better.map((b) => b.u), "on"), ...paint(e.done, "done"), [e.v]: "good" }; return { label: `${e.v} 확정하기`, html: view(color) + distRow("S에서 드는 비용", e.dist, color), text: `${e.v}를 ${into(e.dist[e.v])} 확정합니다. ${e.better.length ? `줄어든 곳: ${changes(e.better)}.` : "줄어든 곳은 없습니다."}` }; }),
    { label: "답 견주기", html: view(paint(wrong, "bad"), key === "shift" ? mine : best, key === "zero" ? "" : key === "shift" ? "bad" : "good") + groups([distRow("다익스트라의 답", r.dist, paint(wrong, "bad")), distRow("실제로 가장 적은 비용", real.dist, paint(wrong, "good"))]), text: end }];
}

// 5. 우선순위 큐. 더 싼 길을 찾으면 새로 넣고, 낡은 것은 꺼낼 때 버린다
function byQueue(start) {
  const dist = { [start]: 0 }, log = [];
  let line = [[0, start]];
  while (line.length) {
    line.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    const [d, v] = line.shift(), old = d > dist[v], added = [];
    if (!old) for (const [u, w] of near(v, ROADS)) if (d + w < (dist[u] ?? Infinity)) { dist[u] = d + w; added.push([d + w, u]); }
    line = [...line, ...added].sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    log.push({ d, v, old, added, line, dist: { ...dist } });
  }
  return log;
}
function queueFrames(start) {
  const log = byQueue(start), all = (dist) => Object.fromEntries(namesOf(SPOTS).map((v) => [v, dist[v] ?? Infinity]));
  const view = (e, k) => { const done = log.slice(0, k).filter((x) => !x.old).map((x) => x.v); return map({ ...paint(done, "done"), ...(e.v ? { [e.v]: e.old ? "bad" : "on" } : {}) }) + group("우선순위 큐 (작은 것부터 꺼냄)", cells(e.line.length ? e.line.map(([d, v]) => cell(d, d > e.dist[v] ? "done" : "good", v)) : [cell("비었음", "empty")])) + distRow(`${start}에서 드는 비용`, all(e.dist)); };
  return [{ html: view({ line: [[0, start]], dist: { [start]: 0 } }, 0), text: `${start}까지의 비용 0을 넣고 시작합니다. 큐는 늘 비용이 가장 작은 것을 먼저 내어 줍니다.` },
    ...log.map((e, k) => ({ label: `${e.v} ${e.d} 꺼내기`, html: view(e, k), text: (e.old ? `${e.v}는 이미 ${into(e.dist[e.v])} 줄었습니다. 꺼낸 ${josa(e.d, "은", "는")} 낡은 값이니 버립니다.` : e.added.length ? `${e.v}를 ${into(e.d)} 확정하고, 줄어든 ${e.added.map(([d, u]) => `${u} ${d}`).join(", ")}${josa(e.added.at(-1)[0], "을", "를").slice(String(e.added.at(-1)[0]).length)} 새로 넣습니다.` : `${e.v}를 ${into(e.d)} 확정했습니다. 줄어든 곳은 없습니다.`) + (k === log.length - 1 ? ` 큐가 비어 끝났습니다. 정점은 ${namesOf(SPOTS).length}개인데 ${log.length}번 꺼냈습니다.` : "") }))];
}

// 6. 직접 세기. 비용을 견준 횟수와 간선을 본 횟수를 함께 센다
function network(n, kind) {
  const list = Array.from({ length: n }, () => []);
  let s = 7;
  const link = (a, b, w) => { list[a].push([b, w]); list[b].push([a, w]); }, random = () => { s = (s * 48271) % 2147483647; return (s % 1000) + 1; };
  if (kind === "few") for (let i = 0; i < n; i++) { link(i, (i + 1) % n, random()); link(i, (i + 2) % n, random()); }
  else for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) link(i, j, kind === "many" ? random() : 2 * (j - i) - 1);
  return list;
}
function byScan(list) {
  const n = list.length, dist = Array(n).fill(Infinity), done = Array(n).fill(false);
  let work = 0;
  dist[0] = 0;
  for (let k = 0; k < n; k++) {
    let v = -1;
    for (let u = 0; u < n; u++) { work++; if (!done[u] && (v < 0 || dist[u] < dist[v])) v = u; }
    done[v] = true;
    for (const [u, w] of list[v]) { work++; if (dist[v] + w < dist[u]) dist[u] = dist[v] + w; }
  }
  return { dist, work };
}
function byHeap(list) {
  const dist = Array(list.length).fill(Infinity), heap = [[0, 0]];
  let work = 0;
  const less = (a, b) => { work++; return heap[a][0] < heap[b][0]; }, swap = (a, b) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  dist[0] = 0;
  while (heap.length) {
    const [d, v] = heap[0], tail = heap.pop();
    if (heap.length) {
      heap[0] = tail;
      for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(c + 1, c)) c++; if (!less(c, i)) break; swap(c, i); i = c; }
    }
    if (d > dist[v]) continue;
    for (const [u, w] of list[v]) {
      work++;
      if (d + w >= dist[u]) continue;
      dist[u] = d + w;
      heap.push([d + w, u]);
      for (let i = heap.length - 1; i && less(i, (i - 1) >> 1); i = (i - 1) >> 1) swap(i, (i - 1) >> 1);
    }
  }
  return { dist, work };
}
const COUNTS = [100, 300, 1000];
function costFrames(kind) {
  const all = COUNTS.map((n) => { const list = network(n, kind); return { edges: list.reduce((s, l) => s + l.length, 0) / 2, scan: byScan(list).work, heap: byHeap(list).work }; });
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>정점</th><th>간선</th><th>훑어서 찾기</th><th>우선순위 큐</th></tr>${COUNTS.map((n, i) => { const { edges, scan, heap } = all[i], show = i < k; return `<tr><th>${num(n)}</th><td>${num(edges)}</td><td class="${show && scan < heap ? "on" : ""}">${show ? num(scan) : "-"}</td><td class="${show && heap < scan ? "on" : ""}">${show ? num(heap) : "-"}</td></tr>`; }).join("")}</table></div>`;
  return [{ html: table(0), text: { few: "정점마다 이웃이 네 개뿐인 그래프입니다.", many: "모든 정점이 서로 이어졌고 비용은 뒤섞여 있습니다.", worst: "모든 정점이 서로 이어졌고, 간선을 볼 때마다 더 싼 길이 나오도록 일부러 비용을 정했습니다." }[kind] + " 비용을 견준 횟수와 간선을 본 횟수를 더해 셉니다." },
    ...all.map((e, i) => { const big = Math.max(e.scan, e.heap) / Math.min(e.scan, e.heap); return { label: `정점 ${num(COUNTS[i])}개 세기`, html: table(i + 1), text: `${e.heap < e.scan ? "훑어서 찾는" : "우선순위 큐"} 쪽이 ${big.toFixed(1)}배 많이 일했습니다.${i < all.length - 1 ? "" : { few: " 간선이 적을수록 우선순위 큐가 크게 앞섭니다.", many: " 어차피 간선을 모두 봐야 해서 차이가 줄었습니다.", worst: " 간선마다 큐에 새로 넣느라 큐를 정리하는 일이 더 커졌습니다." }[kind]}` }; })];
}

const DIJKSTRA = [
{ name: "적은 길과 싼 길",
  head: "간선이 적은 길이 늘 가장 싼 길은 아니다",
  sub: "환승이 적은 길이 늘 가장 빠른 길은 아닌 것과 같습니다. 간선마다 비용이 다르면 BFS로는 가장 싼 길을 찾을 수 없습니다.",
  show: () => choose([["간선이 가장 적은 길", "few"], ["비용이 가장 적은 길", "cheap"], ["모든 길", "all"]], (k) => play(roadFrames(k))),
  items: [
    ["가중치", `<p>간선에 적힌 비용을 가중치라고 합니다. 거리, 시간, 요금처럼 더해서 견줄 수 있는 값입니다. 가중치가 모두 같으면 간선이 적은 길이 곧 싼 길이라 BFS로 충분합니다.</p>`],
    ["다익스트라 알고리즘", `<p>한 정점에서 출발해 다른 모든 정점까지 가장 적은 비용을 구하는 방법입니다. 지도의 길 찾기에 쓰이고, 라우터들이 데이터를 보낼 길을 정하는 OSPF라는 규칙에도 쓰입니다.</p>`],
  ],
  sum: "간선마다 비용이 다르면 지나온 간선의 수가 아니라 비용의 합을 견줘야 한다" },

{ name: "가까운 곳부터 확정",
  head: "지금 가장 가까운 곳의 비용은 더 줄어들 수 없다",
  sub: "가장 가까운 곳을 하나 확정하고, 그곳을 거쳐 가면 더 싸지는 이웃의 비용을 줄입니다. 이 두 가지를 되풀이합니다.",
  show: () => choose([["A에서 출발", "A"], ["D에서 출발", "D"], ["F가 끊어지면", "cut"]], (k) => play(settleFrames(k))),
  items: [
    ["왜 확정해도 되나", `<p>아직 확정하지 않은 곳은 모두 지금 고른 곳보다 멀거나 같습니다. 그곳들을 거쳐 돌아오면 비용이 더해지기만 하니 더 싸질 수 없습니다. 비용이 음수가 아니라는 조건에서만 맞는 말입니다.</p>`],
    ["그리디와 동적 계획법", `<p>매번 가장 가까운 곳을 고른다는 점에서는 그리디 알고리즘입니다. 이미 구한 비용에 간선 하나를 더해 다음 비용을 구한다는 점은 동적 계획법과 닮았습니다.</p>`],
    ["∞를 코드로 쓸 때", `<p><code>Integer.MAX_VALUE</code>에 비용을 더하면 넘쳐서 음수가 됩니다. 그러면 갈 수 없는 곳이 가장 가까운 곳으로 보입니다. ∞인 정점은 고르지 않거나, 더해도 넘치지 않을 만큼만 큰 수를 씁니다.</p>`],
    ["갈 수 없는 곳", `<p>고를 정점이 없으면 반복을 멈춰야 합니다. 정점 수만큼 무조건 되풀이하면 고른 정점의 번호가 -1인 채로 배열을 읽어 오류가 납니다.</p>`],
  ],
  sum: "가장 가까운 곳을 확정하고 이웃의 비용을 줄이기를 되풀이한다" },

{ name: "길 되짚기",
  head: "비용만 남기면 어떤 길이었는지 알 수 없다",
  sub: "비용을 줄일 때마다 바로 앞에 들른 곳을 적어 둡니다. 도착한 곳에서 거꾸로 따라가면 길이 나옵니다.",
  show: () => choose([["F까지", "F"], ["E까지", "E"], ["C까지", "C"]], (k) => play(backFrames(k))),
  items: [
    ["코드 한 줄이면 된다", `<pre>if (dist[v] + w &lt; dist[u]) {
    dist[u] = dist[v] + w;
    prev[u] = v;
}</pre><p>길을 통째로 적어 두지 않아도 됩니다. 정점마다 바로 앞의 정점 하나만 기억합니다.</p>`],
    ["같은 비용인 길이 여럿이면", `<p>먼저 찾은 길 하나만 남습니다. 모두 알고 싶으면 비용이 같을 때도 앞의 정점을 목록에 더합니다.</p>`],
  ],
  sum: "바로 앞의 정점만 적어 두면 가장 싼 길을 거꾸로 되짚을 수 있다" },

{ name: "음수 간선이 있으면",
  head: "확정한 뒤에 더 싼 길이 나오면 답이 틀린다",
  sub: "지나가면 비용이 오히려 줄어드는 간선이 있다고 해 보겠습니다. 이미 확정한 곳이 나중에 더 싸질 수 있습니다.",
  show: () => choose([["음수 간선", "minus"], ["모두에 4 더하기", "shift"], ["비용이 0인 간선", "zero"]], (k) => play(minusFrames(k))),
  items: [
    ["벨만-포드 알고리즘", `<p>확정하지 않고 모든 간선을 훑어 비용을 줄이는 일을 정점 수만큼 되풀이합니다. 음수 간선이 있어도 맞는 답을 냅니다. 대신 O(VE)라 다익스트라보다 느립니다.</p>`],
    ["돌수록 줄어드는 고리", `<p>한 바퀴 돌 때마다 비용이 줄어드는 고리가 있으면 끝없이 돌 수 있어 가장 적은 비용이 정해지지 않습니다. 벨만-포드는 이런 고리가 있는지도 알아낼 수 있습니다.</p>`],
    ["모두 양수여야 하나", `<p>양수가 아니라 0 이상이면 됩니다. 확정한 곳이 다시 싸지지만 않으면 되기 때문입니다.</p>`],
  ],
  sum: "다익스트라는 간선의 비용이 모두 0 이상일 때만 맞는 답을 낸다" },

{ name: "우선순위 큐로 꺼내기",
  head: "가장 가까운 곳을 매번 훑지 않고 큐에서 꺼낸다",
  sub: "비용이 줄 때마다 큐에 새로 넣습니다. 먼저 넣어 둔 낡은 값은 지우지 않고, 꺼낼 때 버립니다.",
  show: () => choose([["A에서 출발", "A"], ["D에서 출발", "D"]], (k) => play(queueFrames(k))),
  items: [
    ["코드", `<pre>PriorityQueue&lt;int[]&gt; pq =
    new PriorityQueue&lt;&gt;((a, b) -&gt; Integer.compare(a[0], b[0]));
pq.add(new int[]{0, start});
dist[start] = 0;
while (!pq.isEmpty()) {
    int[] top = pq.poll();
    int d = top[0], v = top[1];
    if (d &gt; dist[v]) continue;
    for (Edge e : graph[v])
        if (d + e.w &lt; dist[e.to]) {
            dist[e.to] = d + e.w;
            pq.add(new int[]{dist[e.to], e.to});
        }
}</pre>`],
    ["낡은 값을 왜 지우지 않나", `<p>자바의 우선순위 큐는 안에 있는 값을 바꾸는 기능이 없고, 가운데 있는 값을 지우려면 하나씩 찾아야 해서 느립니다. 그냥 새로 넣고 꺼낼 때 확인하는 편이 간단합니다.</p>`],
    ["넣어 둔 것의 값을 바꾸면 안 된다", `<p>큐에 정점 번호만 넣고 <code>dist</code>로 견주면, 넣은 뒤에 <code>dist</code>가 바뀌어 큐 안의 순서가 어긋납니다. 그때의 비용을 함께 넣어야 합니다.</p>`],
  ],
  sum: "비용과 정점을 함께 넣고, 꺼낸 비용이 지금 비용보다 크면 버린다" },

{ name: "직접 세기",
  head: "간선이 적으면 우선순위 큐가 크게 앞선다",
  sub: "가장 가까운 곳을 찾는 두 방법을 같은 그래프에서 돌려 일한 횟수를 셉니다. 늘 한쪽이 이기지는 않습니다.",
  show: () => choose([["간선이 적을 때", "few"], ["모두 이어졌을 때", "many"], ["볼 때마다 싸지면", "worst"]], (k) => play(costFrames(k))),
  items: [
    ["훑어서 찾기", `<p>정점을 하나 확정할 때마다 정점 V개를 모두 훑으니 O(V²)입니다. 간선이 아무리 많아도 이보다 커지지 않습니다.</p>`],
    ["우선순위 큐", `<p>큐에는 많아야 간선 수 E만큼 들어가고, 넣고 꺼낼 때마다 log가 붙습니다. 인접 리스트와 함께 쓰면 O((V + E) log V)입니다.</p>`],
    ["인접 리스트만 쓴다고 빨라지지는 않는다", `<p>인접 리스트로 바꿔도 가장 가까운 곳을 훑어서 찾으면 여전히 O(V²)입니다. 우선순위 큐까지 써야 빨라집니다.</p>`],
  ],
  sum: "대개는 우선순위 큐, 간선이 빽빽하면 훑어서 찾기도 좋은 선택이다" },
];
