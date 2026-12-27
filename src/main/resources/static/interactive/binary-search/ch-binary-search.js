const half = (lo, hi) => Math.floor((lo + hi) / 2);
const num = (x) => x.toLocaleString("ko-KR");

// 값 하나 찾기. 볼 때마다 남은 범위와 결과를 적는다
function search(a, x) {
  const log = [];
  for (let lo = 0, hi = a.length - 1; lo <= hi;) {
    const mid = half(lo, hi);
    log.push({ lo, hi, mid });
    if (a[mid] === x) return { at: mid, log };
    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
  }
  return { at: -1, log };
}
// 배열 그림. 남은 범위 밖은 흐리게, 가운데는 색으로
const strip = (label, a, lo, hi, color = {}, small = {}) => group(label, cells(a.map((v, i) => cell(v, color[i] || (i < lo || i > hi ? "done" : ""), small[i] || `${i}번`))));

// 1. 절반씩 버리기
const LINE = [3, 8, 12, 17, 21, 29, 34, 40, 47, 55, 63];
function halfFrames(x, a = LINE, first = "") {
  const { at, log } = search(a, x), left = (e) => (a[e.mid] < x ? e.hi - e.mid : e.mid - e.lo);
  const frames = [{ html: strip("배열", a, 0, a.length - 1), text: first || `작은 것부터 놓인 ${a.length}개에서 ${josa(x, "을", "를")} 찾습니다. 늘 남은 범위의 가운데를 봅니다.` }];
  log.forEach((e, k) => {
    const v = a[e.mid], hit = v === x;
    frames.push({ label: `${e.mid}번 칸 보기`, html: strip("배열", a, e.lo, e.hi, { [e.mid]: hit ? "good" : "on" }) + score(`본 횟수 <b>${k + 1}번</b> · 남은 칸 <b>${hit ? 1 : left(e)}개</b>`),
      text: hit ? `가운데가 ${v}입니다. ${k + 1}번 만에 찾았습니다.` : `가운데가 ${v}입니다. ${josa(x, "은", "는")} 이보다 ${v < x ? "크니 왼쪽" : "작으니 오른쪽"}을 버립니다.` });
  });
  if (at < 0) frames.push({ label: "남은 칸 확인", html: strip("배열", a, 1, 0) + score(`결과 <b>없음</b>`), text: `남은 칸이 없습니다. ${log.length}번 만에 ${josa(x, "이", "가")} 없다고 판단했습니다.` });
  return frames;
}

// 2. 정렬되지 않으면
const MESSY = [21, 3, 47, 12, 34, 8, 55];
function messyFrames(key) {
  if (key === "sorted") {
    const a = [...MESSY].sort((p, q) => p - q), frames = halfFrames(8, a, "먼저 작은 것부터 정렬했습니다. 이제 8을 찾아보겠습니다."), at = search(a, 8).at;
    frames.at(-1).text += ` 다만 8은 원래 ${MESSY.indexOf(8)}번 칸에 있었는데 정렬한 뒤에는 ${at}번입니다. 원래 자리가 필요하면 함께 적어 두어야 합니다.`;
    return frames;
  }
  const x = Number(key), frames = halfFrames(x, MESSY, `정렬하지 않은 배열에서 ${josa(x, "을", "를")} 찾습니다. ${josa(x, "은", "는")} ${MESSY.indexOf(x)}번 칸에 있습니다.`), last = frames.at(-1);
  if (search(MESSY, x).at < 0) {
    last.html = strip("배열", MESSY, 1, 0, { [MESSY.indexOf(x)]: "bad" }) + score("결과 <b>있는데 못 찾음</b>");
    last.text = `${josa(x, "이", "가")} 있는 쪽을 버렸습니다. 큰 값이 모두 오른쪽에 있다는 약속이 없으면 버려도 되는 쪽을 알 수 없습니다.`;
  } else last.text += " 하지만 우연히 가운데에 있었을 뿐입니다. 정렬되지 않은 배열에서는 결과를 믿을 수 없습니다.";
  return frames;
}

// 3. 경계 찾기. ok 가 처음으로 참이 되는 자리를 찾는다
function firstTrue(lo, hi, ok) {
  const log = [];
  while (lo < hi) {
    const mid = half(lo, hi), yes = ok(mid);
    log.push({ lo, hi, mid, yes });
    if (yes) hi = mid; else lo = mid + 1;
  }
  return { at: lo, log };
}
// 한 번 본 뒤에 답이 있을 범위
const span = (e) => { const lo = e.yes ? e.lo : e.mid + 1, hi = e.yes ? e.mid : e.hi; return lo === hi ? `${lo}` : `${lo}~${hi}`; };
const TWINS = [2, 5, 5, 5, 7, 7, 9, 11];
const EDGES = { first: [5, "5 이상인", (v) => v >= 5], after: [5, "5보다 큰", (v) => v > 5], none: [6, "6 이상인", (v) => v >= 6] };
function edgeFrames(key) {
  const [x, name, ok] = EDGES[key], n = TWINS.length, { at, log } = firstTrue(0, n, (i) => ok(TWINS[i])), found = search(TWINS, x).at;
  const end = { first: `5가 처음 나오는 자리는 ${at}번입니다.`, after: `5보다 큰 값은 ${at}번부터입니다. 5가 처음 나오는 ${firstTrue(0, n, (i) => TWINS[i] >= 5).at}번을 빼면 5는 모두 ${at - firstTrue(0, n, (i) => TWINS[i] >= 5).at}개입니다.`, none: `${at}번 칸의 값은 ${TWINS[at]}이니 6은 없습니다. 대신 6을 끼워 넣을 자리가 ${at}번이라는 것을 알았습니다.` }[key];
  return [{ html: strip("배열", TWINS, 0, n - 1), text: `${key === "none" ? "6은 이 배열에 없습니다." : `그냥 찾으면 5 가운데 ${found}번 칸의 것이 나옵니다.`} ${name} 값이 처음 나오는 자리를 찾겠습니다.` },
    ...log.map((e, k) => ({ label: `${e.mid}번 칸 보기`, html: strip("배열", TWINS, e.lo, e.hi - 1, { [e.mid]: e.yes ? "good" : "on" }) + score(`답이 있을 자리 <b>${span(e)}번</b>`),
      text: e.yes ? `${josa(TWINS[e.mid], "은", "는")} ${name} 값입니다. 이 칸이 답일 수도 있으니 남겨 두고 오른쪽을 버립니다.` : `${josa(TWINS[e.mid], "은", "는")} ${name} 값이 아닙니다. 이 칸까지 모두 버립니다.` })),
    { label: "자리 확인", html: strip("배열", TWINS, 0, n - 1, { [at]: "good" }) + score(`찾은 자리 <b>${at}번</b>`), text: `자리가 하나만 남아 끝났습니다. ${end}` }];
}

// 4. 경계를 잘못 쓰면. 여섯 번이 넘으면 끝나지 않는 것으로 본다
const FOUR = [10, 20, 30, 40];
const LOOPS = { right: ["lo <= hi", "mid + 1"], stuck: ["lo <= hi", "mid"], early: ["lo < hi", "mid + 1"] };
function runLoop(key, a = FOUR, x = 40) {
  const log = [];
  for (let lo = 0, hi = a.length - 1; key === "early" ? lo < hi : lo <= hi;) {
    const mid = half(lo, hi), same = log.length && log.at(-1).lo === lo && log.at(-1).hi === hi;
    log.push({ lo, hi, mid });
    if (a[mid] === x) return { end: "found", log };
    if (same) return { end: "stuck", log };
    if (a[mid] < x) lo = key === "stuck" ? mid : mid + 1; else hi = mid - 1;
  }
  return { end: "missed", log };
}
function loopFrames(key) {
  const [cond, next] = LOOPS[key], { end, log } = runLoop(key);
  const lines = [`while (${cond.replace("<", "&lt;")}) {`, "&nbsp;&nbsp;mid = lo + (hi - lo) / 2", "&nbsp;&nbsp;if (a[mid] == x) return mid", `&nbsp;&nbsp;if (a[mid] &lt; x) lo = ${next}`, "&nbsp;&nbsp;else hi = mid - 1", "}"];
  const wrong = { right: -1, stuck: 3, early: 0 }[key];
  return [{ html: code(lines, wrong) + strip("배열", FOUR, 0, 3), text: { right: "네 칸에서 마지막 값 40을 찾습니다.", stuck: "lo를 mid + 1이 아니라 mid로 옮겼습니다. 40을 찾아보겠습니다.", early: "반복 조건에서 등호를 뺐습니다. 40을 찾아보겠습니다." }[key] },
    ...log.map((e, k) => { const last = k === log.length - 1; return { label: `${k + 1}번째 반복`, html: code(lines, FOUR[e.mid] === 40 ? 2 : 3) + strip("배열", FOUR, e.lo, e.hi, { [e.mid]: last && end === "found" ? "good" : last && end === "stuck" ? "bad" : "on" }) + score(`lo <b>${e.lo}</b> · mid <b>${e.mid}</b> · hi <b>${e.hi}</b>`),
      text: last && end === "found" ? "40을 찾아 끝났습니다." : last && end === "stuck" ? "앞 반복과 lo와 hi가 똑같습니다. 범위가 더는 줄지 않아 영원히 끝나지 않습니다." : `${FOUR[e.mid]}은 40보다 작으니 이제 lo는 ${key === "stuck" ? e.mid : e.mid + 1}입니다.` }; }),
    ...(end === "missed" ? [{ label: "반복 조건 확인", html: code(lines, 0) + strip("배열", FOUR, 3, 3, { 3: "bad" }) + score("결과 <b>있는데 못 찾음</b>"), text: "lo와 hi가 모두 3이라 반복이 끝났습니다. 아직 보지 않은 칸이 하나 남아 있었습니다." }] : [])];
}

// 5. 답을 이분 탐색하기. 상자를 순서대로 실을 때 한 번에 실을 무게의 가장 작은 값
const BOXES = [4, 7, 2, 6, 5, 3];
function trips(cap) {
  const out = [[]];
  let sum = 0;
  for (const b of BOXES) { if (sum + b > cap) { out.push([]); sum = 0; } out.at(-1).push(b); sum += b; }
  return out;
}
const loadRange = [Math.max(...BOXES), BOXES.reduce((a, b) => a + b)];
const least = (limit) => firstTrue(...loadRange, (cap) => trips(cap).length <= limit);
function loadFrames(limit) {
  const { at, log } = least(limit), [lo, hi] = loadRange;
  const view = (cap, cls) => groups(trips(cap).map((t, i) => group(`${i + 1}번째`, cells(t.map((b) => cell(b, cls))))));
  return [{ html: group("상자의 무게", cells(BOXES.map((b) => cell(b)))) + score(`답이 있을 범위 <b>${lo}~${hi}</b>`), text: `상자를 순서대로 ${limit}번 안에 나르려고 합니다. 한 번에 실을 수 있는 무게가 적어도 얼마여야 할까요? 가장 무거운 상자가 ${lo}, 모두 더하면 ${hi}이니 답은 그 사이에 있습니다.` },
    ...log.map((e) => ({ label: `${e.mid}까지 싣기`, html: view(e.mid, e.yes ? "good" : "bad") + score(`답이 있을 범위 <b>${span(e)}</b>`),
      text: e.yes ? `한 번에 ${e.mid}까지 실으면 ${trips(e.mid).length}번에 끝납니다. 됩니다. 더 작은 무게로도 되는지 봅니다.` : `한 번에 ${e.mid}까지 실으면 ${trips(e.mid).length}번이나 걸립니다. 안 됩니다. 이보다 작은 무게도 모두 안 됩니다.` })),
    { label: "답 확인", html: view(at, "good") + score(`가장 작은 무게 <b>${at}</b>`), text: `${josa(at, "이", "가")} 답입니다. 후보 ${hi - lo + 1}개 가운데 ${log.length}개만 해 보고 찾았습니다.` }];
}

// 6. 직접 세기
const looks = (n) => { let c = 0; for (let lo = 0, hi = n - 1; lo <= hi; c++) lo = half(lo, hi) + 1; return c; };
const SIZES = [10, 1000, 1000000, 1000000000];
function sizeFrames() {
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>값의 개수</th><th>훑기</th><th>이분 탐색</th></tr>${SIZES.map((n, i) => `<tr><th>${num(n)}</th><td>${i < k ? num(n) : "-"}</td><td class="${i < k ? "on" : ""}">${i < k ? looks(n) : "-"}</td></tr>`).join("")}</table></div>`;
  return [{ html: table(0), text: "가장 늦게 찾는 경우에 칸을 몇 번 보는지 셉니다. 찾는 값이 맨 끝에 있을 때입니다." },
    ...SIZES.map((n, i) => ({ label: `${num(n)}개 세기`, html: table(i + 1), text: i === 0 ? `훑으면 ${n}번, 절반씩 버리면 ${looks(n)}번입니다. 개수가 적으면 차이가 작습니다.` : `값은 ${num(n / SIZES[i - 1])}배가 됐는데 이분 탐색은 ${looks(n) - looks(SIZES[i - 1])}번 늘었습니다.` }))];
}
function mixed(n) {
  let s = 7;
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 정렬에 든 견준 횟수와, 값 하나를 찾을 때 평균으로 본 칸 수
function prices(n = 1000) {
  let sort = 0, scan = 0, find = 0;
  const list = mixed(n);
  const go = (a) => { if (a.length < 2) return a; const m = a.length >> 1, l = go(a.slice(0, m)), r = go(a.slice(m)), out = []; let i = 0, j = 0; while (i < l.length && j < r.length) { sort++; out.push(l[i] <= r[j] ? l[i++] : r[j++]); } return [...out, ...l.slice(i), ...r.slice(j)]; };
  const sorted = go(list);
  for (const x of list) { scan += list.indexOf(x) + 1; find += search(sorted, x).log.length; }
  return { sort, scan: scan / n, find: find / n, even: Math.ceil(sort / (scan / n - find / n)) };
}
function priceFrames() {
  const p = prices(), times = [1, 10, 100, 1000], cost = (q) => [Math.round(q * p.scan), Math.round(p.sort + q * p.find)];
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th>찾는 횟수</th><th>매번 훑기</th><th>정렬하고 이분 탐색</th></tr>${times.map((q, i) => { const [a, b] = cost(q); return `<tr><th>${num(q)}번</th><td class="${i < k && a < b ? "on" : ""}">${i < k ? num(a) : "-"}</td><td class="${i < k && b < a ? "on" : ""}">${i < k ? num(b) : "-"}</td></tr>`; }).join("")}</table></div>`;
  return [{ html: table(0), text: "정렬되지 않은 값 1,000개가 있습니다. 병합 정렬로 정렬하는 데 견준 횟수까지 더해 셉니다." },
    ...times.map((q, i) => { const [a, b] = cost(q); return { label: `${num(q)}번 찾기`, html: table(i + 1), text: a < b ? `정렬에만 ${num(p.sort)}번이 듭니다. ${q === 1 ? "한 번만 찾는다면" : `${q}번 찾을 때도`} 그냥 훑는 편이 적습니다.` : i === times.length - 1 ? `정렬은 한 번만 하면 되니 많이 찾을수록 차이가 커집니다. ${p.even}번 이상 찾는다면 정렬해 두는 쪽이 유리합니다.` : `이제 정렬해 두는 쪽이 적습니다. 정렬에 든 횟수를 여러 번 찾으며 돌려받았습니다.` }; })];
}

const BINARY_SEARCH = [
{ name: "절반씩 버리기",
  head: "가운데를 한 번 보면 절반을 버릴 수 있다",
  sub: "1부터 100 사이의 수를 맞힐 때 50부터 물어보는 것과 같습니다. 크다, 작다만 알아도 후보가 절반으로 줄어듭니다.",
  show: () => choose([["40 찾기", 40], ["8 찾기", 8], ["30 찾기", 30]], (x) => play(halfFrames(x))),
  items: [
    ["걸리는 시간", `<p>N개를 계속 절반으로 나누면 log₂N번쯤 만에 하나가 남습니다. 그래서 O(log N)입니다. 하나씩 훑으면 O(N)입니다.</p>`],
    ["세 가지를 되풀이한다", `<ol><li>남은 범위의 가운데를 봅니다.</li><li>찾는 값이면 끝냅니다.</li><li>아니면 찾는 값이 있을 수 없는 쪽을 버립니다.</li></ol><p>범위가 비면 없는 값입니다.</p>`],
    ["번호로 바로 갈 수 있어야 한다", `<p>가운데를 바로 볼 수 있는 배열이라야 빠릅니다. 연결 리스트는 가운데까지 하나씩 따라가야 해서 정렬돼 있어도 이점이 거의 없습니다.</p>`],
  ],
  sum: "이분 탐색은 가운데를 보고 답이 없는 절반을 버리기를 되풀이한다" },

{ name: "정렬되지 않으면",
  head: "순서가 없으면 어느 쪽을 버릴지 알 수 없다",
  sub: "사전에서 단어를 찾을 수 있는 것은 가나다순이기 때문입니다. 순서가 뒤섞인 배열에서 똑같이 해 보세요.",
  show: () => choose([["8 찾기", "8"], ["12 찾기", "12"], ["정렬한 뒤 8 찾기", "sorted"]], (k) => play(messyFrames(k))),
  items: [
    ["오류가 나지 않아서 더 위험하다", `<p>정렬하지 않은 배열을 넣어도 프로그램은 멈추지 않습니다. 있는 값을 없다고 답할 뿐입니다. 어떤 값은 우연히 찾기도 해서 알아채기 어렵습니다.</p>`],
    ["정렬 기준도 같아야 한다", `<p>이름순으로 정렬한 명단에서 나이로 이분 탐색을 하면 안 됩니다. 정렬한 기준과 찾는 기준이 같아야 합니다.</p>`],
  ],
  sum: "이분 탐색은 찾는 기준으로 정렬된 배열에서만 맞는 답을 낸다" },

{ name: "같은 값이 여럿이면",
  head: "처음 나오는 자리를 찾으려면 찾아도 멈추지 않는다",
  sub: "같은 값이 여럿이면 어느 것이 나올지 정해져 있지 않습니다. 조건에 맞는 첫 자리를 찾도록 바꾸면 분명해집니다.",
  show: () => choose([["5가 시작하는 자리", "first"], ["5가 끝난 다음 자리", "after"], ["없는 값 6", "none"]], (k) => play(edgeFrames(k))),
  items: [
    ["두 자리의 이름", `<p>찾는 값 이상이 처음 나오는 자리를 lower bound, 찾는 값보다 큰 값이 처음 나오는 자리를 upper bound라고 합니다. 두 자리를 빼면 그 값의 개수입니다.</p>`],
    ["코드", `<pre>int lo = 0, hi = a.length;
while (lo &lt; hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] &gt;= x) hi = mid;
    else lo = mid + 1;
}
return lo;</pre><p><code>hi</code>가 배열 길이에서 시작합니다. 맞는 값이 하나도 없으면 답이 맨 끝의 다음 자리이기 때문입니다.</p>`],
    ["자바의 binarySearch", `<p><code>Arrays.binarySearch</code>는 같은 값이 여럿일 때 어느 것을 찾을지 보장하지 않습니다. 없는 값이면 끼워 넣을 자리를 p라고 할 때 -p - 1을 돌려줍니다.</p>`],
  ],
  sum: "조건에 맞는 첫 자리를 찾으면 같은 값의 시작과 끝, 끼워 넣을 자리를 모두 알 수 있다" },

{ name: "경계를 잘못 쓰면",
  head: "한 글자 차이로 끝나지 않거나 하나를 빠뜨린다",
  sub: "이분 탐색은 짧지만 틀리기 쉽습니다. 범위가 매번 줄어드는지, 마지막 한 칸까지 보는지 따라가 보세요.",
  show: () => choose([["맞는 코드", "right"], ["lo = mid", "stuck"], ["lo < hi", "early"]], (k) => play(loopFrames(k))),
  items: [
    ["짝을 맞춘다", `<div class="scroll"><table class="mx"><tr><th>hi의 뜻</th><th>반복 조건</th><th>버릴 때</th></tr><tr><td>마지막 칸</td><td style="white-space:nowrap"><code>lo &lt;= hi</code></td><td style="white-space:nowrap"><code>hi = mid - 1</code></td></tr><tr><td>마지막 다음 칸</td><td style="white-space:nowrap"><code>lo &lt; hi</code></td><td style="white-space:nowrap"><code>hi = mid</code></td></tr></table></div><p>둘 다 맞는 방법입니다. 한 코드 안에서 섞으면 틀립니다.</p>`],
    ["가운데를 구할 때 넘칠 수 있다", `<p><code>(lo + hi) / 2</code>는 두 값을 더한 결과가 int의 최댓값인 약 21억을 넘으면 음수가 됩니다. 배열이 10억 칸을 넘을 때 생기는 일입니다. <code>lo + (hi - lo) / 2</code>로 쓰면 넘치지 않습니다.</p>`],
    ["작은 배열로 확인하기", `<p>칸이 0개, 1개, 2개인 배열에서 맨 앞, 맨 끝, 없는 값을 찾아보면 경계의 실수가 대부분 드러납니다.</p>`],
  ],
  sum: "범위의 뜻을 하나로 정하고, 반복할 때마다 범위가 줄어드는지 확인한다" },

{ name: "답을 이분 탐색하기",
  head: "되는지만 확인할 수 있으면 답도 절반씩 좁힌다",
  sub: "배열이 없어도 됩니다. 어느 값부터는 계속 되고 그 앞은 계속 안 된다면, 되기 시작하는 자리를 찾는 문제가 됩니다.",
  show: () => choose([["3번 안에", 3], ["2번 안에", 2], ["4번 안에", 4]], (k) => play(loadFrames(k))),
  items: [
    ["쓸 수 있는 조건", `<p>후보를 작은 것부터 늘어놓았을 때 "안 됨"이 이어지다가 "됨"으로 한 번만 바뀌어야 합니다. 실을 무게를 늘렸는데 나르는 횟수가 늘어나는 일은 없으니 이 문제는 조건에 맞습니다.</p>`],
    ["이름", `<p>이렇게 답의 범위에서 되는지 안 되는지를 물어 좁히는 방법을 파라메트릭 서치(parametric search)라고 합니다. "가장 작은 값의 최댓값", "가장 큰 값의 최솟값"을 묻는 문제에 자주 쓰입니다.</p>`],
    ["걸리는 시간", `<p>후보가 R개이고 한 번 확인하는 데 N이 들면 O(N log R)입니다. 후보가 10억 개여도 서른 번쯤 확인하면 됩니다.</p>`],
  ],
  sum: "안 됨과 됨이 한 번만 갈리는 문제는 답 자체를 이분 탐색할 수 있다" },

{ name: "직접 세기",
  head: "많이 찾을 때 정렬해 두는 값을 한다",
  sub: "값이 늘어날 때 본 횟수가 얼마나 늘어나는지, 정렬하는 수고까지 더하면 어떻게 되는지 직접 셉니다.",
  show: () => choose([["얼마나 빠를까", "size"], ["정렬까지 더하면", "price"]], (k) => play(k === "size" ? sizeFrames() : priceFrames())),
  items: [
    ["한 번만 찾는다면", `<p>정렬은 O(N log N)이라 한 번 훑는 O(N)보다 더 듭니다. 찾을 때마다 정렬부터 하는 코드는 그냥 훑는 것보다 느립니다. 정렬은 한 번만 하고 여러 번 찾아야 이득입니다.</p>`],
    ["값이 자주 바뀐다면", `<p>정렬된 배열에 값을 끼워 넣으려면 뒤의 값을 모두 밀어야 해서 O(N)입니다. 자주 넣고 지운다면 균형 잡힌 이진 탐색 트리가 낫습니다.</p>`],
    ["해시 테이블과 견주면", `<p>값이 있는지만 볼 때는 평균 O(1)인 해시 테이블이 더 빠릅니다. 이분 탐색은 "이 값보다 큰 것 가운데 가장 작은 것"이나 "이 범위에 몇 개"처럼 순서가 필요한 물음에 답할 수 있습니다.</p>`],
  ],
  sum: "이분 탐색은 정렬된 자료에서 여러 번 찾을 때 힘을 낸다" },
];
