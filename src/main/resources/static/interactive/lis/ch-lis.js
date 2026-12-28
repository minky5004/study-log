const num = (x) => x.toLocaleString("ko-KR");
// 2로 · 10으로. 받침이 ㄹ인 1 · 7 · 8은 "로"를 쓴다
const into = (d) => d + ("036".includes(String(d).at(-1)) ? "으로" : "로");
const LINE = [3, 10, 2, 8, 5, 9, 6, 7];
const row = (label, a, color = {}, small = {}) => group(label, cells(a.map((v, i) => cell(v, color[i] || "", small[i] ?? `${i}번`))));

// 앞을 모두 돌아보기. len[i] 는 i번에서 끝나는 가장 긴 길이, from[i] 는 바로 앞에 고른 칸
function lengths(a) {
  const len = [], from = [], log = [];
  a.forEach((x, i) => {
    const smaller = a.slice(0, i).map((_, j) => j).filter((j) => a[j] < x), best = Math.max(0, ...smaller.map((j) => len[j]));
    len[i] = best + 1;
    from[i] = smaller.find((j) => len[j] === best) ?? null;
    log.push({ i, smaller, best });
  });
  return { len, from, log };
}
const follow = (from, i) => (i === null ? [] : [...follow(from, from[i]), i]);
function longest(a) {
  const { len, from } = lengths(a);
  return follow(from, len.indexOf(Math.max(...len)));
}

// 1. 띄엄띄엄 골라도 된다
function rising(a) {
  const out = [];
  a.forEach((x, i) => (i && a[i - 1] < x ? out.at(-1).push(i) : out.push([i])));
  return out;
}
// 고를지 말지를 칸마다 정하는 모든 방법 가운데 커지기만 하는 것을 길이별로 센다
function everyPick(a) {
  const count = Array(a.length + 1).fill(0);
  for (let m = 1; m < 2 ** a.length; m++) {
    const pick = a.filter((_, i) => m >> i & 1);
    if (pick.every((x, i) => !i || pick[i - 1] < x)) count[pick.length]++;
  }
  return count;
}
function pickFrames(key) {
  if (key === "run") {
    const list = rising(LINE), top = Math.max(...list.map((r) => r.length));
    return [{ html: row("배열", LINE), text: "먼저 옆으로 붙어 있는 칸만 골라 보겠습니다. 커지다가 작아지면 끊어집니다." },
      ...list.map((r, k) => ({ label: `${k + 1}번째 구간`, html: row("배열", LINE, { ...paint(list.slice(0, k).flat(), "done"), ...paint(r, "on") }) + score(`길이 <b>${r.length}</b>`), text: `${r.map((i) => LINE[i]).join(", ")}까지 커집니다. ${k < list.length - 1 ? `다음 값 ${LINE[r.at(-1) + 1]}에서 작아져 끊어집니다.` : `붙어 있는 구간으로는 가장 길어도 ${top}칸입니다.`}` }))];
  }
  if (key === "all") {
    const count = everyPick(LINE), top = count.findLastIndex((c) => c), all = count.reduce((a, b) => a + b);
    return [{ html: row("배열", LINE), text: `칸마다 고르거나 고르지 않거나 둘 중 하나입니다. ${LINE.length}칸이면 고르는 방법이 ${2 ** LINE.length}가지입니다.` },
      { label: "모두 해 보기", html: `<div class="scroll"><table class="mx"><tr><th>길이</th><th>커지기만 하는 것</th></tr>${count.map((c, n) => (n && c ? `<tr><th>${n}</th><td class="${n === top ? "on" : ""}">${c}가지</td></tr>` : "")).join("")}</table></div>`, text: `커지기만 하는 것은 ${all}가지이고 가장 긴 것은 ${top}칸입니다. 값이 30개만 되어도 고르는 방법이 10억 가지를 넘어 모두 해 볼 수 없습니다.` }];
  }
  const path = longest(LINE);
  return [{ html: row("배열", LINE), text: "이번에는 건너뛰어도 됩니다. 순서만 지키면서 점점 커지게 고릅니다." },
    ...path.map((i, k) => ({ label: `${LINE[i]} 고르기`, html: row("배열", LINE, { ...paint(path.slice(0, k), "good"), [i]: "on" }) + score(`고른 값 <b>${path.slice(0, k + 1).map((j) => LINE[j]).join(" ")}</b>`), text: k === path.length - 1 ? `모두 ${path.length}칸입니다. 이보다 길게 고를 수는 없습니다.` : `${josa(LINE[i], "을", "를")} 골랐습니다. 이제 뒤에 있는 더 큰 값만 고를 수 있습니다.` }))];
}

// 2. 앞을 모두 돌아보기
const SAMPLES = { mix: LINE, down: [9, 7, 5, 2], up: [1, 3, 6, 8] };
function backFrames(key) {
  const a = SAMPLES[key], { len, log } = lengths(a), top = Math.max(...len);
  const view = (i, on = []) => row("배열", a, { ...paint(on, "on"), ...(i < 0 ? {} : { [i]: "good" }) }) + group("그 칸에서 끝나는 가장 긴 길이", cells(a.map((_, j) => cell(j <= i ? len[j] : "?", j > i ? "empty" : j === i ? "good" : on.includes(j) ? "on" : "", `${j}번`))));
  return [{ html: view(-1), text: "칸마다 그 값으로 끝나는 가장 긴 길이를 적겠습니다. 앞에 있는 더 작은 값 뒤에만 이어 붙일 수 있습니다." },
    ...log.map(({ i, smaller, best }) => ({ label: `${i}번 칸 채우기`, html: view(i, smaller), text: (smaller.length ? `앞에서 ${a[i]}보다 작은 값은 ${smaller.map((j) => a[j]).join(", ")}입니다. 그 가운데 가장 긴 길이 ${best}에 1을 더해 ${josa(best + 1, "을", "를")} 적습니다.` : `앞에 ${a[i]}보다 작은 값이 없습니다. 혼자 시작하니 1입니다.`) + (i === a.length - 1 ? ` 다 채웠습니다. 가장 큰 ${josa(top, "이", "가")} 답입니다.` : "") }))];
}

// 3. 끝값만 남기기. tails[k] 는 길이 k+1 로 끝낼 수 있는 가장 작은 값의 칸 번호. same 이면 같은 값도 이어 붙인다
function piles(a, same = false) {
  const tails = [], from = [], log = [];
  a.forEach((x, i) => {
    let lo = 0, hi = tails.length, looks = 0;
    while (lo < hi) { const mid = (lo + hi) >> 1; looks++; if (same ? a[tails[mid]] > x : a[tails[mid]] >= x) hi = mid; else lo = mid + 1; }
    const old = tails[lo] ?? null;
    tails[lo] = i;
    from[i] = lo ? tails[lo - 1] : null;
    log.push({ i, at: lo, old, looks, tails: [...tails] });
  });
  return { tails, from, log };
}
const tailRow = (a, tails, at, cls = "good") => group("길이마다 가장 작은 끝값", cells(tails.length ? tails.map((i, k) => cell(a[i], k === at ? cls : "", `길이 ${k + 1}`)) : [cell("비었음", "empty")]));
const TAIL_LINES = { mix: LINE, late: [5, 6, 7, 1, 2, 3, 4] };
const placed = (a, e, same) => {
  const x = a[e.i], big = same ? "보다 큰" : " 이상인";
  if (e.old === null) return e.at ? `${josa(x, "은", "는")} 끝값 ${same ? "모두보다 크거나 같으니" : "모두보다 크니"} 맨 뒤에 이어 붙입니다. 길이 ${josa(e.at + 1, "이", "가")} 생겼습니다.` : `첫 값 ${into(x)} 길이 1을 만듭니다.`;
  return a[e.old] === x ? `${x}${big} 첫 끝값은 ${a[e.old]}입니다. 같은 값이라 길이 ${e.at + 1}의 끝값은 그대로입니다.` : `${x}${big} 첫 끝값은 ${a[e.old]}입니다. 길이 ${e.at + 1}의 끝값을 ${into(x)} 낮춥니다.`;
};
function tailFrames(key) {
  const a = TAIL_LINES[key], { tails, log } = piles(a);
  const seen = (i) => ({ ...paint(a.map((_, j) => j).filter((j) => j < i), "done"), ...(i < 0 ? {} : { [i]: "on" }) });
  return [{ html: row("배열", a) + tailRow(a, []), text: "길이가 같다면 끝값이 작을수록 뒤에 이어 붙이기 좋습니다. 그래서 길이마다 가장 작은 끝값만 남기겠습니다." },
    ...log.map((e) => ({ label: `${a[e.i]} 넣기`, html: row("배열", a, seen(e.i)) + tailRow(a, e.tails, e.at), text: placed(a, e) + (e.i === a.length - 1 ? ` 끝값이 ${tails.length}개 남았으니 가장 긴 길이는 ${tails.length}입니다.` : "") }))];
}

// 4. 끝값 줄은 답이 아니다
const TRAP = [3, 7, 9, 2, 8];
const inOrder = (list) => list.every((i, k) => !k || list[k - 1] < i);
function trapFrames(key) {
  const { tails, from, log } = piles(TRAP), path = follow(from, tails.at(-1));
  if (key === "tails") {
    return [{ html: row("배열", TRAP) + tailRow(TRAP, []), text: "값을 차례로 넣은 뒤, 남은 끝값 줄을 그대로 답이라고 해도 되는지 보겠습니다." },
      ...log.map((e) => ({ label: `${TRAP[e.i]} 넣기`, html: row("배열", TRAP, { [e.i]: "on" }) + tailRow(TRAP, e.tails, e.at), text: placed(TRAP, e) })),
      { label: "끝값 줄 확인", html: row("배열", TRAP, paint(tails, "bad")) + tailRow(TRAP, tails) + score(`끝값 줄 <b>${tails.map((i) => TRAP[i]).join(" ")}</b>`), text: inOrder(tails) ? "끝값 줄이 배열의 순서와 같습니다." : `길이 ${josa(tails.length, "은", "는")} 맞습니다. 하지만 배열에서는 ${josa(TRAP[tails[0]], "이", "가")} ${TRAP[tails[1]]}보다 뒤에 있어 ${tails.map((i) => TRAP[i]).join(", ")} 순서로 고를 수 없습니다.` }];
  }
  const back = [...path].reverse(), table = (on) => group("바로 앞에 고른 값", cells(TRAP.map((v, i) => cell(from[i] === null ? "없음" : TRAP[from[i]], i === on ? "on" : "", v))));
  return [{ html: row("배열", TRAP, { [back[0]]: "on" }) + table(), text: `값을 넣을 때마다 한 칸 짧은 길이의 끝값을 함께 적어 두었습니다. 가장 긴 길이의 끝값 ${TRAP[back[0]]}부터 거꾸로 따라갑니다.` },
    ...back.slice(1).map((v, k) => ({ label: `${TRAP[back[k]]}의 앞 보기`, html: row("배열", TRAP, { ...paint(back.slice(0, k + 1), "done"), [v]: "on" }) + table(back[k]), text: `${TRAP[back[k]]}의 앞은 ${TRAP[v]}입니다.` })),
    { label: "뒤집기", html: row("배열", TRAP, paint(path, "good")) + score(`답 <b>${path.map((i) => TRAP[i]).join(" ")}</b>`), text: `앞이 없는 값에 닿았습니다. 뒤집으면 ${path.map((i) => TRAP[i]).join(", ")}입니다. 배열의 순서도 지키고 길이도 ${path.length}입니다.` }];
}

// 5. 같은 수가 있으면
const TWINS = [2, 5, 5, 7, 5];
function sameFrames(same) {
  const { tails, from, log } = piles(TWINS, same), path = follow(from, tails.at(-1));
  return [{ html: row("배열", TWINS) + tailRow(TWINS, []), text: same ? "같은 수가 이어지는 것도 허락합니다. 넣는 값보다 큰 첫 끝값을 찾아 바꿉니다." : "반드시 커져야 합니다. 넣는 값 이상인 첫 끝값을 찾아 바꿉니다." },
    ...log.map((e) => ({ label: `${e.i}번 칸의 ${TWINS[e.i]} 넣기`, html: row("배열", TWINS, { ...paint(TWINS.map((_, j) => j).filter((j) => j < e.i), "done"), [e.i]: "on" }) + tailRow(TWINS, e.tails, e.at), text: placed(TWINS, e, same) })),
    { label: "답 확인", html: row("배열", TWINS, paint(path, "good")) + score(`가장 긴 길이 <b>${tails.length}</b>`), text: `${path.map((i) => TWINS[i]).join(", ")}로 ${tails.length}칸입니다. ${same ? "5를 이어 붙일 수 있어 더 길어졌습니다." : "5가 여러 번 나와도 길이는 늘지 않았습니다."}` }];
}

// 6. 직접 세기. 값을 견준 횟수만 센다
function mixed(n) {
  let s = 7;
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function quick(a) {
  const tails = [];
  let looks = 0;
  for (const x of a) {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; looks++; if (tails[mid] >= x) hi = mid; else lo = mid + 1; }
    tails[lo] = x;
  }
  return { len: tails.length, looks };
}
const pairs = (n) => n * (n - 1) / 2;
const SIZES = [10, 100, 1000, 10000, 100000];
function sizeFrames() {
  const all = SIZES.map((n) => quick(mixed(n)));
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>값의 개수</th><th>앞을 모두 보기</th><th>끝값과 이분 탐색</th></tr>${SIZES.map((n, i) => `<tr><th>${num(n)}</th><td>${i < k ? num(pairs(n)) : "-"}</td><td class="${i < k ? "on" : ""}">${i < k ? num(all[i].looks) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: "뒤섞인 값에서 가장 긴 길이를 구하며 값을 견준 횟수를 셉니다." },
    ...SIZES.map((n, i) => ({ label: `${num(n)}개 세기`, html: table(i + 1), text: i ? `값이 10배가 되니 앞을 모두 보는 쪽은 약 ${Math.round(pairs(n) / pairs(SIZES[i - 1]))}배, 이분 탐색 쪽은 약 ${Math.round(all[i].looks / all[i - 1].looks)}배 늘었습니다.` : `앞을 모두 보면 ${pairs(n)}번, 이분 탐색으로는 ${all[i].looks}번입니다. 개수가 적으면 어느 쪽이든 괜찮습니다.` }))];
}
function shapeFrames() {
  const n = 1000, up = Array.from({ length: n }, (_, i) => i + 1), list = [["뒤섞임", mixed(n)], ["커지는 순서", up], ["작아지는 순서", [...up].reverse()]].map(([name, a]) => ({ name, ...quick(a) }));
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>놓인 모양</th><th>가장 긴 길이</th><th>견준 횟수</th></tr>${list.map((e, i) => `<tr><th>${e.name}</th><td>${i < k ? num(e.len) : "-"}</td><td class="${i < k ? "on" : ""}">${i < k ? num(e.looks) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: `값 ${num(n)}개를 놓는 모양만 바꿔 봅니다. 앞을 모두 보는 방법은 모양과 상관없이 ${num(pairs(n))}번입니다.` },
    ...list.map((e, i) => ({ label: `${e.name} 세기`, html: table(i + 1), text: [`가장 긴 길이는 ${josa(e.len, "이고", "고")} ${num(e.looks)}번 견줬습니다. 끝값이 많아야 ${e.len}개라 찾을 범위가 좁습니다.`, `끝값이 계속 늘어 ${num(e.len)}개가 됩니다. 이분 탐색할 범위가 넓어져 가장 많이 견줍니다.`, `끝값이 늘 하나뿐입니다. 첫 값 말고는 한 번씩만 견주면 됩니다.`][i] }))];
}

const LIS = [
{ name: "띄엄띄엄 골라도 된다",
  head: "순서만 지키면 중간을 건너뛰어도 된다",
  sub: "줄 선 사람 가운데 몇 명을 빼서, 남은 사람이 앞에서부터 키가 커지게 하는 것과 같습니다. 가장 많이 남기는 방법을 찾습니다.",
  show: () => choose([["붙어 있는 칸만", "run"], ["건너뛰어도 되면", "skip"], ["모두 해 보면", "all"]], (k) => play(pickFrames(k))),
  items: [
    ["부분 수열", `<p>배열에서 몇 개를 빼고 남은 것을 원래 순서대로 늘어놓은 것을 부분 수열이라고 합니다. 붙어 있을 필요는 없지만 순서를 바꿀 수는 없습니다.</p>`],
    ["LIS", `<p>가장 긴 증가하는 부분 수열을 영어로 longest increasing subsequence라고 하고 줄여서 LIS라고 부릅니다. 가장 긴 것이 여럿일 수 있지만 길이는 하나로 정해집니다.</p>`],
    ["어디에 쓰나", `<p>순서를 되도록 덜 건드리고 정렬하고 싶을 때 씁니다. LIS에 든 것은 그대로 두고 나머지만 옮기면 옮기는 개수가 가장 적습니다.</p>`],
  ],
  sum: "LIS는 순서를 지키며 골라낸, 커지기만 하는 가장 긴 줄이다" },

{ name: "앞을 모두 돌아보기",
  head: "그 칸에서 끝난다고 정하면 앞의 답을 쓸 수 있다",
  sub: "칸마다 앞에 있는 더 작은 값을 모두 보고, 가장 긴 것 뒤에 이어 붙입니다. 동적 계획법으로 푸는 방법입니다.",
  show: () => choose([["뒤섞인 배열", "mix"], ["작아지기만 하면", "down"], ["커지기만 하면", "up"]], (k) => play(backFrames(k))),
  items: [
    ["칸의 뜻", `<p><code>len[i]</code>는 "i번 값으로 끝나는 가장 긴 길이"입니다. "i번까지 보았을 때 가장 긴 길이"로 정하면 마지막 값이 무엇인지 몰라 다음 값을 이어 붙여도 되는지 판단할 수 없습니다.</p>`],
    ["코드", `<pre>int answer = 0;
for (int i = 0; i &lt; n; i++) {
    len[i] = 1;
    for (int j = 0; j &lt; i; j++)
        if (a[j] &lt; a[i]) len[i] = Math.max(len[i], len[j] + 1);
    answer = Math.max(answer, len[i]);
}</pre>`],
    ["답은 마지막 칸이 아니다", `<p>가장 긴 줄이 마지막 값으로 끝난다는 보장이 없습니다. 모든 칸 가운데 가장 큰 값을 골라야 합니다.</p>`],
    ["걸리는 시간", `<p>칸마다 앞을 모두 보니 O(N²)입니다. 값이 10만 개면 약 50억 번을 견줘야 합니다.</p>`],
  ],
  sum: "그 값으로 끝나는 가장 긴 길이를 앞에서부터 채우고 가장 큰 것을 고른다" },

{ name: "끝값만 남기기",
  head: "길이마다 가장 작은 끝값 하나면 충분하다",
  sub: "길이가 같은 줄이 여럿이면 끝값이 작은 쪽이 늘 유리합니다. 나머지는 잊어도 됩니다.",
  show: () => choose([["뒤섞인 배열", "mix"], ["작은 값이 늦게 오면", "late"]], (k) => play(tailFrames(k))),
  items: [
    ["왜 이분 탐색을 쓸 수 있나", `<p>끝값 줄은 늘 커지는 순서로 놓입니다. 길이 3인 줄에서 마지막을 떼면 더 작은 끝값을 가진 길이 2인 줄이 되기 때문입니다. 정렬돼 있으니 자리를 이분 탐색으로 찾습니다.</p>`],
    ["코드", `<pre>int[] tails = new int[n];
int size = 0;
for (int x : a) {
    int lo = 0, hi = size;
    while (lo &lt; hi) {
        int mid = (lo + hi) / 2;
        if (tails[mid] &gt;= x) hi = mid;
        else lo = mid + 1;
    }
    tails[lo] = x;
    if (lo == size) size++;
}
return size;</pre>`],
    ["걸리는 시간", `<p>값마다 이분 탐색을 한 번 하니 O(N log N)입니다. 찾는 값 이상이 처음 나오는 자리를 찾는 방법은 <a href="../binary-search/index.html">이분 탐색 페이지</a>에 있습니다.</p>`],
  ],
  sum: "길이마다 가장 작은 끝값만 두고, 새 값이 들어갈 자리를 이분 탐색으로 찾는다" },

{ name: "끝값 줄은 답이 아니다",
  head: "길이는 맞지만 실제로 고를 수 있는 줄이 아닐 수 있다",
  sub: "끝값 줄에는 서로 다른 줄의 끝값이 섞여 있습니다. 실제로 고른 값을 알고 싶으면 따로 적어 두어야 합니다.",
  show: () => choose([["끝값 줄 그대로", "tails"], ["앞의 값도 적어 두기", "back"]], (k) => play(trapFrames(k))),
  items: [
    ["무엇을 더 적나", `<p>끝값의 값 대신 칸 번호를 적고, 값을 넣을 때 바로 앞 길이의 끝값이 몇 번 칸인지도 적습니다. 가장 긴 길이의 끝값에서 거꾸로 따라가면 됩니다.</p>`],
    ["넣을 때 적어야 하는 까닭", `<p>끝값은 뒤에 가서 바뀔 수 있습니다. 다 끝난 뒤에 보면 그때의 앞 값이 남아 있지 않습니다.</p>`],
  ],
  sum: "끝값 줄의 길이는 답이지만 내용은 답이 아니다" },

{ name: "같은 수가 있으면",
  head: "이상과 초과 한 글자가 답을 바꾼다",
  sub: "커지기만 해야 하는지, 같아도 되는지 문제를 먼저 확인합니다. 찾는 자리가 달라집니다.",
  show: () => choose([["반드시 커져야", false], ["같아도 되면", true]], (k) => play(sameFrames(k))),
  items: [
    ["찾는 자리", `<table><tr><th>조건</th><th>바꿀 자리</th></tr><tr><td>반드시 커져야 한다</td><td>넣는 값 이상이 처음 나오는 자리(lower bound)</td></tr><tr><td>같아도 된다</td><td>넣는 값보다 큰 값이 처음 나오는 자리(upper bound)</td></tr></table>`],
    ["앞을 모두 볼 때는", `<p><code>a[j] &lt; a[i]</code>를 <code>a[j] &lt;= a[i]</code>로 바꾸면 됩니다.</p>`],
    ["작아지는 줄을 찾으려면", `<p>배열을 뒤집거나 모든 값에 -1을 곱한 뒤 같은 방법을 씁니다.</p>`],
  ],
  sum: "커져야 하면 이상, 같아도 되면 초과인 첫 자리를 바꾼다" },

{ name: "직접 세기",
  head: "10만 개에서는 50억 번과 86만 번으로 갈린다",
  sub: "두 방법이 값을 견준 횟수를 같은 배열에서 셉니다. 놓인 모양에 따라서도 달라집니다.",
  show: () => choose([["개수를 늘리면", "size"], ["놓인 모양을 바꾸면", "shape"]], (k) => play(k === "size" ? sizeFrames() : shapeFrames())),
  items: [
    ["어느 방법을 쓸까", `<p>값이 몇천 개까지라면 짧고 고치기 쉬운 O(N²)으로도 됩니다. 10만 개라면 O(N log N)이 필요합니다.</p>`],
    ["뒤섞인 배열의 LIS", `<p>고르게 뒤섞인 값 N개의 LIS는 평균이 2√N에 가깝습니다. 그래서 끝값 줄도 짧게 남습니다.</p>`],
  ],
  sum: "개수가 많으면 끝값과 이분 탐색, 적으면 앞을 모두 보는 방법으로 충분하다" },
];
