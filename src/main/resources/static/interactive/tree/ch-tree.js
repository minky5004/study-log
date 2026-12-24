// 트리 그림. 노드 { id, t 글자, x 0~1, d 층, cls 칸 색 } · 선 [위 id, 아래 id, 색]
const PAINT = { "": ["--canvas", "--line-strong"], on: ["--sky", "--blue"], good: ["--mint", "--green-deep"], bad: ["--peach", "--orange"], done: ["--surface", "--line-strong"] };
function drawTree(nodes, links) {
  const at = (id) => nodes.find((n) => n.id === id), px = (n) => 38 + n.x * 264, py = (n) => 24 + n.d * 58;
  const wide = (n) => Math.max(34, [...String(n.t)].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 14 : 8), 14));
  const h = 48 + Math.max(...nodes.map((n) => n.d)) * 58;
  return `<svg viewBox="0 0 340 ${h}" width="100%" style="max-width:460px" role="img" aria-label="트리 그림: ${nodes.map((n) => n.t).join(", ")}">
    ${links.map(([a, b, cls = ""]) => `<line x1="${px(at(a))}" y1="${py(at(a))}" x2="${px(at(b))}" y2="${py(at(b))}" style="stroke:var(${PAINT[cls][1]});stroke-width:${cls ? 3 : 1.5}"/>`).join("")}
    ${nodes.map((n) => `<rect x="${px(n) - wide(n) / 2}" y="${py(n) - 17}" width="${wide(n)}" height="34" rx="17" style="fill:var(${PAINT[n.cls || ""][0]});stroke:var(${PAINT[n.cls || ""][1]});stroke-width:1.5"/><text x="${px(n)}" y="${py(n) + 5}" text-anchor="middle" style="font-size:14px;font-weight:600;fill:var(--ink)">${n.t}</text>`).join("")}</svg>`;
}

// 1. 간선을 하나씩 더하며 덩어리와 고리를 센다
const SPOTS = { A: [0.5, 0], B: [0.2, 1], C: [0.8, 1], D: [0, 2], E: [0.4, 2] };
const EDGES = { tree: ["AB", "AC", "BD", "BE"], more: ["AB", "AC", "BD", "BE", "DE"], less: ["AB", "AC", "BD"], four: ["AB", "AC", "BC", "BD"] };
function connect(edges, names = Object.keys(SPOTS)) {
  let lump = Object.fromEntries(names.map((n) => [n, n])), loops = 0;
  return edges.map(([a, b]) => {
    const loop = lump[a] === lump[b], from = lump[b];
    if (loop) loops++;
    lump = Object.fromEntries(names.map((n) => [n, lump[n] === from ? lump[a] : lump[n]]));
    return { a, b, loop, loops, lumps: new Set(Object.values(lump)).size };
  });
}
function edgeFrames(key) {
  const log = connect(EDGES[key]), names = Object.keys(SPOTS), n = names.length;
  const view = (k) => drawTree(names.map((id) => ({ id, t: id, x: SPOTS[id][0], d: SPOTS[id][1], cls: k && [log[k - 1].a, log[k - 1].b].includes(id) ? (log[k - 1].loop ? "bad" : "on") : "" })), log.slice(0, k).map((e, i) => [e.a, e.b, e.loop ? "bad" : i === k - 1 ? "on" : ""]));
  return [{ html: view(0) + score(`덩어리 ${n}개 · 고리 0개`), text: `노드 ${n}개가 따로 떨어져 있습니다. 노드를 잇는 선을 간선이라고 합니다.` },
    ...log.map((e, i) => {
      const last = i === log.length - 1, ok = e.lumps === 1 && !e.loops;
      const end = ok ? "모두 이어졌고 고리가 없으니 트리입니다." : e.lumps === 1 ? "모두 이어졌지만 고리가 있어 트리가 아닙니다." : e.loops ? `간선은 ${log.length}개지만 고리가 있고 떨어진 노드도 있어 트리가 아닙니다.` : "고리는 없지만 떨어진 노드가 있습니다. 트리가 여러 개 모인 숲입니다.";
      return { label: `${e.a}와 ${e.b} 잇기`, html: view(i + 1) + score(`덩어리 <b>${e.lumps}개</b> · 고리 <b>${e.loops}개</b> · 간선 ${i + 1}개`),
        text: `${e.loop ? `${e.a}와 ${e.b}는 이미 이어져 있었습니다. 길이 두 개가 되어 고리가 생깁니다.` : `${e.a}와 ${e.b}를 이어 덩어리가 ${e.lumps}개로 줄었습니다.`}${last ? ` ${end}` : ""}` };
    })];
}

// 2. 폴더 트리. 깊이 · 높이 · 서브트리는 모두 부모와 자식 관계에서 계산한다
const FOLDER = { t: "문서", kids: [{ t: "사진", kids: [{ t: "여행", kids: [{ t: "바다", size: 50, kids: [] }] }, { t: "가족", size: 40, kids: [] }] }, { t: "과제", size: 30, kids: [] }] };
const list = (n, d = 0, up = []) => [{ ...n, id: n.t, d, up }, ...n.kids.flatMap((k) => list(k, d + 1, [...up, n.t]))];
const height = (n) => (n.kids.length ? 1 + Math.max(...n.kids.map(height)) : 0);
const longest = (n) => [n.t, ...(n.kids.length ? longest(n.kids.reduce((a, b) => (height(b) > height(a) ? b : a))) : [])];
// 잎을 왼쪽부터 늘어놓고, 부모는 자식들의 가운데에 둔다
function layout(root) {
  const all = list(root), leaves = all.filter((n) => !n.kids.length).map((n) => n.t), x = {};
  const put = (n) => (x[n.t] = n.kids.length ? n.kids.map(put).reduce((a, b) => a + b) / n.kids.length : leaves.length > 1 ? leaves.indexOf(n.t) / (leaves.length - 1) : 0.5);
  put(root);
  return all.map((n) => ({ ...n, x: x[n.t] }));
}
const PLACED = layout(FOLDER);
const folderView = (color = {}, name = {}) => drawTree(PLACED.map((n) => ({ ...n, t: name[n.id] ?? n.t, cls: color[n.id] || "" })), PLACED.flatMap((n) => n.kids.map((k) => [n.t, k.t])));
const paint = (ids, cls) => Object.fromEntries(ids.map((i) => [i, cls]));
function nameFrames(key) {
  const me = PLACED.find((n) => n.t === key), kids = me.kids.map((k) => k.t), up = me.up.at(-1), down = longest(me), sub = list(me).map((n) => n.t);
  return [{ html: folderView({ [key]: "on" }), text: `${josa(key, "을", "를")} 기준으로 이름을 붙여 보겠습니다.` },
    { label: "부모와 자식", html: folderView({ ...paint(kids, "good"), ...(up ? { [up]: "done" } : {}), [key]: "on" }) + score(`부모 <b>${up || "없음"}</b> · 자식 <b>${kids.join(", ") || "없음"}</b>`), text: `${up ? `바로 위의 ${josa(up, "이", "가")} 부모입니다.` : "부모가 없는 맨 위 노드라 루트입니다."} ${kids.length ? `바로 아래의 ${kids.join(", ")} 노드가 자식입니다.` : "자식이 없으니 리프입니다."}` },
    { label: "깊이 세기", html: folderView({ ...paint(me.up, "done"), [key]: "on" }) + score(`깊이 <b>${me.d}</b>`), text: me.d ? `루트에서 ${josa(key, "으로", "로")} 내려오는 간선이 ${me.d}개라 깊이는 ${me.d}입니다.` : "루트 자신이라 내려올 간선이 없습니다. 깊이는 0입니다." },
    { label: "높이 세기", html: folderView({ ...paint(down, "good"), [key]: "on" }) + score(`깊이 ${me.d} · 높이 <b>${height(me)}</b>`), text: height(me) ? `가장 먼 리프인 ${down.at(-1)}까지 간선이 ${height(me)}개라 높이는 ${height(me)}입니다.` : "아래에 아무것도 없으니 높이는 0입니다." },
    { label: "서브트리", html: folderView({ ...paint(sub, "good"), [key]: "on" }) + score(`서브트리의 노드 <b>${sub.length}개</b>`), text: sub.length === PLACED.length ? "루트의 서브트리는 트리 전체입니다." : sub.length > 1 ? `${key} 아래를 떼어 내도 그것만으로 트리가 됩니다. 이것을 서브트리라고 합니다.` : "노드 하나만 있어도 트리입니다." }];
}

// 3. 이진 트리는 층마다 왼쪽부터 번호를 매긴 배열로 적는다. 자식은 2i + 1, 2i + 2
const SIX = ["A", "B", "C", "D", "E", null, "F"], SEVEN = [..."ABCDEFG"], LINE = ["A", null, "B", null, null, null, "C"];
const left = (i) => 2 * i + 1, right = (i) => 2 * i + 2;
const depth = (i) => Math.floor(Math.log2(i + 1));
function binView(tree, color = {}) {
  const ids = tree.flatMap((v, i) => (v ? [i] : []));
  return drawTree(ids.map((i) => ({ id: i, t: tree[i], d: depth(i), x: (i + 1 - 2 ** depth(i) + 0.5) / 2 ** depth(i), cls: color[i] || "" })), ids.filter((i) => i).map((i) => [(i - 1) >> 1, i]));
}
function walk(tree, how, i = 0, path = []) {
  if (!tree[i]) return [];
  const here = [...path, i], me = [{ i, path: here }], l = walk(tree, how, left(i), here), r = walk(tree, how, right(i), here);
  return { pre: [...me, ...l, ...r], in: [...l, ...me, ...r], post: [...l, ...r, ...me] }[how];
}
function walkFrames(how) {
  const log = walk(SIX, how), lines = { pre: ["쓰기(노드)", "왼쪽 돌기", "오른쪽 돌기"], in: ["왼쪽 돌기", "쓰기(노드)", "오른쪽 돌기"], post: ["왼쪽 돌기", "오른쪽 돌기", "쓰기(노드)"] }[how];
  const view = (n) => code(lines, n ? lines.indexOf("쓰기(노드)") : -1) + binView(SIX, { ...paint(log.slice(0, n).map((e) => e.i), "done"), ...(n ? { [log[n - 1].i]: "on" } : {}) }) + group("쓴 순서", cells(n ? log.slice(0, n).map((e, k) => cell(SIX[e.i], k === n - 1 ? "on" : "")) : [cell("없음", "empty")]));
  const why = (i) => {
    const l = SIX[left(i)], r = SIX[right(i)], v = SIX[i];
    if (how === "pre") return `${v}에 오자마자 씁니다.`;
    if (how === "in") return l ? `${v}의 왼쪽을 모두 마쳤으니 이제 ${v}를 씁니다.` : `${v}는 왼쪽이 없으니 바로 씁니다.`;
    return l || r ? `${v}의 자식을 모두 마쳤으니 이제 ${v}를 씁니다.` : `${v}는 자식이 없으니 바로 씁니다.`;
  };
  return [{ html: view(0), text: `노드마다 이 세 줄을 되풀이합니다. 쓰기가 ${{ pre: "맨 앞", in: "가운데", post: "맨 뒤" }[how]}에 있습니다. 루트 A부터 시작합니다.` },
    ...log.map((e, k) => ({ label: `${k + 1}번째 쓰기`, html: view(k + 1) + (k === log.length - 1 ? score(`순서 <b>${log.map((x) => SIX[x.i]).join(" ")}</b>`) : ""),
      text: why(e.i) + (k === log.length - 1 ? ` ${{ pre: "부모가 언제나 자식보다 먼저 나왔습니다.", in: "왼쪽, 자기, 오른쪽 순서로 나왔습니다.", post: "부모가 언제나 자식보다 나중에 나왔습니다." }[how]}` : "") }))];
}

// 4. 기다리는 줄. 앞에서 꺼내면 큐, 뒤에서 꺼내면 스택
function visit(tree, useStack) {
  let wait = [0], most = 1;
  const log = [];
  while (wait.length) {
    const i = useStack ? wait.at(-1) : wait[0];
    const kids = [left(i), right(i)].filter((k) => tree[k]);
    wait = [...(useStack ? wait.slice(0, -1) : wait.slice(1)), ...kids];
    most = Math.max(most, wait.length);
    log.push({ i, kids, wait, most });
  }
  return log;
}
const LEVEL = { queue: [SEVEN, false], stack: [SEVEN, true], line: [LINE, false] };
function levelFrames(key) {
  const [tree, useStack] = LEVEL[key], log = visit(tree, useStack), box = useStack ? "스택" : "큐";
  const view = (n) => {
    const seen = log.slice(0, n).map((e) => e.i), wait = n ? log[n - 1].wait : [0];
    return binView(tree, { ...paint(seen, "done"), ...paint(wait, "good"), ...(n ? { [log[n - 1].i]: "on" } : {}) }) + groups([
      group(useStack ? "스택 · 오른쪽 끝에서 꺼냄" : "큐 · 왼쪽 끝에서 꺼냄", cells(wait.length ? wait.map((i) => cell(tree[i], "good")) : [cell("빔", "empty")])),
      group("꺼낸 순서", cells(n ? seen.map((i, k) => cell(tree[i], k === n - 1 ? "on" : "")) : [cell("없음", "empty")]))]);
  };
  return [{ html: view(0), text: `루트 A를 ${box}에 넣고 시작합니다.` },
    ...log.map((e, k) => ({ label: "하나 꺼내기", html: view(k + 1) + (k === log.length - 1 ? score(`순서 <b>${log.map((x) => tree[x.i]).join(" ")}</b> · 가장 많이 기다린 수 <b>${e.most}개</b>`) : ""),
      text: `${tree[e.i]}를 꺼냅니다. ${e.kids.length ? `자식 ${e.kids.map((i) => tree[i]).join("와 ")}를 ${box}에 넣습니다.` : "자식이 없어 넣을 것이 없습니다."}${k === log.length - 1 ? ` ${{ queue: "위층부터 왼쪽에서 오른쪽으로 나왔습니다.", stack: "코드는 같은데 한쪽 끝까지 먼저 내려가는 순서로 바뀌었습니다.", line: "한 층에 하나씩이라 기다리는 노드가 늘지 않았습니다." }[key]}` : ""}` }))];
}

// 5. 할 일에 맞는 순서 고르기
const total = (n) => (n.kids.length ? n.kids.reduce((a, k) => a + total(k), 0) : n.size);
const postorder = (n) => [...n.kids.flatMap(postorder), n];
const SUM = ["×", "+", "4", "2", "3"], OPS = { "+": (a, b) => a + b, "×": (a, b) => a * b };
const calc = (tree, i = 0) => (OPS[tree[i]] ? OPS[tree[i]](calc(tree, left(i)), calc(tree, right(i))) : Number(tree[i]));
function useFrames(key) {
  if (key === "list") {
    const all = PLACED;
    return [{ html: folderView(), text: "폴더 목록을 위에서부터 들여쓰기로 적으려고 합니다. 부모를 먼저 적어야 하니 전위 순회가 맞습니다." },
      ...all.map((n, i) => ({ label: `${i + 1}번째 줄 적기`, html: folderView({ ...paint(all.slice(0, i).map((x) => x.t), "done"), [n.t]: "on" }) + code(all.slice(0, i + 1).map((x) => "    ".repeat(x.d) + x.t), i) + (i === all.length - 1 ? score(`적은 줄 <b>${all.length}개</b>`) : ""),
        text: `${josa(n.t, "을", "를")} 적습니다. ${n.d ? `깊이가 ${n.d}이니 ${n.d}단계 들여 씁니다.` : "루트라 들여 쓰지 않습니다."}` }))];
  }
  if (key === "size") {
    const all = postorder(FOLDER), sums = (n) => Object.fromEntries(all.slice(0, n).map((x) => [x.t, `${x.t} ${total(x)}`]));
    return [{ html: folderView(), text: "폴더마다 크기를 구하려고 합니다. 안에 든 것을 알아야 더할 수 있으니 자식을 먼저 보는 후위 순회가 맞습니다." },
      ...all.map((n, i) => ({ label: `${n.t} 크기 구하기`, html: folderView({ ...paint(all.slice(0, i).map((x) => x.t), "done"), [n.t]: "on" }, sums(i + 1)) + (i === all.length - 1 ? score(`전체 크기 <b>${total(n)}</b>`) : ""),
        text: n.kids.length ? `자식의 크기 ${n.kids.length > 1 ? `${josa(n.kids.map(total).join(" + "), "을", "를")} 더해` : `${total(n)} 하나뿐이니`} ${n.t} 폴더는 ${total(n)}입니다.` : `${josa(n.t, "은", "는")} 파일이라 크기 ${josa(n.size, "을", "를")} 그대로 적습니다.` }))];
  }
  const log = walk(SUM, "post"), shown = (n) => SUM.map((v, i) => (log.slice(0, n).some((e) => e.i === i) ? String(calc(SUM, i)) : v));
  return [{ html: binView(SUM), text: "(2 + 3) × 4를 트리로 적었습니다. 기호를 계산하려면 아래의 두 값이 먼저 있어야 하니 후위 순회가 맞습니다." },
    ...log.map(({ i }, k) => ({ label: `${k + 1}번째 계산`, html: binView(shown(k + 1), { ...paint(log.slice(0, k).map((e) => e.i), "done"), [i]: "on" }) + (k === log.length - 1 ? score(`결과 <b>${calc(SUM)}</b>`) : ""),
      text: OPS[SUM[i]] ? `아래의 ${josa(calc(SUM, left(i)), "과", "와")} ${josa(calc(SUM, right(i)), "을", "를")} ${SUM[i] === "+" ? "더해" : "곱해"} ${josa(calc(SUM, i), "이", "가")} 됩니다.` : `숫자 ${josa(SUM[i], "은", "는")} 계산할 것 없이 그대로 둡니다.` }))];
}

// 6. 배열에 담기
const PACK = { full: [..."ABCDEF"], line: [0, 2, 6, 14].reduce((a, i, k) => ((a[i] = "ABCD"[k]), a), Array(15).fill(null)) };
const upFrom = (i) => (i ? [i, ...upFrom((i - 1) >> 1)] : [0]);
function packFrames(key) {
  const tree = PACK[key === "up" ? "full" : key], ids = tree.flatMap((v, i) => (v ? [i] : []));
  const slots = (show, hot, size) => group("배열", cells(tree.slice(0, size).map((v, i) => (show.includes(i) ? cell(v, i === hot ? "on" : "", i) : cell("빔", "empty", i)))));
  if (key === "up") {
    const path = upFrom(4);
    return path.map((i, k) => ({ label: "부모로 가기", html: binView(tree, { ...paint(path.slice(0, k), "done"), [i]: "on" }) + slots(ids, i, tree.length) + (k === path.length - 1 ? score(`지나온 칸 <b>${path.join(" → ")}</b>`) : ""),
      text: k ? `(${path[k - 1]} − 1) ÷ 2를 내림하면 ${i}입니다. ${i}번 칸의 ${tree[i]}가 부모입니다.${i ? "" : " 0번이 루트이니 여기서 멈춥니다."}` : `${tree[i]}는 ${i}번 칸에 있습니다. 부모를 가리키는 값을 적어 두지 않았는데도 찾을 수 있을까요?` }));
  }
  return [{ html: binView(tree), text: key === "full" ? "층마다 왼쪽부터 빈틈없이 찬 트리입니다. 배열에 담아 보겠습니다." : "오른쪽으로만 이어진 트리입니다. 같은 방법으로 담아 보겠습니다." },
    ...ids.map((i, k) => {
      const p = (i - 1) >> 1, side = i % 2 ? "왼쪽" : "오른쪽", last = k === ids.length - 1;
      return { label: `${tree[i]} 넣기`, html: binView(tree, { ...paint(ids.slice(0, k), "done"), [i]: "on" }) + slots(ids.slice(0, k + 1), i, i + 1) + (last ? score(`배열 <b>${tree.length}칸</b> 가운데 쓴 칸 <b>${ids.length}개</b>`) : ""),
        text: `${i ? `${tree[p]}의 ${side} 자식이니 2 × ${p} + ${i % 2 ? 1 : 2} = ${i}번 칸에 ${tree[i]}를 넣습니다.` : "루트 A는 0번 칸에 넣습니다."}${last ? (tree.length === ids.length ? " 버린 칸이 없습니다." : ` 노드는 ${ids.length}개인데 ${tree.length - ids.length}칸이 비었습니다.`) : ""}` };
    })];
}

const TREE = [
{ name: "트리일까 아닐까",
  head: "모두 이어져 있고, 고리가 없다",
  sub: "노드(점)를 간선(선)으로 이은 것이 그래프입니다. 그 가운데 어디든 갈 수 있으면서 빙 돌아오는 길이 없는 것이 트리입니다. 선을 하나씩 이어 보세요.",
  show: () => choose([["모두 잇기", "tree"], ["하나 더 잇기", "more"], ["하나 덜 잇기", "less"], ["네 개를 다르게", "four"]], (k) => play(edgeFrames(k))),
  items: [
    ["간선은 노드보다 하나 적다", `<p>노드가 N개면 덩어리도 N개로 시작합니다. 간선 하나는 덩어리를 많아야 하나 줄이므로, 한 덩어리가 되려면 N − 1개가 필요합니다. 고리가 없다면 정확히 N − 1개입니다.</p>`],
    ["N − 1개라고 트리는 아니다", `<p>"네 개를 다르게"처럼 간선 수가 맞아도 고리가 있고 떨어진 노드가 있으면 트리가 아닙니다. 연결됨, 고리 없음, 간선 N − 1개 가운데 두 가지가 맞으면 나머지도 맞습니다.</p>`],
    ["길이 하나뿐이다", `<p>트리에서는 어느 두 노드 사이든 길이 딱 하나입니다. 두 개였다면 그 두 길이 고리를 이룹니다.</p>`],
    ["숲", `<p>고리는 없지만 여러 덩어리로 나뉜 그래프를 숲(forest)이라고 합니다. 덩어리마다 트리입니다.</p>`],
  ],
  sum: "트리는 모두 이어져 있고 고리가 없는 그래프이며, 간선은 노드보다 하나 적다" },

{ name: "이름 붙이기",
  head: "위아래가 생기면 부를 이름이 생긴다",
  sub: "노드 하나를 맨 위(루트)로 정하면 위아래가 생깁니다. 컴퓨터의 폴더가 바로 이런 모양입니다. 보고 싶은 노드를 골라 보세요.",
  show: () => choose([["사진", "사진"], ["문서", "문서"], ["바다", "바다"]], (k) => play(nameFrames(k))),
  items: [
    ["자주 쓰는 이름", `<table><tr><th>이름</th><th>뜻</th></tr><tr><td>루트</td><td>부모가 없는 맨 위 노드</td></tr><tr><td>리프</td><td>자식이 없는 노드</td></tr><tr><td>형제</td><td>부모가 같은 노드</td></tr><tr><td>차수</td><td>자식의 수</td></tr></table>`],
    ["깊이와 높이", `<p>깊이는 루트에서 내려온 만큼, 높이는 가장 먼 리프까지 내려갈 만큼입니다. 트리의 높이는 루트의 높이입니다.</p>`],
    ["0부터 셀까, 1부터 셀까", `<p>여기서는 간선 수를 세어 루트의 깊이가 0입니다. 노드 수를 세어 1부터 시작하는 책도 있으니, 문제를 풀 때는 어느 쪽인지 먼저 확인합니다.</p>`],
    ["작은 트리가 모인 트리", `<p>자식마다 그 아래가 다시 트리입니다. 그래서 트리를 다루는 코드는 자기 자신을 부르는 재귀로 짧게 쓸 수 있습니다.</p>`],
  ],
  sum: "깊이는 루트에서 내려온 간선 수, 높이는 가장 먼 리프까지의 간선 수다" },

{ name: "깊이 먼저 돌기",
  head: "쓰는 줄의 자리만 바꾸면 순서가 달라진다",
  sub: "모든 노드를 한 번씩 찾아가는 것을 순회라고 합니다. 자식이 많아야 둘인 이진 트리에서는 자기를 언제 쓰느냐에 따라 세 가지가 있습니다.",
  show: () => choose([["전위 순회", "pre"], ["중위 순회", "in"], ["후위 순회", "post"]], (k) => play(walkFrames(k))),
  items: [
    ["외우는 법", `<p>이름은 자기를 쓰는 때입니다. 왼쪽은 언제나 오른쪽보다 먼저입니다.</p><table><tr><th>순회</th><th>순서</th></tr><tr><td>전위(pre-order)</td><td>자기 → 왼쪽 → 오른쪽</td></tr><tr><td>중위(in-order)</td><td>왼쪽 → 자기 → 오른쪽</td></tr><tr><td>후위(post-order)</td><td>왼쪽 → 오른쪽 → 자기</td></tr></table>`],
    ["걸리는 시간과 메모리", `<p>노드를 한 번씩 들르므로 시간은 O(N)입니다. 돌아올 자리를 호출 스택에 쌓으므로 메모리는 트리의 높이만큼 듭니다.</p>`],
    ["너무 깊은 트리", `<p>한 줄로 길게 이어진 트리를 재귀로 돌면 호출이 깊어져 스택이 넘칠 수 있습니다. 이때는 스택을 직접 만들어 반복문으로 돕니다.</p>`],
    ["중위 순회는 이진 트리에서만", `<p>자식이 셋 이상이면 "가운데"가 어디인지 정해지지 않습니다. 전위와 후위는 자식이 몇이든 쓸 수 있습니다.</p>`],
  ],
  sum: "전위, 중위, 후위 순회는 자기를 쓰는 때만 다르고 모두 노드를 한 번씩 들른다" },

{ name: "층마다 돌기",
  head: "큐에 넣으면 위층부터 나온다",
  sub: "위에서 아래로 한 층씩 보고 싶을 때가 있습니다. 먼저 온 사람이 먼저 나가는 줄, 큐를 쓰면 됩니다. 큐를 스택으로 바꾸면 어떻게 되는지도 눌러 보세요.",
  show: () => choose([["큐로", "queue"], ["스택으로 바꾸면", "stack"], ["한 줄로 이어진 트리", "line"]], (k) => play(levelFrames(k))),
  items: [
    ["왜 위층부터 나올까", `<p>어떤 층의 노드를 꺼낼 때 그 자식은 줄 맨 뒤에 섭니다. 그래서 같은 층이 모두 나간 뒤에야 다음 층 차례가 옵니다.</p>`],
    ["너비 우선과 깊이 우선", `<p>큐로 가까운 곳부터 보는 방법을 너비 우선 탐색(BFS), 스택이나 재귀로 끝까지 내려가 보는 방법을 깊이 우선 탐색(DFS)이라고 합니다. 레벨 순회는 트리에서 하는 BFS입니다.</p>`],
    ["메모리는 모양에 달렸다", `<p>큐에는 한 층의 노드가 한꺼번에 들어갈 수 있어, 옆으로 넓은 트리에서 많이 듭니다. 깊이 우선은 거꾸로 깊은 트리에서 많이 듭니다.</p>`],
  ],
  sum: "레벨 순회는 큐를 써서 루트에 가까운 층부터 차례로 들른다" },

{ name: "어떤 순서를 쓸까",
  head: "먼저 알아야 하는 쪽을 먼저 들른다",
  sub: "순서를 외우기만 하면 언제 쓰는지 헷갈립니다. 부모가 먼저 필요한지 자식이 먼저 필요한지 생각하면 저절로 정해집니다.",
  show: () => choose([["폴더 목록 적기", "list"], ["폴더 크기 구하기", "size"], ["수식 계산하기", "calc"]], (k) => play(useFrames(k))),
  items: [
    ["폴더를 지울 때", `<p>안이 비어 있어야 폴더를 지울 수 있으므로 후위 순회로 지웁니다. 자바의 <code>Files.walkFileTree</code>에서는 폴더 안을 다 본 뒤 불리는 <code>postVisitDirectory</code>에서 폴더를 지웁니다.</p>`],
    ["중위 순회는 언제", `<p>왼쪽에는 작은 값, 오른쪽에는 큰 값을 두는 이진 탐색 트리에서 씁니다. 중위 순회로 돌면 값이 작은 것부터 차례로 나옵니다.</p>`],
    ["둘레에 있는 트리", `<p>웹 페이지의 HTML 태그, JSON 데이터, 댓글과 답글, 데이터베이스의 인덱스가 모두 트리 모양입니다.</p>`],
  ],
  sum: "부모가 먼저 필요하면 전위, 자식의 결과가 먼저 필요하면 후위 순회를 쓴다" },

{ name: "배열에 담기",
  head: "번호만 알면 부모와 자식을 계산할 수 있다",
  sub: "트리는 보통 노드가 자식을 가리키게 만듭니다. 이진 트리는 배열에 담는 방법도 있습니다. 어떤 모양일 때 좋은지 눌러 보세요.",
  show: () => choose([["빈틈없는 트리", "full"], ["한 줄로 이어진 트리", "line"], ["부모 찾기", "up"]], (k) => play(packFrames(k))),
  items: [
    ["번호 계산", `<p>루트를 0번에 두면 i번의 왼쪽 자식은 2i + 1번, 오른쪽 자식은 2i + 2번입니다. 부모는 (i − 1) ÷ 2를 내림한 번호입니다.</p>`],
    ["빈틈없는 트리의 이름", `<p>마지막 층만 빼고 꽉 찼고 마지막 층은 왼쪽부터 찬 이진 트리를 완전 이진 트리라고 합니다. 배열에 담으면 버리는 칸이 없어서 힙이 이 방법을 씁니다.</p>`],
    ["노드로 이을 때", `<pre>class Node&lt;T&gt; {
    T value;
    List&lt;Node&lt;T&gt;&gt; children;
}</pre><p>모양이 어떻든 노드 수만큼만 메모리를 씁니다. 대신 노드마다 자식을 가리키는 값을 더 저장하고, 노드가 메모리에 흩어질 수 있습니다.</p>`],
    ["트리의 높이가 중요한 이유", `<p>노드가 N개인 이진 트리의 높이는 빈틈없으면 log₂N쯤, 한 줄이면 N − 1입니다. 위에서 아래로 찾아 내려가는 일은 높이만큼 걸리므로 모양이 속도를 정합니다.</p>`],
  ],
  sum: "빈틈없는 이진 트리는 배열에 담으면 좋고, 치우친 트리는 노드로 잇는 편이 낫다" },
];
