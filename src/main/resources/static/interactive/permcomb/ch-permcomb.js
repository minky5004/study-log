const num = (x) => x.toLocaleString("ko-KR");
const L = "ABCD";
const word = (list) => list.map((i) => L[i]).join("");

// n개에서 r개를 고르는 모든 방법. order 순서를 따지나 · again 같은 것을 또 고를 수 있나
function picks(n, r, order, again) {
  const out = [];
  (function go(path, from) {
    if (path.length === r) return void out.push(path);
    for (let i = order ? 0 : from; i < n; i++) if (again || !path.includes(i)) go([...path, i], again ? i : i + 1);
  })([], 0);
  return out;
}

// 1. 순서를 따지나
function orderFrames() {
  const all = picks(4, 2, true, false), firsts = [0, 1, 2, 3];
  const view = (k, small) => groups(firsts.slice(0, k).map((f) => group(`회장 ${L[f]}`, cells(all.filter((p) => p[0] === f).map((p) => cell(word(p), small ? "good" : ""))))));
  return [{ html: cells(firsts.map((i) => cell(L[i]))), text: "네 사람 가운데 회장 한 명과 부회장 한 명을 뽑습니다. 방법은 몇 가지일까요?" },
    { label: "회장이 A일 때", html: view(1), text: `회장이 A이면 부회장은 남은 ${all.filter((p) => !p[0]).length}명 가운데 한 명입니다. AB는 회장 A, 부회장 B라는 뜻입니다.` },
    { label: "나머지도 보기", html: view(4, true) + score(`4 × 3 = <b>${all.length}가지</b>`), text: "AB와 BA는 맡은 일이 바뀌니 다른 방법입니다. 순서를 따지는 고르기를 순열이라고 합니다." }];
}
function teamFrames() {
  const all = picks(4, 2, true, false), teams = picks(4, 2, false, false);
  return [{ html: cells([0, 1, 2, 3].map((i) => cell(L[i]))), text: "네 사람 가운데 청소할 두 명을 뽑습니다. 맡은 일은 같습니다." },
    { label: "순서대로 늘어놓기", html: cells(all.map((p) => cell(word(p)))) + score(`<b>${all.length}가지</b>`), text: "순서를 따지면 12가지입니다. 그런데 AB와 BA는 같은 두 사람입니다." },
    { label: "같은 사람끼리 묶기", html: groups(teams.map((t) => group(t.map((i) => L[i]).join(", "), cells([cell(word(t), "good"), cell(word([...t].reverse()), "done")])))) + score(`12 ÷ 2 = <b>${teams.length}가지</b>`), text: "두 사람을 줄 세우는 방법이 2가지라 똑같은 팀이 두 번씩 나왔습니다. 순서를 따지지 않는 고르기를 조합이라고 합니다." }];
}

// 2. 하나씩 고르는 나무. 지나간 자리를 들른 순서대로 모은다
function visits(n, r, order) {
  const log = [];
  (function go(path, from) {
    log.push(path);
    if (path.length === r) return;
    for (let i = order ? 0 : from; i < n; i++) if (!path.includes(i)) go([...path, i], i + 1);
  })([], 0);
  return log;
}
const PLACE = {
  true: { "": 0.5, A: 0.1, B: 0.5, C: 0.9, AB: 0, AC: 0.2, BA: 0.4, BC: 0.6, CA: 0.8, CB: 1 },
  false: { "": 0.5, A: 0.2, B: 0.65, C: 1, AB: 0, AC: 0.4, BC: 0.65 },
};
function treeFrames(order) {
  const log = visits(3, 2, order), place = PLACE[order], ids = log.map(word);
  const view = (k) => { const seen = ids.slice(0, k + 1), now = ids[k]; return drawTree(ids.map((id) => ({ id, t: id || "시작", x: place[id], d: id.length, cls: id === now ? (id.length === 2 ? "good" : "on") : seen.includes(id) ? "done" : "" })), ids.filter(Boolean).map((id) => [id.slice(0, -1), id, now.startsWith(id) ? "on" : ""]), "고르는 순서"); };
  return log.map((path, k) => {
    const id = ids[k], end = k === log.length - 1, done = ids.slice(0, k + 1).filter((x) => x.length === 2);
    const text = !id ? `A, B, C에서 두 개를 고릅니다. ${order ? "아직 안 고른 것이면 무엇이든 고를 수 있습니다." : "방금 고른 것보다 뒤에 있는 것만 고릅니다."}`
      : id.length === 2 ? `두 개가 찼습니다. ${josa(id, "을", "를")} 적고 한 칸 돌아갑니다.`
      : !order && id === "C" ? "C를 고르면 뒤에 남은 것이 없습니다. 두 개를 채울 수 없습니다."
      : `${josa(id, "을", "를")} 골랐습니다. 한 개를 더 고릅니다.`;
    return { label: k === 0 ? "" : id.length === 2 ? `${id} 만들기` : `${id}부터 고르기`, html: view(k) + score(`찾은 것 <b>${done.join(", ") || "없음"}</b>`), text: text + (end ? ` 모두 ${done.length}가지입니다.` : "") };
  });
}

// 3. 쓴 것 표시하고 되돌리기
function track(n, r, undo) {
  const used = Array(n).fill(false), slot = [], log = [], out = [];
  let undone = [];
  (function go(len) {
    if (len === r) return void out.push(slot.slice(0, r));
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true; slot[len] = i;
      log.push({ i, len, slot: slot.slice(0, len + 1), used: [...used], undone });
      undone = [];
      go(len + 1);
      if (undo) { used[i] = false; undone = [...undone, i]; }
    }
  })(0);
  return { log, out };
}
function undoFrames(undo) {
  const n = 3, r = 2, { log, out } = track(n, r, undo), want = picks(n, r, true, false).length;
  const view = (slot, used, found) => group("고른 자리", cells(Array.from({ length: r }, (_, k) => cell(slot[k] === undefined ? "?" : L[slot[k]], slot[k] === undefined ? "empty" : "on")))) + group("쓴 것 표시", cells(Array.from({ length: n }, (_, i) => cell(L[i], used[i] ? "bad" : "", used[i] ? "썼음" : "가능")))) + score(`찾은 것 <b>${found.map(word).join(", ") || "없음"}</b>`);
  let found = 0;
  const frames = [{ html: view([], [], []), text: "A, B, C에서 두 개를 순서대로 고릅니다. 같은 것을 두 번 고르지 않도록 쓴 것을 표시합니다." }];
  for (const e of log) {
    if (e.slot.length === r) found++;
    frames.push({ label: `${e.len + 1}번째로 ${L[e.i]} 고르기`, html: view(e.slot, e.used, out.slice(0, found)), text: `${e.undone.length ? `${e.undone.map((i) => L[i]).join(", ")}의 표시를 지우고 ` : ""}${josa(L[e.i], "을", "를")} 골라 썼다고 표시합니다.${e.slot.length === r ? ` ${josa(word(e.slot), "을", "를")} 찾았습니다.` : ""}` });
  }
  const last = log.at(-1);
  frames.push({ label: "끝까지 가기", html: view([], undo ? [] : last.used, out) + score(`${want}가지 가운데 <b>${out.length}가지</b>`), text: undo ? `표시가 모두 지워진 채로 끝났습니다. ${want}가지를 다 찾았습니다.` : "모두 썼다고 표시되어 있어 더 고를 것이 없습니다. A로 시작하는 것만 찾고 끝났습니다." });
  return frames;
}

// 4. 넣거나 빼거나. r 이 없으면 모든 부분집합
function decide(n, r) {
  const log = [];
  (function go(marks) {
    const got = marks.filter(Boolean).length;
    if (r === undefined ? marks.length === n : got === r || marks.length === n) return void log.push({ marks, ok: r === undefined || got === r });
    go([...marks, true]);
    go([...marks, false]);
  })([]);
  return log;
}
function decideFrames(r) {
  const n = 3, log = decide(n, r), name = (m) => m.map((x, i) => (x ? L[i] : "")).join("") || "빈 것";
  const view = (e, k) => cells(Array.from({ length: n }, (_, i) => cell(L[i], !e || e.marks[i] === undefined ? "empty" : e.marks[i] ? "on" : "done", !e || e.marks[i] === undefined ? "안 봄" : e.marks[i] ? "넣기" : "빼기"))) + score(`찾은 것 <b>${log.slice(0, k).filter((x) => x.ok).map((x) => name(x.marks)).join(", ") || "없음"}</b>`);
  return [{ html: view(null, 0), text: r === undefined ? "A부터 하나씩 보며 넣을지 뺄지만 정합니다." : "이번에는 두 개를 넣으면 바로 멈춥니다." },
    ...log.map((e, k) => { const got = e.marks.filter(Boolean).length, end = k === log.length - 1; return { label: k ? "다음" : "정해 보기", html: view(e, k + 1),
      text: (r === undefined ? `${e.marks.map((x, i) => `${L[i]} ${x ? "넣고" : "빼고"}`).join(", ").replace(/고$/, "기")}. ${josa(name(e.marks), "이", "가")} 나왔습니다.` : e.ok ? `${josa(name(e.marks), "이", "가")} 나왔습니다. 두 개가 찼으니 ${e.marks.length < n ? "나머지는 보지 않습니다." : "적습니다."}` : `끝까지 봤지만 ${got}개뿐이라 버립니다.`)
        + (end ? (r === undefined ? ` 원소마다 두 갈래라 2 × 2 × 2 = ${log.length}가지입니다.` : ` 두 개짜리는 모두 ${log.filter((x) => x.ok).length}가지입니다.`) : "") }; })];
}

// 5. 네 가지를 같은 표 위에서 견준다. 첫 번째가 줄, 두 번째가 칸
function gridFrames(order, again) {
  const n = 4, keep = picks(n, 2, order, again).map(word), name = `${again ? "중복" : ""}${order ? "순열" : "조합"}`;
  const view = (alive, tail = "") => `<div class="scroll"><table class="mx"><tr><th></th>${[...L].map((c) => `<th>${c}</th>`).join("")}</tr>${[...L].map((a) => `<tr><th>${a}</th>${[...L].map((b) => `<td class="${alive(a, b) ? "on" : ""}">${alive(a, b) ? a + b : "-"}</td>`).join("")}</tr>`).join("")}</table></div>` + tail;
  const frames = [{ html: view(() => true), text: "네 개에서 두 번 고릅니다. 줄이 첫째, 칸이 둘째입니다. 제한이 없으면 4 × 4 = 16가지입니다." }];
  if (!again) frames.push({ label: "같은 것 두 번 지우기", html: view((a, b) => a !== b), text: "한 번 고른 것은 다시 못 고르니 AA, BB, CC, DD를 지웁니다. 12가지가 남습니다." });
  if (!order) frames.push({ label: "순서만 다른 것 지우기", html: view((a, b) => a < b || (again && a === b)), text: "AB와 BA는 같은 것으로 칩니다. 글자 순서대로 적은 쪽만 남깁니다." });
  frames.push({ label: "남은 것 세기", html: view((a, b) => keep.includes(a + b), score(`${name} <b>${keep.length}가지</b>`)), text: { 순열: "순서를 따지고, 같은 것을 또 고르지 못합니다. 회장과 부회장을 뽑는 경우입니다.", 조합: "순서를 따지지 않고, 같은 것을 또 고르지 못합니다. 청소할 두 명을 뽑는 경우입니다.", 중복순열: "순서를 따지고, 같은 것을 또 고를 수 있습니다. 두 자리 비밀번호를 정하는 경우입니다.", 중복조합: "순서를 따지지 않고, 같은 것을 또 고를 수 있습니다. 아이스크림 두 개를 담는 경우입니다." }[name] });
  return frames;
}

// 6. 직접 세기. 공식을 쓰지 않고 실제로 골라 보며 센다
function countAll(n, r, order) {
  const go = (used, left, from) => { if (!left) return 1; let c = 0; for (let i = order ? 0 : from; i < n; i++) if (!((used >> i) & 1)) c += go(used | (1 << i), left - 1, i + 1); return c; };
  return go(0, r, 0);
}
const SIZES = [4, 6, 8, 10];
const table = (heads, rows, k) => `<div class="scroll"><table class="mx"><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map(([name, ...list], i) => `<tr><th>${name}</th>${list.map((v) => `<td class="${i === k - 1 ? "on" : ""}">${i < k ? num(v) : "-"}</td>`).join("")}</tr>`).join("")}</table></div>`;
function growFrames() {
  const rows = SIZES.map((n) => [`${n}개`, countAll(n, n / 2, false), decide(n).length, countAll(n, n, true)]), heads = ["원소", "반만 고르기", "부분집합", "줄 세우기"];
  return [{ html: table(heads, rows, 0), text: "원소가 늘 때 경우의 수가 얼마나 커지는지 실제로 모두 골라 보며 셉니다." },
    ...rows.map((r, i) => ({ label: `${r[0]} 세기`, html: table(heads, rows, i + 1), text: `부분집합은 ${num(r[2])}가지, 모두 줄 세우면 ${num(r[3])}가지입니다.${i === rows.length - 1 ? " 줄 세우기는 12개만 되어도 약 4억 8천만 가지입니다." : ""}` }))];
}
// 자바 int 의 곱셈과 나눗셈을 그대로 흉내 낸다
const factInt = (n) => { let f = 1; for (let i = 2; i <= n; i++) f = Math.imul(f, i); return f; };
const byFactorial = (n, r) => Math.trunc(factInt(n) / Math.imul(factInt(r), factInt(n - r)));
const byTurns = (n, r) => { let c = 1; for (let i = 1; i <= r; i++) c = (c * (n - r + i)) / i; return c; };
function formulaFrames() {
  const rows = [5, 12, 13, 14].map((n) => [`${n}개`, byFactorial(n, 2), byTurns(n, 2)]), heads = ["원소", "팩토리얼로", "차례로 나누며"];
  return [{ html: table(heads, rows, 0), text: "여러 개에서 두 개를 고르는 조합의 수를 int로 계산합니다. 식은 n! ÷ (r! × (n-r)!)입니다." },
    ...rows.map((r) => ({ label: `${r[0]}에서 2개`, html: table(heads, rows, rows.indexOf(r) + 1), text: r[1] === r[2] ? `두 방법 모두 ${num(r[2])}입니다.` : `답은 ${num(r[2])}인데 팩토리얼로 구하면 ${josa(r[1], "이", "가")} 나옵니다. 13!부터 int에 담을 수 없어 값이 깨졌습니다.` }))];
}

const PERMCOMB = [
{ name: "순서를 따지나",
  head: "맡은 일이 다르면 순열, 같으면 조합이다",
  sub: "똑같이 네 명에서 두 명을 뽑아도 방법의 수가 다릅니다. 무엇을 뽑는지 골라 견줘 보세요.",
  show: () => choose([["회장과 부회장", "order"], ["청소할 두 명", "team"]], (k) => play(k === "order" ? orderFrames() : teamFrames())),
  items: [
    ["순열과 조합", `<ul><li>순열(permutation): 순서를 따져 고르기. AB와 BA가 다릅니다.</li><li>조합(combination): 순서를 따지지 않고 고르기. AB와 BA가 같습니다.</li></ul>`],
    ["개수를 구하는 식", `<p>순열은 <code>n × (n-1) × …</code>처럼 하나씩 줄여 가며 r번 곱합니다. 네 명에서 두 명이면 4 × 3 = 12입니다.</p><p>조합은 순열을 <code>r!</code>로 나눕니다. r!은 고른 r개를 줄 세우는 방법의 수입니다. 두 명이면 2로 나눠 6입니다.</p>`],
    ["문제에서 가려내기", `<p>고른 것 둘의 자리를 바꿔 보세요. 결과가 달라지면 순열, 그대로면 조합입니다.</p>`],
  ],
  sum: "자리를 바꿨을 때 다른 결과가 되면 순열, 같은 결과이면 조합이다" },

{ name: "하나씩 고르기",
  head: "한 개를 고르고 나머지를 똑같은 방법으로 고른다",
  sub: "모든 경우를 빠짐없이 보려면 하나씩 고르며 내려갔다가 돌아옵니다. 순열과 조합의 가지가 어디서 달라지는지 보세요.",
  show: () => choose([["순열", true], ["조합", false]], (o) => play(treeFrames(o))),
  items: [
    ["조합은 뒤만 본다", `<p>B를 고른 뒤 다시 A를 고르면 앞에서 본 AB와 겹칩니다. 방금 고른 것보다 뒤에 있는 것만 고르면 겹치지 않습니다.</p>`],
    ["조합 코드", `<pre>void comb(int len, int from) {
    if (len == r) {
        print(pick);
        return;
    }
    for (int i = from; i &lt; n; i++) {
        pick[len] = arr[i];
        comb(len + 1, i + 1);
    }
}</pre><p>처음에는 <code>comb(0, 0)</code>으로 부릅니다.</p>`],
    ["재귀와 깊이 우선 탐색", `<p>자기 자신을 다시 부르는 <a href="../recursion/index.html">재귀</a>로 짭니다. 나무를 끝까지 내려갔다가 돌아오는 순서는 <a href="../dfs-bfs/index.html">DFS</a>와 같습니다.</p>`],
  ],
  sum: "순열은 안 고른 것 모두를, 조합은 방금 고른 것보다 뒤만 다음 후보로 본다" },

{ name: "표시하고 되돌리기",
  head: "돌아올 때 표시를 지워야 다음 경우를 볼 수 있다",
  sub: "순열은 이미 고른 것을 건너뛰려고 표시를 남깁니다. 그 표시를 지우지 않으면 어떻게 되는지 견줘 보세요.",
  show: () => choose([["되돌리기", true], ["되돌리지 않기", false]], (u) => play(undoFrames(u))),
  items: [
    ["순열 코드", `<pre>void perm(int len) {
    if (len == r) {
        print(pick);
        return;
    }
    for (int i = 0; i &lt; n; i++) {
        if (used[i]) continue;
        used[i] = true;
        pick[len] = arr[i];
        perm(len + 1);
        used[i] = false;
    }
}</pre>`],
    ["백트래킹", `<p>하나를 골라 끝까지 가 보고, 돌아와서 고르기 전 상태로 되돌린 뒤 다른 것을 고르는 방법을 백트래킹(backtracking)이라고 합니다.</p>`],
    ["pick은 왜 안 지우나", `<p><code>pick[len]</code>은 다음에 고른 값이 덮어씁니다. 반면 리스트에 <code>add</code>로 넣었다면 돌아올 때 마지막 것을 빼야 합니다.</p>`],
    ["결과를 모을 때", `<p>찾은 배열을 그대로 목록에 넣으면 모두 같은 배열을 가리켜 나중 값으로 바뀝니다. <code>pick.clone()</code>처럼 복사해서 넣습니다.</p>`],
  ],
  sum: "고르기 전에 표시하고, 돌아온 뒤에 지운다. 둘은 언제나 짝이다" },

{ name: "넣거나 빼거나",
  head: "원소마다 넣을지 뺄지만 정해도 모든 경우가 나온다",
  sub: "무엇을 고를지가 아니라 이것을 넣을지 말지를 물으며 내려갑니다.",
  show: () => choose([["모든 부분집합", undefined], ["두 개만", 2]], (r) => play(decideFrames(r))),
  items: [
    ["코드", `<pre>void subset(int i, List&lt;Character&gt; pick) {
    if (i == n) {
        print(pick);
        return;
    }
    pick.add(arr[i]);
    subset(i + 1, pick);
    pick.remove(pick.size() - 1);
    subset(i + 1, pick);
}</pre>`],
    ["미리 멈추기", `<p>남은 것을 다 넣어도 개수를 못 채우면 거기서 돌아갑니다. 이렇게 가망 없는 가지를 자르는 일을 가지치기라고 합니다.</p>`],
    ["수 하나로 적기", `<p>넣으면 1, 빼면 0으로 적으면 부분집합 하나가 수 하나가 됩니다. <a href="../bitmask/index.html">비트마스크</a>에서 이어집니다.</p>`],
  ],
  sum: "부분집합은 원소마다 두 갈래라 2의 n제곱 가지다" },

{ name: "같은 것을 또 고르면",
  head: "두 가지만 물으면 네 가지 고르기가 갈린다",
  sub: "순서를 따지나, 같은 것을 또 고를 수 있나. 답에 따라 16가지에서 무엇이 지워지는지 보세요.",
  show: () => choose([["순열", [true, false]], ["조합", [false, false]], ["중복순열", [true, true]], ["중복조합", [false, true]]], (k) => play(gridFrames(...k))),
  items: [
    ["네 가지 모아 보기", `<table><tr><th></th><th>또 못 고름</th><th>또 고름</th></tr><tr><th>순서를 따짐</th><td>순열 12</td><td>중복순열 16</td></tr><tr><th>따지지 않음</th><td>조합 6</td><td>중복조합 10</td></tr></table><p>네 개에서 두 번 고른 수입니다.</p>`],
    ["코드에서 달라지는 곳", `<table><tr><th></th><th>반복문의 시작</th><th>쓴 것 표시</th><th>다음 호출</th></tr><tr><td>순열</td><td><code>0</code></td><td>필요</td><td><code>perm(len + 1)</code></td></tr><tr><td>중복순열</td><td><code>0</code></td><td>없음</td><td><code>rperm(len + 1)</code></td></tr><tr><td>조합</td><td><code>from</code></td><td>없음</td><td><code>comb(len + 1, i + 1)</code></td></tr><tr><td>중복조합</td><td><code>from</code></td><td>없음</td><td><code>rcomb(len + 1, i)</code></td></tr></table><p>중복조합은 <code>i</code>를 그대로 넘겨 방금 고른 것을 또 고를 수 있게 합니다.</p>`],
    ["개수를 구하는 식", `<p>중복순열은 n을 r번 곱합니다. 중복조합은 <code>n + r - 1</code>개에서 r개를 고르는 조합과 같습니다. 네 개에서 두 번이면 5개에서 2개를 고르는 10가지입니다.</p>`],
  ],
  sum: "순서와 반복, 두 가지를 먼저 정하면 어떤 코드를 쓸지 정해진다" },

{ name: "직접 세기",
  head: "원소가 조금만 늘어도 모두 볼 수 없게 된다",
  sub: "모두 해 봐도 되는 크기인지 먼저 어림해야 합니다. 개수만 필요하다면 식으로 구하되 넘침을 조심합니다.",
  show: () => choose([["원소가 늘면", "grow"], ["식으로 구하면", "formula"]], (k) => play(k === "grow" ? growFrames() : formulaFrames())),
  items: [
    ["어디까지 해 볼 만한가", `<p>1초에 약 1억 번 계산한다고 어림하면 줄 세우기는 10개 안팎, 부분집합은 20개 남짓까지입니다. 더 크면 <a href="../dp/index.html">동적 계획법</a>처럼 모두 보지 않는 방법을 찾습니다.</p>`],
    ["넘치지 않게 구하기", `<pre>long c = 1;
for (int i = 1; i &lt;= r; i++)
    c = c * (n - r + i) / i;</pre><p>곱하고 바로 나누면 중간 값이 작게 유지됩니다. 매번 나누어떨어집니다. 그래도 답이 long보다 크면 <code>BigInteger</code>를 씁니다.</p>`],
    ["앞의 답으로 채우기", `<p><code>C(n, r) = C(n-1, r-1) + C(n-1, r)</code>로도 구합니다. 마지막 원소를 고른 경우와 고르지 않은 경우를 더한 것입니다. 덧셈만 하니 나눗셈이 없습니다.</p>`],
  ],
  sum: "모두 만들어야 하면 크기부터 어림하고, 개수만 필요하면 식으로 구한다" },
];
