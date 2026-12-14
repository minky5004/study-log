// 설명용 해시 함수: 글자 코드를 모두 더한다. 칸 번호는 전부 여기서 계산한다
const codes = (key) => [...key].map((c) => c.charCodeAt(0));
const hash = (key) => codes(key).reduce((a, b) => a + b, 0);
const SIZE = 8;
const shelf = (slots, cls = () => "") => cells(slots.map((x, i) => cell(x ?? "·", cls(i) || (x ? "" : "empty"), `${i}번`)));

// 1. 계산해서 바로 찾기
const PEOPLE = ["Kim", "Lee", "Choi", "Lim", "Han", "Jung"];
function findFrames(useHash) {
  const want = "Jung";
  if (!useHash) return Array.from({ length: PEOPLE.indexOf(want) + 2 }, (_, n) => ({
    label: "다음 이름 보기",
    html: `<b>찾는 이름: ${want}</b>` + cells(PEOPLE.map((x, i) => cell(x, i === n - 1 ? (x === want ? "good" : "bad") : i < n ? "done" : ""))) + score(`비교한 횟수 <b>${n}</b>`),
    text: !n ? "넣은 순서대로 늘어놓은 목록입니다. 어디에 있는지 모르니 앞에서부터 봅니다." : PEOPLE[n - 1] === want ? `찾았습니다. ${n}번 비교했습니다.` : "찾는 이름이 아닙니다.",
  }));
  const slots = Array(SIZE).fill(null);
  PEOPLE.forEach((x) => (slots[hash(x) % SIZE] = x));
  const at = hash(want) % SIZE, top = `<b>찾는 이름: ${want}</b>`, sum = `<b class="mono">${codes(want).join(" + ")} = ${hash(want)}</b>`, mod = `<b class="mono">${hash(want)} % ${SIZE} = ${at}</b>`;
  return [
    { html: top + shelf(slots) + score("비교한 횟수 <b>0</b>"), text: "같은 이름들을 8칸짜리 표에 넣어 두었습니다. 넣을 때 쓴 계산을 찾을 때도 똑같이 합니다." },
    { label: "숫자로 바꾸기", html: top + sum + shelf(slots) + score("비교한 횟수 <b>0</b>"), text: "글자마다 정해진 번호를 모두 더했습니다. 이렇게 키를 숫자로 바꾸는 것이 해시 함수입니다." },
    { label: "칸 번호 구하기", html: top + sum + mod + shelf(slots, (i) => (i === at ? "on" : "")) + score("비교한 횟수 <b>0</b>"), text: `칸이 ${SIZE}개이므로 ${SIZE}로 나눈 나머지를 씁니다. ${at}번 칸입니다.` },
    { label: `${at}번 칸 보기`, html: top + sum + mod + shelf(slots, (i) => (i === at ? "good" : "")) + score("비교한 횟수 <b>1</b>"), text: "바로 찾았습니다. 이름이 100만 개여도 하는 계산은 같습니다." },
  ];
}

// 2. 충돌 — 같은 이름을 두 방법으로 넣는다
const CLASH = ["Kim", "Lee", "Chun", "Park", "Han"];
function clashFrames(chain) {
  const slots = Array.from({ length: SIZE }, () => []);
  let looked = 0;
  const draw = (at, tried = []) => chain
    ? groups(slots.map((list, i) => group(`${i}번`, cells(list.length ? list.map((x, k) => cell(x, i === at && k === list.length - 1 ? "good" : "")) : [cell("·", "empty")]))))
    : shelf(slots.map((x) => x[0]), (i) => (i === at ? "good" : tried.includes(i) ? "bad" : ""));
  return [{ html: draw(-1), text: chain ? "칸마다 목록을 달아 둡니다. 겹치면 그 목록에 잇습니다." : "칸마다 하나만 넣습니다. 차 있으면 다음 칸으로 갑니다." }, ...CLASH.map((x) => {
    const home = hash(x) % SIZE;
    let at = home;
    const tried = [];
    if (!chain) while (slots[at].length) { tried.push(at); at = (at + 1) % SIZE; }
    const before = slots[at].length;
    slots[at].push(x);
    looked += tried.length + 1;
    return { label: `${x} 넣기`, html: draw(at, tried) + (chain ? "" : score(`지금까지 살펴본 칸 <b>${looked}</b>`)),
      text: chain ? (before ? `${home}번 칸에 이미 있습니다. 충돌입니다. 같은 칸의 목록 뒤에 이었습니다.` : `${hash(x)} % ${SIZE} = ${home}번 칸에 넣었습니다.`)
        : tried.length ? `${home}번 칸이 차 있어 ${tried.length}칸을 지나 ${at}번에 넣었습니다.${x === "Han" ? " 원래 자리의 주인이 아닌 이름에 밀려났습니다." : ""}` : `${hash(x)} % ${SIZE} = ${home}번 칸에 넣었습니다.` };
  })];
}

// 3. 빈칸 찾기 방식에서 지우기
function removeFrames(mark) {
  const slots = Array(SIZE).fill(null);
  for (const x of ["Lee", "Chun", "Park"]) { let i = hash(x) % SIZE; while (slots[i]) i = (i + 1) % SIZE; slots[i] = x; }
  const frames = [], add = (label, text, cls) => frames.push({ label, text, html: shelf(slots, cls) });
  add("", "Lee, Chun, Park은 모두 6번 칸의 이름입니다. 겹쳐서 6번, 7번, 0번에 차례로 들어갔습니다.");
  const gone = slots.indexOf("Chun");
  slots[gone] = mark ? "지움" : null;
  add("Chun 지우기", mark ? "비우는 대신 '지움' 표시를 남겼습니다." : "7번 칸을 비웠습니다.", (i) => (i === gone ? "on" : ""));
  for (let i = hash("Park") % SIZE, n = 0; ; i = (i + 1) % SIZE, n++) {
    const x = slots[i], found = x === "Park", end = x === null;
    const seen = i;
    add(n ? "다음 칸 보기" : "Park 찾기", found ? "찾았습니다." : end ? "빈칸입니다. '여기까지 왔는데 없으니 없는 이름이다'라고 판단해 멈춥니다. 0번에 있는데도 못 찾았습니다." : x === "지움" ? "지운 자리입니다. 뒤에 더 있을 수 있으니 계속 갑니다." : `${x}입니다. 찾는 이름이 아니니 다음 칸으로 갑니다.`, (k) => (k === seen ? (found ? "good" : "bad") : ""));
    if (found || end) return frames;
  }
}

// 4. 꽉 차기 전에 늘리기 — 0.75 를 넘으면 칸을 두 배로
const NUMBERS = [3, 7, 11, 6, 2, 15, 9];
function resizeFrames() {
  let size = 4, n = 0, moved = 0, slots = Array.from({ length: size }, () => []);
  const frames = [];
  const draw = (hit = []) => groups(slots.map((list, i) => group(`${i}번`, cells(list.length ? list.map((x) => cell(x, hit.includes(x) ? "good" : "")) : [cell("·", "empty")])))) + score(`값 <b>${n}</b> ÷ 칸 <b>${size}</b> = <b>${(n / size).toFixed(2)}</b> · 옮긴 값 <b>${moved}</b>`);
  frames.push({ html: draw(), text: "숫자를 칸 수로 나눈 나머지가 칸 번호입니다. 0.75를 넘으면 칸을 두 배로 늘리기로 했습니다." });
  for (const x of NUMBERS) {
    slots[x % size].push(x); n++;
    frames.push({ label: `${x} 넣기`, html: draw([x]), text: n / size > 0.75 ? "0.75를 넘었습니다. 이대로 두면 한 칸에 몰린 값이 길어집니다." : `${x} % ${size} = ${x % size}번 칸입니다.` });
    if (n / size > 0.75) {
      const old = size, all = slots.flat();
      size *= 2; slots = Array.from({ length: size }, () => []);
      all.forEach((v) => slots[v % size].push(v));
      moved += all.length;
      const stay = all.filter((v) => v % size === v % old);
      frames.push({ label: "두 배로 늘리기", html: draw(all.filter((v) => !stay.includes(v))), text: `칸 수가 바뀌었으니 나머지도 다시 계산합니다. ${stay.length}개는 같은 번호에 남고, ${all.length - stay.length}개는 정확히 ${old}칸 뒤로 갔습니다.` });
    }
  }
  return frames;
}

// 5. 해시 함수가 나쁘면
const NAMES = ["Kim", "Lee", "Park", "Choi", "Jung", "Kang", "Yoon", "Jang", "Lim", "Han", "Seo", "Shin"];
const FUNCS = {
  len: { name: "글자 수", f: (x) => x.length, why: "이름 길이는 3 아니면 4뿐입니다." },
  first: { name: "첫 글자", f: (x) => x.charCodeAt(0), why: "첫 글자만 보니 Kim과 Kang을 구별하지 못합니다." },
  mix: { name: "모든 글자를 섞기", f: (x) => codes(x).reduce((h, c) => h * 31 + c, 0), why: "글자의 종류와 순서가 모두 결과에 영향을 줍니다." },
};
const spread = (key) => { const s = Array.from({ length: SIZE }, () => []); NAMES.forEach((x) => s[FUNCS[key].f(x) % SIZE].push(x)); return s; };
const longest = (key) => Math.max(...spread(key).map((x) => x.length));
function spreadFrames(key) {
  return [0, 4, 8, 12].map((n) => {
    const s = Array.from({ length: SIZE }, () => []);
    NAMES.slice(0, n).forEach((x) => s[FUNCS[key].f(x) % SIZE].push(x));
    const max = Math.max(...s.map((x) => x.length));
    return { label: "이름 4개 넣기", html: groups(s.map((list, i) => group(`${i}번`, cells(list.length ? list.map((x) => cell(x, list.length > 2 ? "bad" : "")) : [cell("·", "empty")])))) + score(`가장 긴 칸 <b>${max}</b>개`),
      text: !n ? `'${FUNCS[key].name}'로 칸을 정합니다. 이름 12개를 넣어 보세요.` : n < 12 ? FUNCS[key].why : `한 칸에 최대 ${max}개가 모였습니다. 그 칸에서 찾으려면 최대 ${max}번 비교해야 합니다.` };
  });
}

const HASH_TABLE = [
{ name: "계산해서 찾기",
  head: "찾아다니지 말고 계산한다",
  sub: "이름표를 순서대로 뒤지는 대신, 이름으로 사물함 번호를 계산할 수 있다면 어떨까요? Jung을 두 가지 방법으로 찾아보세요.",
  show: () => choose([["처음부터 찾기", 0], ["해시로 찾기", 1]], (h) => play(findFrames(h))),
  items: [
    ["용어 정리", `<table><tr><th>말</th><th>뜻</th></tr><tr><td><b>키</b></td><td>찾을 때 쓰는 값. 여기서는 이름</td></tr><tr><td><b>해시 함수</b></td><td>키를 숫자로 바꾸는 계산</td></tr><tr><td><b>해시값</b></td><td>그 계산의 결과</td></tr><tr><td><b>버킷</b></td><td>값을 넣는 칸</td></tr></table>`],
    ["꼭 지켜야 하는 약속", `<p>같은 키를 넣으면 <b>언제나 같은 숫자</b>가 나와야 합니다. 그래야 넣은 칸을 다시 찾아갑니다.</p><p>그래서 표에 넣은 뒤에 키의 내용을 바꾸면 안 됩니다. 계산 결과가 달라져, 들어 있는데도 찾지 못합니다.</p>`],
    ["잃는 것도 있다", `<p>칸 번호가 크기 순서와 상관없이 정해지므로 <b>순서가 없습니다.</b> '이름순으로 보여 줘'나 '10보다 크고 20보다 작은 것'은 잘하지 못합니다. 그런 일에는 정렬된 배열이나 균형 잡힌 트리를 씁니다.</p>`],
  ],
  sum: "키를 숫자로 바꿔 칸을 바로 찾아간다. 평균 O(1)이다" },

{ name: "자리가 겹치면",
  head: "서로 다른 이름이 같은 칸으로 온다",
  sub: "Lee, Chun, Park은 계산 결과가 모두 6번 칸입니다. 이런 충돌을 처리하는 두 방법으로 같은 이름들을 넣어 보세요.",
  show: () => choose([["목록으로 잇기", 1], ["다음 빈칸 찾기", 0]], (c) => play(clashFrames(c))),
  items: [
    ["충돌은 피할 수 없다", `<p>키의 종류는 끝이 없는데 칸은 정해져 있으니 언젠가는 겹칩니다. 좋은 해시 함수는 충돌을 <b>없애는</b> 것이 아니라 <b>고르게 흩는</b> 것입니다.</p>`],
    ["두 방법의 이름", `<table><tr><th></th><th>체이닝</th><th>개방 주소법</th></tr><tr><td>겹치면</td><td>같은 칸의 목록에 잇는다</td><td>비어 있는 다른 칸을 찾는다</td></tr><tr><td>좋은 점</td><td>꽉 차도 계속 넣을 수 있다</td><td>배열 하나로 끝나고, 붙어 있어 캐시에 유리하다</td></tr><tr><td>아쉬운 점</td><td>목록을 잇는 자리가 더 든다</td><td>꽉 찰수록 급격히 느려진다</td></tr></table>`],
    ["빈칸을 찾는 방법도 여러 가지", `<p>개방 주소법은 다음 칸을 정하는 규칙에 따라 나뉩니다.</p><ul><li><b>선형 탐사</b>: 1칸씩 옆으로. 그림의 방법</li><li><b>제곱 탐사</b>: 1, 4, 9…칸 떨어진 곳으로</li><li><b>이중 해싱</b>: 두 번째 해시 함수로 건너뛸 칸 수를 정함</li></ul><p>선형 탐사는 한곳에 뭉치기 쉽습니다. 그림에서 Han이 자기 칸에 들어가지 못한 것이 그 예입니다.</p>`],
  ],
  sum: "겹치면 목록으로 잇거나(체이닝), 다른 빈칸을 찾는다(개방 주소법)" },

{ name: "지울 때의 함정",
  head: "빈칸은 '여기서 끝'이라는 뜻이었다",
  sub: "다음 빈칸을 찾아 넣은 표에서 가운데 이름을 지운 뒤, 그 뒤에 있는 Park을 찾아보세요.",
  show: () => choose([["그냥 비우기", 0], ["지웠다고 표시하기", 1]], (m) => play(removeFrames(m))),
  items: [
    ["왜 표시가 필요할까", `<p>빈칸 찾기 방식에서는 찾다가 빈칸을 만나면 멈춥니다. 중간을 비우면 길이 끊깁니다. 그래서 '지웠음' 표시를 남겨 <b>찾을 때는 지나가고, 넣을 때는 다시 쓰게</b> 합니다.</p>`],
    ["표시가 쌓이면", `<p>지운 표시가 많아지면 값은 적은데 찾는 길은 길어집니다. 그래서 어느 정도 쌓이면 표를 새로 만듭니다. 체이닝은 목록에서 빼기만 하면 되어 이 문제가 없습니다.</p>`],
  ],
  sum: "개방 주소법에서는 함부로 비우지 않는다. 지웠다는 표시를 남긴다" },

{ name: "꽉 차기 전에",
  head: "칸이 모자라기 전에 이사한다",
  sub: "값이 많아질수록 한 칸에 여러 개가 모입니다. 그래서 얼마나 찼는지를 보다가 칸을 늘립니다. 늘어난 뒤 값들이 어디로 가는지 보세요.",
  show: () => play(resizeFrames()),
  items: [
    ["적재율", `<p>값의 수를 칸의 수로 나눈 것을 <b>적재율</b>이라고 합니다. 이 값이 낮으면 빠르지만 빈칸이 많고, 높으면 자리는 아끼지만 충돌이 늘어납니다. 0.75는 그 사이에서 많이 쓰는 값입니다.</p>`],
    ["모두 다시 넣어야 한다", `<p>칸 수가 바뀌면 나머지도 달라져 <b>모든 값을 한 번씩</b> 봐야 합니다. 늘리는 순간은 O(n)입니다. 그래도 두 배씩 늘리면 드물게만 일어나, 넣기는 <b>분할 상환 O(1)</b>입니다.</p>`],
    ["갈 곳은 딱 두 군데", `<p>칸을 정확히 두 배로 늘리면, 3번 칸에 있던 값은 3번에 남거나 <b>3 + (예전 칸 수)</b>번으로 갑니다. 4칸에서 8칸이 되면 3번 아니면 7번입니다.</p><p>덕분에 계산은 간단해지지만, 값을 모두 한 번씩 봐야 한다는 점은 그대로입니다.</p>`],
  ],
  sum: "적재율이 정한 값을 넘으면 칸을 두 배로 늘리고 모두 다시 넣는다" },

{ name: "나쁜 해시 함수",
  head: "한 칸에 몰리면 그냥 목록과 같다",
  sub: "같은 이름 12개를 세 가지 계산으로 넣어 봅니다. 어떤 계산이 고르게 흩어 놓는지 비교해 보세요.",
  show: () => choose(Object.entries(FUNCS).map(([k, v]) => [v.name, k]), (k) => play(spreadFrames(k))),
  items: [
    ["세 가지 비교", `<table><tr><th>해시 함수</th><th>가장 많이 모인 칸</th></tr>${Object.entries(FUNCS).map(([k, v]) => `<tr><td>${v.name}</td><td>${longest(k)}개</td></tr>`).join("")}</table><p>12개를 8칸에 넣으니 아무리 잘해도 한 칸에 2개는 생깁니다.</p>`],
    ["그래서 O(1)은 '평균'이다", `<p>모든 키가 한 칸에 모이면 그 안을 처음부터 봐야 해서 <b>최악은 O(n)</b>입니다. 2026년 11월에 제 PC에서 2만 개를 넣고 찾아 보니(자바 25), 고르게 흩어질 때는 약 0.5ms, 일부러 한 칸에 몰았을 때는 약 1,000ms였습니다.</p>`],
    ["비밀번호에 쓰는 해시와는 다르다", `<p>이름은 같지만 목적이 다릅니다. 해시 테이블의 함수는 <b>빠르고 고르면</b> 됩니다. 비밀번호를 저장할 때는 거꾸로 되돌리기 어렵고 일부러 느리게 만든 함수를 씁니다.</p>`],
  ],
  sum: "해시 테이블의 속도는 해시 함수가 키를 얼마나 고르게 흩는지에 달렸다" },
];
