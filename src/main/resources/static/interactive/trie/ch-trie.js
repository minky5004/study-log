// 노드 { kids 글자별 자식, end 단어가 끝나는 자리 }. 노드의 이름(id)은 맨 위부터 그 노드까지 읽은 글자
const EMPTY = { kids: {}, end: false };
const addWord = (t, w) => (w ? { ...t, kids: { ...t.kids, [w[0]]: addWord(t.kids[w[0]] ?? EMPTY, w.slice(1)) } } : { ...t, end: true });
const build = (words) => words.reduce(addWord, EMPTY);
const kidsOf = (t) => Object.keys(t.kids).sort().map((c) => [c, t.kids[c]]);
const flat = (t, id = "") => [{ id, end: t.end }, ...kidsOf(t).flatMap(([c, k]) => flat(k, id + c))];
const nodeAt = (t, w) => [...w].reduce((n, c) => n?.kids[c], t);
const starts = (w) => Array.from(w, (_, i) => w.slice(0, i + 1));
// 가로 자리: 맨 끝 노드를 고르게 놓고 부모는 자식들의 가운데에. full 을 넘기면 자라는 동안 자리가 그대로다
function place(full) {
  const ends = flat(full).filter((n) => !kidsOf(nodeAt(full, n.id)).length).map((n) => n.id), x = {};
  const go = (id) => {
    const kids = kidsOf(nodeAt(full, id)).map(([c]) => go(id + c));
    return (x[id] = kids.length ? (kids[0] + kids.at(-1)) / 2 : ends.length > 1 ? ends.indexOf(id) / (ends.length - 1) : 0.5);
  };
  go("");
  return x;
}
function trieView(t, color = {}, full = t) {
  const x = place(full), all = flat(t);
  return drawTree(all.map((n) => ({ id: n.id, t: n.id ? n.id.at(-1) + (n.end ? "✓" : "") : "시작", d: n.id.length, x: x[n.id], cls: color[n.id] || "" })), all.slice(1).map((n) => [n.id.slice(0, -1), n.id]));
}
// 따옴표를 두른 영어 단어 · 글자에 읽는 소리대로 조사를 붙인다
const quote = (w, closed, open) => `"${w}"${/[tn]$/.test(w) ? closed : open}`;
const letter = (c) => c + (/[lmnr]/.test(c) ? "이" : "가");
const wordRow = (label, list, cls = "") => group(label, cells(list.length ? list.map((w) => cell(w, cls)) : [cell("없음", "empty")]));

// 1. 넣기
const SETS = { car: ["car", "cat", "card", "dog"], far: ["sun", "map", "ice"], ko: ["사과", "사람", "사랑", "사람들"] };
function addFrames(key) {
  const words = SETS[key], full = build(words);
  return [{ html: wordRow("넣을 단어", words) + trieView(EMPTY, {}, full), text: "아직 맨 위의 시작 노드뿐입니다. 단어를 하나씩 넣겠습니다." },
    ...words.map((w, k) => {
      const before = build(words.slice(0, k)), now = build(words.slice(0, k + 1)), had = starts(w).filter((p) => nodeAt(before, p)), made = starts(w).filter((p) => !nodeAt(before, p)), last = k === words.length - 1;
      const letters = words.slice(0, k + 1).join("").length, nodes = flat(now).length - 1;
      return { label: `${w} 넣기`, html: wordRow("넣은 단어", words.slice(0, k + 1)) + trieView(now, { ...paint(had, "done"), ...paint(made, "on") }, full) + score(`넣은 글자 <b>${letters}개</b> · 글자 노드 <b>${nodes}개</b>`),
        text: (had.length ? `앞의 "${had.at(-1)}"까지는 이미 있으니 그대로 씁니다. ${made.length ? `새로 만든 노드는 ${made.length}개입니다.` : ""}` : `겹치는 앞부분이 없어 글자마다 노드를 만듭니다. 마지막 글자에는 단어가 끝난다는 ✓ 표시를 합니다.`)
          + (last ? (nodes < letters ? ` 앞부분을 나눠 가져 글자보다 노드가 ${letters - nodes}개 적습니다.` : " 겹치는 앞부분이 없으면 아끼는 노드도 없습니다.") : "") };
    })];
}

// 2. 찾기
const DICT = build(["car", "card", "care", "cat", "do", "dog"]);
function look(t, w) {
  const seen = [];
  for (const p of starts(w)) { if (!nodeAt(t, p)) return { seen, stop: p, kind: "none" }; seen.push(p); }
  return { seen, stop: null, kind: nodeAt(t, w).end ? "word" : "front" };
}
function lookFrames(w) {
  const r = look(DICT, w), done = (k) => paint(r.seen.slice(0, k), "done");
  const steps = r.seen.map((p, k) => ({ label: `${p.at(-1)} 따라가기`, html: trieView(DICT, { ...done(k), [p]: "on" }) + score(`본 글자 <b>${k + 1}개</b>`), text: `"${p.slice(0, -1) || "시작"}" 아래에 ${letter(p.at(-1))} 있습니다. 그쪽으로 내려갑니다.` }));
  const end = { word: ["끝 표시 확인", "good", `단어 ${quote(w, "이", "가")} 있음`, `글자를 다 따라왔고 ✓ 표시도 있습니다. ${quote(w, "은", "는")} 들어 있는 단어입니다.`],
    front: ["끝 표시 확인", "bad", `단어 "${w}"는 없음`, `글자는 다 따라왔지만 ✓ 표시가 없습니다. "${w}"로 시작하는 단어가 있을 뿐, "${w}"를 넣은 적은 없습니다.`],
    none: [`${r.stop?.at(-1)} 따라가기`, "bad", `단어 "${w}"는 없음`, `"${r.stop?.slice(0, -1) || "시작"}" 아래에 ${letter(r.stop?.at(-1) ?? "")} 없습니다. 나머지 글자는 볼 필요도 없이 없는 단어입니다.`] }[r.kind];
  return [{ html: trieView(DICT), text: `${quote(w, "을", "를")} 찾습니다. 첫 글자부터 하나씩 따라 내려갑니다. ✓는 단어가 끝나는 자리입니다.` }, ...steps,
    { label: end[0], html: trieView(DICT, { ...done(r.seen.length), [r.seen.at(-1)]: end[1] }) + score(`결과 <b>${end[2]}</b>`), text: end[3] }];
}

// 3. 자동 완성
const wordsUnder = (t, id = "") => (nodeAt(t, id) ? flat(nodeAt(t, id), id).filter((n) => n.end).map((n) => n.id) : []);
function fillFrames(front) {
  const found = wordsUnder(DICT, front), here = nodeAt(DICT, front), r = look(DICT, front);
  const first = [{ html: trieView(DICT), text: `"${front}"까지 입력했습니다. 이 글자로 시작하는 단어를 모두 찾겠습니다.` }];
  if (!here) return [...first, { label: `"${front}" 따라가기`, html: trieView(DICT, { ...paint(r.seen, "done"), [r.seen.at(-1)]: "bad" }) + wordRow("추천 단어", []), text: `"${r.seen.at(-1)}" 아래에 ${letter(r.stop.at(-1))} 없습니다. 이 글자로 시작하는 단어는 하나도 없습니다.` }];
  const under = flat(here, front).map((n) => n.id);
  return [...first, { label: `"${front}" 따라가기`, html: trieView(DICT, { ...paint(starts(front), "done"), ...paint(under.slice(1), "on") }) + wordRow("추천 단어", []), text: `"${front}"까지 내려왔습니다. 답은 모두 이 아래에 있으니 다른 가지는 보지 않습니다.` },
    ...found.map((w, k) => ({ label: "다음 단어 찾기", html: trieView(DICT, { ...paint(starts(front), "done"), ...paint(found.slice(0, k + 1), "good") }) + wordRow("추천 단어", found.slice(0, k + 1), "good"), text: `✓ 표시가 있는 ${quote(w, "을", "를")} 찾았습니다.${k === found.length - 1 ? ` 아래를 모두 봤습니다. ${found.length}개가 사전 순서로 나왔습니다.` : ""}` }))];
}

// 4. 지우기. 표시를 떼고, 아무도 쓰지 않는 노드만 아래부터 치운다
const BOOK = build(["car", "card", "care", "cat", "do", "dog", "sun"]);
function dropWord(t, w) {
  if (!w) return Object.keys(t.kids).length ? { ...t, end: false } : null;
  if (!t.kids[w[0]]) return t;
  const { [w[0]]: old, ...rest } = t.kids, left = dropWord(old, w.slice(1)), kids = left ? { ...rest, [w[0]]: left } : rest;
  return Object.keys(kids).length || t.end ? { ...t, kids } : null;
}
function dropFrames(w) {
  const after = dropWord(BOOK, w), gone = starts(w).filter((p) => !nodeAt(after, p)).reverse(), way = starts(w), stay = way.filter((p) => nodeAt(after, p)).at(-1);
  const why = !stay ? "모두 이 단어만 쓰던 노드였습니다." : nodeAt(after, stay).end ? `"${stay}"는 그 자체로 단어라 남깁니다.` : `"${stay}"는 다른 단어가 지나가는 길이라 남깁니다.`;
  return [{ html: trieView(BOOK), text: `${quote(w, "을", "를")} 지우겠습니다. 먼저 글자를 따라 내려갑니다.` },
    { label: "따라 내려가기", html: trieView(BOOK, { ...paint(way, "done"), [w]: "bad" }), text: `"${w}"의 마지막 글자에 왔습니다. 여기 있는 ✓ 표시를 떼면 더는 단어가 아닙니다.` },
    { label: "치울 노드 고르기", html: trieView(BOOK, { ...paint(way, "done"), ...paint(gone, "bad"), ...(gone.length ? {} : { [w]: "good" }) }) + score(`치울 노드 <b>${gone.length}개</b>`), text: gone.length ? `아래에서부터 올라오며 아무도 쓰지 않는 노드를 고릅니다. ${why}` : `아래에 다른 단어가 이어져 있습니다. 노드를 없애면 그 단어들도 사라지니 표시만 뗍니다.` },
    { label: "지우기", html: trieView(after, {}, BOOK) + wordRow("남은 단어", wordsUnder(after)), text: `"${w}"만 사라지고 나머지 단어는 그대로입니다.` }];
}

// 5. 전화번호. 어떤 번호가 다른 번호의 앞부분이면 끝까지 누를 수 없다
const PHONES = { ok: ["119", "1234", "97"], short: ["12", "97", "1234"], long: ["1234", "97", "12"] };
function dial(list) {
  let t = EMPTY; const log = [];
  for (const w of list) {
    const pass = starts(w).slice(0, -1).find((p) => nodeAt(t, p)?.end), under = wordsUnder(t, w)[0];
    t = addWord(t, w);
    log.push({ w, t, clash: pass ?? under ?? null, kind: pass ? "pass" : under ? "under" : null });
    if (log.at(-1).kind) break;
  }
  return log;
}
function dialFrames(key) {
  const list = PHONES[key], full = build(list), log = dial(list);
  return [{ html: wordRow("전화번호", list) + trieView(EMPTY, {}, full), text: "번호를 누르는 도중에 다른 번호로 먼저 연결되는 일이 없는지 확인합니다." },
    ...log.map((e, k) => ({ label: `${e.w} 넣기`, html: wordRow("넣은 번호", list.slice(0, k + 1)) + trieView(e.t, { ...paint(starts(e.w), "on"), ...(e.kind ? { [e.clash]: "bad", [e.w]: "bad" } : {}) }, full) + (e.kind ? score("결과 <b>함께 쓸 수 없음</b>") : k === list.length - 1 ? score("결과 <b>모두 함께 쓸 수 있음</b>") : ""),
      text: e.kind === "pass" ? `내려가는 길에 ${e.clash}의 ✓를 지나갑니다. ${josa(e.w, "을", "를")} 누르려 해도 ${josa(e.clash, "을", "를")} 누른 순간 그쪽으로 연결됩니다.` : e.kind === "under" ? `${josa(e.w, "이", "가")} 끝난 자리 아래에 ${josa(e.clash, "이", "가")} 이어져 있습니다. 짧은 번호를 나중에 넣어도 찾아냅니다.` : `지나는 길에 ✓가 없고 끝난 자리 아래에도 이어진 번호가 없습니다.${k === list.length - 1 ? " 모든 번호가 서로 겹치지 않습니다." : ""}` }))];
}

// 6. 직접 세기. 글자를 한 번 견줄 때마다 1 씩 센다
function randomWords(n) {
  let s = 11; const next = (m) => (s = (s * 48271) % 2147483647) % m, set = new Set();
  while (set.size < n) set.add(Array.from({ length: 8 }, () => String.fromCharCode(97 + next(26))).join(""));
  return [...set];
}
function meet(a, b, count) {
  for (let i = 0; i < a.length && i < b.length; i++) { count.n++; if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; }
  return a.length - b.length;
}
function costs(n) {
  const words = randomWords(n), sorted = [...words].sort(), w = words.at(-1), scan = { n: 0 }, half = { n: 0 };
  for (const x of words) if (!meet(w, x, scan)) break;
  for (let lo = 0, hi = n - 1; lo <= hi;) { const mid = (lo + hi) >> 1, c = meet(w, sorted[mid], half); if (!c) break; if (c < 0) hi = mid - 1; else lo = mid + 1; }
  const nodes = new Set(words.flatMap(starts)).size;
  return { w, scan: scan.n, half: half.n, trie: w.length, letters: n * 8, nodes, slots: (nodes + 1) * 26 };
}
function costFrames(n) {
  const c = costs(n), num = (x) => x.toLocaleString("ko-KR"), rows = [["하나씩 훑기", c.scan, c.letters], ["정렬한 뒤 이진 탐색", c.half, c.letters], ["트라이", c.trie, c.slots]];
  const table = (k, all) => `<div class="scroll"><table class="mx"><tr><th></th><th>본 글자</th><th>쓰는 칸</th></tr>${rows.map(([name, a, b], i) => `<tr><th>${name}</th><td class="${i < k && i === 2 ? "on" : ""}">${i < k ? num(a) : "-"}</td><td>${all ? num(b) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: `여덟 글자 단어 ${num(n)}개에서 단어 하나(${c.w})를 찾으며 글자를 견준 횟수를 셉니다.` },
    { label: "하나씩 훑기", html: table(1), text: "단어마다 적어도 첫 글자는 봐야 합니다. 단어가 많아지는 만큼 늘어납니다." },
    { label: "이진 탐색하기", html: table(2), text: "절반씩 버리지만, 견줄 단어를 바꿀 때마다 첫 글자부터 다시 봅니다." },
    { label: "트라이로 찾기", html: table(3), text: "단어가 몇 개든 찾는 단어의 글자 수만큼만 봅니다." },
    { label: "쓰는 칸 견주기", html: table(3, true), text: `노드 ${num(c.nodes)}개와 시작 노드가 글자마다 자식 자리를 26칸씩 가지면 글자만 적어 두는 것의 ${Math.round(c.slots / c.letters)}배입니다. 빠른 대신 메모리를 많이 씁니다.` }];
}

const TRIE = [
{ name: "글자로 만든 트리",
  head: "앞부분이 같은 단어는 같은 길을 나눠 쓴다",
  sub: "트라이는 글자 하나가 노드 하나인 트리입니다. 길 안내에서 \"큰길까지는 같고 거기서 갈라져요\"라고 하는 것처럼, 단어들이 앞부분을 함께 씁니다.",
  show: () => choose([["앞이 겹치는 단어", "car"], ["겹치지 않는 단어", "far"], ["한글 단어", "ko"]], (k) => play(addFrames(k))),
  items: [
    ["단어는 어디에 있을까", `<p>노드 하나에는 글자 하나만 있습니다. 맨 위에서 그 노드까지 지나온 글자를 이으면 단어가 됩니다.</p>`],
    ["끝 표시가 꼭 필요하다", `<p>"car"와 "card"가 함께 있으면 "car"는 길 중간에서 끝납니다. 표시가 없으면 "car"를 넣었는지, 지나가는 길일 뿐인지 알 수 없습니다.</p>`],
    ["이름의 뜻", `<p>트라이(trie)는 찾아온다는 뜻의 영어 retrieval에서 따온 이름입니다. 앞부분으로 찾는다고 해서 접두사 트리라고도 합니다. 접두사는 단어의 앞부분을 말합니다.</p>`],
  ],
  sum: "트라이는 글자를 따라 내려가는 트리이고, 같은 앞부분은 한 번만 저장한다" },

{ name: "찾기",
  head: "글자를 다 따라왔다고 있는 단어는 아니다",
  sub: "첫 글자부터 한 칸씩 내려가고, 마지막에 끝 표시를 봅니다. 세 가지 결말을 눌러 보세요.",
  show: () => choose([["cat 찾기", "cat"], ["ca 찾기", "ca"], ["cow 찾기", "cow"]], (w) => play(lookFrames(w))),
  items: [
    ["걸리는 시간", `<p>찾는 단어가 M글자면 M번 내려가면 끝이라 O(M)입니다. 저장된 단어가 몇 개인지는 상관없습니다.</p>`],
    ["없는 단어는 더 빨리 끝난다", `<p>길이 끊긴 자리에서 바로 멈춥니다. 첫 글자부터 없으면 한 번만 보고 끝납니다.</p>`],
    ["두 가지 물음은 다르다", `<pre>boolean contains(String word) {
    Node n = follow(word);
    return n != null &amp;&amp; n.end;
}

boolean startsWith(String prefix) {
    return follow(prefix) != null;
}</pre><p><code>follow</code>는 글자를 따라 내려가 마지막 노드를 돌려주고, 길이 끊기면 <code>null</code>을 돌려주는 함수입니다. 단어가 있는지는 끝 표시까지 보고, 그 앞부분으로 시작하는 단어가 있는지는 길만 봅니다.</p>`],
  ],
  sum: "글자를 따라 내려간 뒤 끝 표시까지 있어야 들어 있는 단어다" },

{ name: "자동 완성",
  head: "입력한 데까지 내려가면 답이 모두 그 아래에 있다",
  sub: "검색창에 두 글자만 써도 단어를 추천해 줍니다. 앞부분이 같은 단어가 한곳에 모여 있으면 찾기 쉽습니다.",
  show: () => choose([["ca 입력", "ca"], ["do 입력", "do"], ["ci 입력", "ci"]], (w) => play(fillFrames(w))),
  items: [
    ["해시 테이블로는 어렵다", `<p>해시 테이블은 단어 전체로 자리를 정합니다. "ca"만으로는 어디를 볼지 알 수 없어 모든 단어를 확인해야 합니다. 트라이는 아래쪽만 보면 됩니다.</p>`],
    ["사전 순서로 나온다", `<p>자식을 글자 순서로 들르면 단어가 사전 순서로 나옵니다. 자기를 먼저 보고 자식으로 가는 전위 순회라 "car"가 "card"보다 먼저입니다.</p>`],
    ["많이 찾는 단어를 먼저 보이려면", `<p>아래를 모두 훑으면 단어가 많을 때 느립니다. 그래서 노드마다 많이 찾는 단어 몇 개를 미리 적어 두기도 합니다. 읽기는 빨라지지만 저장할 것과 고칠 것이 늘어납니다.</p>`],
  ],
  sum: "앞부분으로 찾기는 그 자리까지 내려가 아래만 훑으면 된다" },

{ name: "지우기",
  head: "다른 단어가 쓰는 길은 남겨 둔다",
  sub: "함께 쓰는 길이라 함부로 없앨 수 없습니다. 끝 표시를 먼저 떼고, 아무도 쓰지 않는 노드만 치웁니다.",
  show: () => choose([["card 지우기", "card"], ["car 지우기", "car"], ["sun 지우기", "sun"]], (w) => play(dropFrames(w))),
  items: [
    ["치워도 되는 노드", `<p>자식이 없고 끝 표시도 없는 노드입니다. 맨 아래부터 올라오며 치우다가, 자식이 남아 있거나 끝 표시가 있는 노드를 만나면 멈춥니다.</p>`],
    ["표시만 떼도 될까", `<p>결과는 맞습니다. 다만 쓰지 않는 노드가 쌓여 메모리를 차지합니다. 자주 지우지 않는다면 표시만 떼는 간단한 방법을 쓰기도 합니다.</p>`],
  ],
  sum: "끝 표시를 떼고, 자식도 표시도 없는 노드만 아래부터 치운다" },

{ name: "전화번호 확인",
  head: "앞부분이 겹치는 번호를 넣으면서 바로 찾는다",
  sub: "119가 있는데 1195로 시작하는 번호를 만들면, 119를 누른 순간 연결되어 버립니다. 이런 짝을 찾는 데 트라이가 잘 맞습니다.",
  show: () => choose([["겹치지 않음", "ok"], ["짧은 번호 먼저", "short"], ["긴 번호 먼저", "long"]], (k) => play(dialFrames(k))),
  items: [
    ["두 가지를 모두 봐야 한다", `<ol><li>내려가는 길에 끝 표시가 있으면, 먼저 넣은 짧은 번호가 지금 번호의 앞부분입니다.</li><li>끝난 자리에 자식이 있으면, 지금 번호가 먼저 넣은 긴 번호의 앞부분입니다.</li></ol><p>첫 번째만 보면 긴 번호를 먼저 넣은 경우를 놓칩니다.</p>`],
    ["정렬로도 풀 수 있다", `<p>번호를 문자열로 정렬하면 앞부분이 겹치는 번호가 있을 때 반드시 바로 옆에 그런 짝이 생깁니다. 이웃끼리만 <code>startsWith</code>로 확인하면 됩니다. 한 번만 확인한다면 이쪽이 더 간단합니다.</p>`],
    ["가장 길게 맞는 것 찾기", `<p>인터넷의 라우터는 목적지 주소의 앞부분이 가장 길게 맞는 길을 고릅니다. 앞부분을 따라 내려가며 마지막으로 만난 표시를 기억하면 되어, 트라이 모양의 자료구조가 쓰입니다.</p>`],
  ],
  sum: "지나는 길의 끝 표시와 끝난 자리의 자식을 둘 다 확인한다" },

{ name: "얼마나 들까",
  head: "단어 수와 상관없이 빠르지만 메모리를 많이 쓴다",
  sub: "같은 단어를 세 방법으로 찾으며 글자를 견준 횟수를 직접 셉니다. 단어 수를 바꿔 보세요.",
  show: () => choose([["100개", 100], ["1,000개", 1000], ["10,000개", 10000]], (n) => play(costFrames(n))),
  items: [
    ["시간을 견주면", `<div class="scroll"><table class="mx"><tr><th></th><th>단어 하나 찾기</th><th>앞부분으로 찾기</th></tr><tr><td>이진 탐색 트리</td><td>O(M log N)</td><td>할 수 있음</td></tr><tr><td>해시 테이블</td><td>평균 O(M)</td><td>모두 봐야 함</td></tr><tr><td>트라이</td><td>O(M)</td><td>잘 맞음</td></tr></table></div><p>N은 단어 수, M은 찾는 단어의 글자 수입니다. 이진 탐색 트리는 균형이 잡혔을 때입니다.</p>`],
    ["해시 테이블보다 늘 빠를까", `<p>아닙니다. 해시 테이블도 글자를 모두 읽어 해시값을 만드니 평균 O(M)입니다. 트라이는 노드를 하나씩 따라가며 메모리 여기저기를 읽어 실제로는 더 느릴 때가 많습니다. 단어 하나만 찾는다면 해시 테이블로 충분합니다.</p>`],
    ["메모리를 줄이는 방법", `<ul><li>자식을 26칸 배열 대신 <code>HashMap</code>에 담아 있는 글자만 저장</li><li>갈라지지 않는 길을 노드 하나로 합치기. 이렇게 줄인 것을 기수 트리(radix tree)라고 합니다.</li></ul><p>한글처럼 글자 종류가 많으면 배열은 낭비가 커서 <code>HashMap</code>이 알맞습니다.</p>`],
  ],
  sum: "찾는 시간은 글자 수가 정하고, 그 대가로 노드마다 자식 자리가 든다" },
];
