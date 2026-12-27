// 정렬할 값은 0 이상의 정수이거나 { name, score }
const keyOf = (x) => x.score ?? x;
const row = (label, list, color = () => "", small = () => "") => group(label, cells(list.map((v, i) => cell(v ?? "·", color(v, i), small(v, i)))));

// 계수 정렬. key 로 0 ~ k-1 사이의 번호를 뽑아 센다. fromBack 이 거짓이면 앞에서부터 놓는다
function tally(list, k, key = keyOf) {
  const count = Array(k).fill(0);
  for (const x of list) count[key(x)]++;
  return count;
}
const addUp = (count) => { let sum = 0; return count.map((c) => (sum += c)); };
function counting(list, k, { key = keyOf, fromBack = true } = {}) {
  const ends = addUp(tally(list, k, key)), out = Array(list.length).fill(null), log = [];
  for (let n = 0; n < list.length; n++) {
    const i = fromBack ? list.length - 1 - n : n, x = list[i], at = --ends[key(x)];
    out[at] = x;
    if (list.length < 20) log.push({ i, x, at, out: [...out], ends: [...ends] });
  }
  return { out, log };
}

// 1. 세기만 하기
const FEW = [3, 1, 4, 1, 3, 0, 3], KINDS = 5;
function countFrames() {
  const count = Array(KINDS).fill(0), box = (now) => row("개수", [...count], (_, v) => (v === now ? "on" : ""), (_, v) => `값 ${v}`);
  const frames = [{ html: row("정렬할 값", FEW) + box(), text: "0부터 4까지의 값만 나옵니다. 값마다 칸을 하나씩 두고 몇 개인지 세겠습니다." }];
  FEW.forEach((v, i) => {
    count[v]++;
    frames.push({ label: `${v} 세기`, html: row("정렬할 값", FEW, (_, j) => (j < i ? "done" : j === i ? "on" : "")) + box(v), text: `${v}의 개수를 하나 늘려 ${count[v]}개입니다. 다른 값과는 견주지 않습니다.` });
  });
  const out = [];
  count.forEach((c, v) => {
    out.push(...Array(c).fill(v));
    frames.push({ label: `${v} 늘어놓기`, html: box(v) + row("정렬한 값", Array.from({ length: FEW.length }, (_, i) => out[i]), (x, i) => (i >= out.length ? "empty" : x === v ? "good" : "")),
      text: (c ? `${josa(v, "이", "가")} ${c}개라 ${c}번 적습니다.` : `${josa(v, "은", "는")} 0개라 적을 것이 없습니다.`) + (v === KINDS - 1 ? " 두 값을 한 번도 견주지 않고 정렬이 끝났습니다." : "") });
  });
  return frames;
}

// 2. 자리 정하기. 앞의 개수를 더하면 그 값이 끝나는 자리가 나온다
function placeFrames() {
  const count = tally(FEW, KINDS), ends = addUp(count);
  const view = (k) => row("개수", count, (_, v) => (v === k ? "on" : ""), (_, v) => `값 ${v}`) + row("여기까지의 합", ends.map((e, v) => (v <= k ? e : null)), (_, v) => (v === k ? "good" : v > k ? "empty" : ""), (_, v) => `값 ${v}`);
  return [{ html: view(-1), text: "개수를 앞에서부터 더해 가겠습니다. 그 값까지 모두 몇 칸이 필요한지 알 수 있습니다." },
    ...ends.map((e, v) => ({ label: `${v}까지 더하기`, html: view(v), text: v === 0 ? `0은 ${e}개입니다. 0번 칸을 씁니다.` : `${ends[v - 1]}에 ${v}의 개수 ${josa(count[v], "을", "를")} 더해 ${e}입니다. ${count[v] ? `${josa(v, "은", "는")} ${count[v] > 1 ? `${ends[v - 1]}번부터 ${e - 1}번까지의` : `${e - 1}번`} 칸을 씁니다.` : `${josa(v, "이", "가")} 없으니 합이 그대로입니다.`}` })),
    { label: "값마다 칸 나누기", html: row("결과의 칸", counting(FEW, KINDS).out, () => "good", (_, i) => `${i}번`), text: "값마다 쓸 칸이 정해졌습니다. 원래 값을 하나씩 자기 칸으로 옮기기만 하면 됩니다." }];
}

// 3. 뒤에서부터 놓기. 이름순으로 선 학생을 점수순으로 옮긴다
const CLASS = [["가", 2], ["나", 1], ["다", 2], ["라", 0], ["마", 1]].map(([name, points]) => ({ name, score: points }));
function stableFrames(fromBack) {
  const { log } = counting(CLASS, 3, { fromBack }), ends = addUp(tally(CLASS, 3));
  const view = (e, now, last) => group("이름순", cells(CLASS.map((x, i) => cell(x.name, i === now ? "on" : e && (fromBack ? i > now : i < now) ? "done" : "", `${x.score}점`))))
    + row("여기까지의 합", e ? e.ends : ends, (_, v) => (e && v === e.x.score ? "on" : ""), (_, v) => `${v}점`)
    + group("점수순", cells((e ? e.out : CLASS.map(() => null)).map((x, i) => cell(x ? x.name : "·", !x ? "empty" : last ? last(x) : i === e.at ? "good" : "", x ? `${x.score}점` : ""))));
  const out = log.at(-1).out, bad = out.filter((x) => out.some((y) => y.score === x.score && (out.indexOf(x) < out.indexOf(y)) !== (x.name < y.name) && x !== y));
  return [{ html: view(null, -1), text: `이름순으로 선 학생을 점수순으로 옮깁니다. ${fromBack ? "맨 뒤의 학생부터" : "맨 앞의 학생부터"} 옮겨 보겠습니다.` },
    ...log.map((e) => ({ label: `${e.x.name} 옮기기`, html: view(e, e.i), text: `${e.x.score}점의 합을 하나 줄이니 ${josa(e.at, "이", "가")} 됩니다. ${josa(e.x.name, "을", "를")} ${e.at}번 칸에 놓습니다.` })),
    { label: "같은 점수 확인", html: view(log.at(-1), -1, (x) => (bad.includes(x) ? "bad" : "good")), text: bad.length ? "같은 점수의 학생이 이름순과 거꾸로 섰습니다. 칸을 뒤에서부터 채우는데 학생은 앞에서부터 옮겼기 때문입니다." : "같은 점수의 학생이 이름순 그대로입니다. 칸도 학생도 뒤에서부터라 순서가 지켜집니다." }];
}

// 4. 값의 범위
const RANGES = { narrow: [3, 1, 4, 1, 3, 0, 3], wide: [3, 900, 41, 250, 7], far: [1003, 1001, 1004, 1001], minus: [-2, 3, 0, -1, 3] };
function rangeOf(list) { const min = Math.min(...list), max = Math.max(...list); return { min, max, plain: min < 0 ? null : max + 1, moved: max - min + 1 }; }
function rangeFrames(key) {
  const list = RANGES[key], r = rangeOf(list), num = (x) => (x ?? 0).toLocaleString("ko-KR"), out = counting(list, r.moved, { key: (v) => v - r.min }).out;
  const last = { narrow: `값 ${list.length}개에 칸 ${r.moved}개입니다. 이럴 때 계수 정렬이 가장 잘 맞습니다.`, wide: `값은 ${list.length}개뿐인데 칸이 ${num(r.moved)}개입니다. 거의 다 0인 칸을 만들고 훑느라 오히려 느려집니다.`, far: `칸이 ${num(r.plain)}개에서 ${r.moved}개로 줄었습니다. 중요한 것은 값의 크기가 아니라 가장 큰 값과 가장 작은 값의 차이입니다.`, minus: `가장 작은 ${josa(r.min, "이", "가")} 0번 칸에 갑니다. 음수도 이렇게 셀 수 있습니다.` }[key];
  return [{ html: row("정렬할 값", list), text: "값을 그대로 칸 번호로 쓰면 칸이 몇 개 필요한지 보겠습니다." },
    { label: "그대로 세면", html: row("정렬할 값", list, (v) => (v === (r.plain ? r.max : r.min) ? "bad" : "")) + score(r.plain ? `필요한 칸 <b>${num(r.plain)}개</b>` : "필요한 칸 <b>만들 수 없음</b>"), text: r.plain ? `가장 큰 값이 ${num(r.max)}이니 0번부터 ${num(r.max)}번까지 칸이 있어야 합니다.` : `${r.min}번 칸은 없습니다. 음수는 그대로 칸 번호가 될 수 없습니다.` },
    { label: "가장 작은 값 빼기", html: row("정렬할 값", list, () => "", (v) => `${num(v - r.min)}번`) + score(`필요한 칸 <b>${num(r.moved)}개</b>`), text: `모든 값에서 가장 작은 ${josa(num(r.min), "을", "를")} 빼 칸 번호로 씁니다. ${last}` },
    { label: "정렬하기", html: row("정렬한 값", out, () => "good"), text: "칸 번호 순서로 늘어놓고, 빼 두었던 값을 다시 더하면 원래 값입니다." }];
}

// 5. 자릿수로 나누기
const LONG = [53, 207, 8, 241, 75, 203], NAMES = ["일", "십", "백"];
const digit = (v, p) => Math.floor(v / 10 ** p) % 10;
const digitsOf = (list) => String(Math.max(...list)).length;
function radix(list, order = Array.from({ length: digitsOf(list) }, (_, p) => p)) {
  let now = [...list];
  const log = order.map((p) => { const from = now; now = counting(now, 10, { key: (v) => digit(v, p) }).out; return { p, from, out: now }; });
  return { out: now, log };
}
function radixFrames(low) {
  const { log, out } = radix(LONG, low ? [0, 1, 2] : [2, 1, 0]), right = out.every((v, i) => !i || out[i - 1] <= v);
  return [{ html: row("정렬할 값", LONG), text: `한 자리만 보면 0부터 9까지 열 가지뿐입니다. ${low ? "일의 자리부터 백의 자리로" : "백의 자리부터 일의 자리로"} 한 자리씩 정렬하겠습니다. 없는 자리는 0입니다.` },
    ...log.flatMap(({ p, from, out: next }, k) => [
      { label: `${NAMES[p]}의 자리로 나누기`, html: groups([...new Set(next.map((v) => digit(v, p)))].map((d) => row(`${d}`, from.filter((v) => digit(v, p) === d), () => "on"))), text: `${NAMES[p]}의 자리가 같은 값끼리 모읍니다. 모을 때는 지금 줄에 선 순서를 지킵니다.` },
      { label: "이어 붙이기", html: row("지금 순서", next, () => (k === 2 ? (right ? "good" : "bad") : ""), (v) => digit(v, p)), text: k < 2 ? (low ? `작은 숫자부터 이어 붙였습니다. 끝의 ${["한", "두"][k]} 자리만 보면 작은 것부터입니다.` : `작은 숫자부터 이어 붙였습니다. 그런데 다음 자리로 다시 나누면 이 순서가 흐트러집니다.`) : right ? "백의 자리가 같으면 앞에서 맞춘 순서가 남아 있습니다. 세 번 만에 정렬이 끝났습니다." : "마지막에 본 일의 자리가 순서를 정해 버렸습니다. 가장 중요한 자리는 마지막에 봐야 합니다." }])];
}

// 6. 직접 세기. 값을 견주거나 세거나 옮길 때, 개수를 더할 때마다 1
function numbers(n, below) {
  let s = 7;
  return Array.from({ length: n }, () => (s = (s * 48271) % 2147483647) % below);
}
function merge(list, work = { n: 0 }) {
  if (list.length < 2) return { out: list, work };
  const mid = list.length >> 1, a = merge(list.slice(0, mid), work).out, b = merge(list.slice(mid), work).out, out = [];
  for (let i = 0, j = 0; i < a.length || j < b.length; work.n++) {
    if (i < a.length && j < b.length) work.n++;
    out.push(j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++]);
  }
  return { out, work };
}
function costs(below, n = 1000) {
  const list = numbers(n, below), d = digitsOf(list);
  return { d, rows: [["계수 정렬", n + (below - 1) + n, below + n], ["기수 정렬", d * (n + 9 + n), 10 + n], ["병합 정렬", merge(list).work.n, n]] };
}
function costFrames(below) {
  const { d, rows } = costs(below), num = (x) => x.toLocaleString("ko-KR"), least = Math.min(...rows.map((r) => r[1]));
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th></th><th>한 일</th><th>더 쓴 칸</th></tr>${rows.map(([name, w, c], i) => `<tr><th>${name}</th><td class="${k === 3 && w === least ? "on" : ""}">${i < k ? num(w) : "-"}</td><td>${i < k ? num(c) : "-"}</td></tr>`).join("")}</table></div>`;
  const [a, b, c] = rows.map((r) => r[1]);
  return [{ html: table(0), text: `0부터 ${num(below - 1)} 사이의 값 1,000개를 정렬합니다. 값을 견주거나 세거나 옮길 때, 개수를 더할 때마다 1로 셉니다.` },
    { label: "계수 정렬 세기", html: table(1), text: `값을 세고 옮기는 데 2,000번, 칸을 차례로 더하는 데 ${num(below - 1)}번입니다.` },
    { label: "기수 정렬 세기", html: table(2), text: `가장 큰 값이 ${d}자리라 ${d}번 되풀이했습니다. ${b < a ? "세는 칸이 늘 10개라 계수 정렬보다 적습니다." : "범위가 좁을 때는 한 번에 세는 계수 정렬이 더 적습니다."}` },
    { label: "병합 정렬 세기", html: table(3), text: `병합 정렬은 값의 범위와 거의 상관이 없습니다. ${a < c ? "이 범위에서는 세는 쪽이 더 적게 일합니다." : `계수 정렬은 이제 병합 정렬의 ${Math.round(a / c)}배나 일합니다.`}` }];
}

const COUNTING_RADIX = [
{ name: "세기만 하기",
  head: "두 값을 견주지 않고 몇 개인지 세기만 한다",
  sub: "투표함을 열어 1번 몇 표, 2번 몇 표를 세는 것과 같습니다. 값의 종류가 적으면 세는 것만으로 정렬이 됩니다.",
  show: () => play(countFrames()),
  items: [
    ["계수 정렬", `<p>이렇게 값마다 개수를 세어 정렬하는 방법을 계수 정렬(counting sort)이라고 합니다. 값이 N개, 세는 칸이 K개면 O(N + K)입니다.</p>`],
    ["N log N보다 빠를 수 있는 까닭", `<p>두 값을 견주어 정렬하는 방법은 가장 나쁠 때 N log N에 비례하는 횟수보다 적게 견줄 수 없습니다. 계수 정렬은 값을 칸 번호로 바로 쓰고 견주지 않으니 이 한계에 걸리지 않습니다.</p>`],
    ["아무 값이나 되지는 않는다", `<p>값을 칸 번호로 바꿀 수 있어야 합니다. 점수나 나이처럼 범위가 정해진 정수에 잘 맞습니다.</p>`],
  ],
  sum: "값의 종류가 적은 정수는 개수만 세어도 정렬된다" },

{ name: "자리 정하기",
  head: "개수를 더해 가면 값마다 쓸 칸이 나온다",
  sub: "1반이 몇 명, 2반이 몇 명인지 알면 2반이 몇 번 자리부터 앉을지 정할 수 있습니다. 앞의 개수를 모두 더하면 됩니다.",
  show: () => play(placeFrames()),
  items: [
    ["왜 그냥 늘어놓지 않을까", `<p>숫자만 있다면 개수만큼 적으면 됩니다. 하지만 실제로는 "점수가 80점인 학생"처럼 값에 딸린 내용이 있습니다. 새로 적을 수 없고 원래 것을 옮겨야 하니 자리를 알아야 합니다.</p>`],
    ["누적합", `<p>앞에서부터 차례로 더한 값을 누적합이라고 합니다. 어떤 값까지의 누적합은 그 값이 끝나는 자리의 바로 다음 번호입니다.</p>`],
    ["메모리", `<p>세는 칸 K개와 결과를 담을 칸 N개가 필요해 O(N + K)입니다. 세는 칸만 셈하면 모자랍니다.</p>`],
  ],
  sum: "개수를 앞에서부터 더하면 값마다 놓일 칸이 정해진다" },

{ name: "뒤에서부터 놓기",
  head: "뒤에서부터 옮겨야 같은 값의 순서가 지켜진다",
  sub: "이름순으로 선 학생을 점수순으로 옮길 때, 어느 쪽부터 옮기는지에 따라 같은 점수의 순서가 달라집니다.",
  show: () => choose([["뒤에서부터", true], ["앞에서부터", false]], (k) => play(stableFrames(k))),
  items: [
    ["까닭", `<p>누적합은 값마다 마지막 자리를 알려 줍니다. 그래서 칸이 뒤에서부터 채워집니다. 원래 줄에서도 뒤의 것부터 옮겨야 앞뒤가 맞습니다.</p>`],
    ["앞에서부터 할 수도 있다", `<p>값마다 끝나는 자리 대신 시작하는 자리를 구해 두고, 하나 놓을 때마다 1씩 늘리면 앞에서부터 옮겨도 순서가 지켜집니다.</p>`],
    ["안정 정렬", `<p>값이 같을 때 원래 순서를 지키는 정렬을 안정 정렬이라고 합니다. 뒤에 나올 기수 정렬은 이 성질이 없으면 틀린 결과를 냅니다.</p>`],
    ["코드", `<pre>for (int i = arr.length - 1; i &gt;= 0; i--) {
    out[--ends[arr[i]]] = arr[i];
}</pre><p><code>ends</code>는 누적합입니다. 먼저 1을 줄이고 그 번호의 칸에 놓습니다.</p>`],
  ],
  sum: "마지막 자리를 구해 두었다면 뒤에서부터 옮겨야 안정 정렬이 된다" },

{ name: "값의 범위가 넓으면",
  head: "값이 몇 개인지보다 얼마나 퍼져 있는지가 문제다",
  sub: "손님이 다섯 명인데 방 번호가 900번까지 있으면 빈방을 도느라 하루가 갑니다. 네 가지 값으로 칸 수를 견줘 보세요.",
  show: () => choose([["좁은 범위", "narrow"], ["넓은 범위", "wide"], ["1000 근처", "far"], ["음수 섞임", "minus"]], (k) => play(rangeFrames(k))),
  items: [
    ["언제 쓰지 말아야 할까", `<p>K가 N보다 훨씬 크면 O(N + K)의 대부분이 K입니다. int 전체 범위라면 칸이 약 43억 개 필요해 쓸 수 없습니다.</p>`],
    ["가장 작은 값을 빼 두기", `<p>필요한 칸은 가장 큰 값에서 가장 작은 값을 빼고 1을 더한 만큼입니다. 시작하기 전에 배열을 한 번 훑어 두 값을 찾습니다.</p>`],
  ],
  sum: "계수 정렬은 가장 큰 값과 가장 작은 값의 차이가 작을 때 쓴다" },

{ name: "자릿수로 나누기",
  head: "일의 자리부터 한 자리씩 정렬하면 전체가 정렬된다",
  sub: "범위가 넓어도 한 자리에 올 수 있는 숫자는 열 가지뿐입니다. 자리마다 계수 정렬을 되풀이하는 방법을 기수 정렬(radix sort)이라고 합니다.",
  show: () => choose([["일의 자리부터", true], ["백의 자리부터", false]], (k) => play(radixFrames(k))),
  items: [
    ["왜 작은 자리부터일까", `<p>나중에 본 자리가 순서를 정하기 때문입니다. 가장 중요한 큰 자리를 마지막에 보고, 그 자리가 같으면 앞에서 맞춰 둔 순서가 남습니다. 그래서 자리마다 안정 정렬을 써야 합니다.</p>`],
    ["큰 자리부터 하는 방법도 있다", `<p>전체를 다시 섞지 않고, 큰 자리로 나눈 무리 안에서만 다음 자리를 정렬하면 됩니다. 앞의 몇 글자로 순서가 정해지는 문자열이라면 끝까지 보지 않아도 되지만, 무리를 따로 다뤄야 해서 더 복잡합니다.</p>`],
    ["걸리는 시간", `<p>자릿수가 D, 한 자리에 올 수 있는 숫자가 B가지면 O(D × (N + B))입니다. 십진수라면 B는 10입니다. 컴퓨터에서는 흔히 8비트씩 끊어 256가지로 나누어, int를 네 번 만에 정렬합니다.</p>`],
    ["실수와 음수", `<p>실수(소수점이 있는 수)는 안 된다고들 하지만, 저장된 비트를 정해진 규칙으로 바꾸면 정수처럼 정렬할 수 있습니다. 음수는 맨 앞의 부호 비트를 뒤집으면 순서가 맞습니다.</p>`],
  ],
  sum: "기수 정렬은 작은 자리부터 안정 정렬을 되풀이해 넓은 범위를 다룬다" },

{ name: "직접 세기",
  head: "값의 범위에 따라 유리한 방법이 바뀐다",
  sub: "값 1,000개를 세 방법으로 정렬하며 한 일을 직접 셉니다. 값의 범위를 바꿔 보세요.",
  show: () => choose([["0~99", 100], ["0~9,999", 10000], ["0~999,999", 1000000]], (k) => play(costFrames(k))),
  items: [
    ["한눈에 보기", `<div class="scroll"><table class="mx"><tr><th></th><th>시간</th><th>더 쓰는 자리</th><th>안정</th></tr><tr><td>계수</td><td>O(N + K)</td><td>O(N + K)</td><td>맞음</td></tr><tr><td>기수</td><td>O(D(N + B))</td><td>O(N + B)</td><td>맞음</td></tr><tr><td>병합</td><td>O(N log N)</td><td>O(N)</td><td>맞음</td></tr></table></div><p>K는 세는 칸 수, D는 자릿수, B는 한 자리에 올 수 있는 숫자의 가짓수입니다.</p>`],
    ["횟수가 적다고 늘 빠르지는 않다", `<p>계수 정렬과 기수 정렬은 값마다 멀리 떨어진 칸에 놓아 캐시에 잘 맞지 않을 수 있습니다. 그래서 실제 시간은 재 봐야 압니다.</p>`],
    ["그런데 왜 기본 정렬이 아닐까", `<p>값을 칸 번호나 자릿수로 바꿀 수 있을 때만 쓸 수 있기 때문입니다. 견주는 정렬은 무엇이 먼저인지만 알려 주면 어떤 자료든 정렬합니다. 그래서 라이브러리의 기본 정렬은 대개 견주는 방식입니다.</p>`],
  ],
  sum: "범위가 좁으면 계수 정렬, 넓어도 자릿수가 적으면 기수 정렬이 유리하다" },
];
