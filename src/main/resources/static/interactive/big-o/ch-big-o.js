// 일의 수는 모두 실제로 세거나 계산한 값이다
const num = (n) => Math.round(n).toLocaleString("ko-KR");

// 1. 입력이 두 배가 되면
const GROW = {
  "O(1)": { f: () => 1, ex: "첫 번째 값 꺼내기" },
  "O(log n)": { f: (n) => Math.log2(n), ex: "반씩 버리며 찾기" },
  "O(n)": { f: (n) => n, ex: "처음부터 끝까지 보기" },
  "O(n log n)": { f: (n) => n * Math.log2(n), ex: "반씩 나눠서 정렬하기" },
  "O(n²)": { f: (n) => n * n, ex: "모든 값을 모든 값과 견주기" },
};
function growFrames(key) {
  const { f, ex } = GROW[key], sizes = [16, 32, 64, 128, 256];
  return sizes.map((n, i) => {
    const times = i ? f(n) / f(sizes[i - 1]) : 0;
    return {
      label: `입력을 ${n}개로`,
      html: `<b>${key} — ${ex}</b><div class="scroll"><table class="mx"><tr><th>입력 n</th><th>일의 수</th><th>앞보다</th></tr>${sizes.slice(0, i + 1).map((m, k) =>
        `<tr><td>${m}</td><td class="${k === i ? "on" : ""}">${num(f(m))}</td><td>${k ? (f(m) / f(sizes[k - 1])).toFixed(1) + "배" : "—"}</td></tr>`).join("")}</table></div>`,
      text: !i ? "입력을 두 배씩 늘려 보세요. 일의 수가 몇 배가 되는지가 핵심입니다."
        : times === 1 ? "입력이 두 배가 되어도 일은 그대로입니다."
        : key === "O(log n)" ? "입력이 두 배가 되어도 일은 딱 1번만 늘었습니다."
        : `입력이 2배가 되자 일은 ${times.toFixed(1)}배가 되었습니다.`,
    };
  });
}

// 2. 코드에서 세기 — 코드를 정말로 돌려서 일한 순간을 모은다
const LOOPS = {
  one: { name: "반복 하나", n: 4, big: "n", lines: ["for i = 1 … n", "    일하기"], run(n, work) { for (let i = 1; i <= n; i++) work(`i=${i}`, [0, 1]); } },
  twice: { name: "차례로 두 번", n: 4, big: "n + n = 2n → O(n)", lines: ["for i = 1 … n", "    일하기", "for j = 1 … n", "    일하기"],
    run(n, work) { for (let i = 1; i <= n; i++) work(`i=${i}`, [0, 1]); for (let j = 1; j <= n; j++) work(`j=${j}`, [2, 3]); } },
  nested: { name: "반복 안에 반복", n: 3, big: "n × n = n²", lines: ["for i = 1 … n", "    for j = 1 … n", "        일하기"],
    run(n, work) { for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) work(`${i},${j}`, [0, 1, 2]); } },
  half: { name: "반으로 줄이기", n: 16, big: "log n", lines: ["while n > 1", "    일하기", "    n = n ÷ 2"], run(n, work) { for (; n > 1; n = Math.floor(n / 2)) work(`n=${n}`, [0, 1, 2]); } },
};
function loopFrames(key) {
  const { n, big, lines, run } = LOOPS[key], done = [];
  run(n, (label, on) => done.push({ label, on }));
  return [-1, ...done.keys()].map((i) => ({
    label: "한 번 더 일하기",
    html: code(lines, i < 0 ? [] : done[i].on) + cells(done.map((x, k) => cell(k > i ? "·" : x.label, k > i ? "empty" : k === i ? "on" : "good"))) + score(`n = ${n} · 일한 횟수 <b>${i + 1}</b>`),
    text: i < 0 ? `n이 ${n}일 때 '일하기'가 몇 번 실행되는지 세어 보세요.`
      : i === done.length - 1 ? `모두 ${done.length}번입니다. ${big}${big.includes("O(") ? "" : "에 비례합니다"}.` : `${i + 1}번째 일입니다.`,
  }));
}

// 3. 숨은 반복 — 중복 검사. 비교 횟수를 실제로 센다
const ITEMS = [7, 3, 9, 1, 4, 8];
function hiddenFrames(useSet) {
  const seen = [];
  let total = 0;
  const lines = ["for x in 값들", `    if x 가 ${useSet ? "집합" : "목록"}에 있나?`, `    ${useSet ? "집합" : "목록"}에 x 넣기`];
  const draw = (i, on) => code(lines, on) + cells(ITEMS.map((x, k) => cell(x, k === i ? "on" : k < i ? "done" : "")))
    + group(useSet ? "지금까지 본 집합" : "지금까지 본 목록", cells(seen.length ? seen.map((x) => cell(x, !useSet && i >= 0 ? "bad" : "")) : [cell("빔", "empty")])) + score(`지금까지 확인한 횟수 <b>${total}</b>`);
  const frames = [{ html: draw(-1, []), text: "같은 값이 두 번 나오는지 검사하는 코드입니다. 눈에 보이는 반복문은 하나뿐입니다." }];
  ITEMS.forEach((x, i) => {
    const look = useSet ? 1 : seen.length;
    total += look;
    frames.push({ label: `${x} 검사하기`, html: draw(i, [0, 1]),
      text: useSet ? "집합은 값이 있을 자리를 바로 계산해서 한 번만 봅니다."
        : look ? `목록은 어디에 있는지 모르니 앞에서부터 ${look}개를 모두 견줬습니다.` : "목록이 비어 있어 견줄 것이 없습니다." });
    seen.push(x);
  });
  return frames;
}

// 4. 공간 — 배열 뒤집기
function spaceFrames(inPlace) {
  const a = [1, 2, 3, 4, 5, 6], n = a.length, out = Array(n).fill(null);
  const frames = [];
  const push = (label, text, on = []) => frames.push({ label, text,
    html: group("원래 배열", cells(a.map((x, i) => cell(x, on.includes(i) ? "on" : "")))) + group("더 쓴 자리", cells(inPlace ? [cell(on.length ? "임시" : "·", on.length ? "bad" : "empty")] : out.map((x) => (x === null ? cell("·", "empty") : cell(x, "bad")))))
      + score(`입력 ${n}개 · 더 쓴 자리 <b>${inPlace ? 1 : n}</b>칸`) });
  push("", inPlace ? "양 끝을 서로 바꾸며 안쪽으로 들어옵니다. 값 하나를 잠깐 들고 있을 자리만 있으면 됩니다." : "새 배열을 하나 더 만들어 뒤에서부터 옮겨 적습니다.");
  if (inPlace) for (let i = 0, j = n - 1; i < j; i++, j--) {
    [a[i], a[j]] = [a[j], a[i]];
    push("양 끝 바꾸기", `${i}번 칸과 ${j}번 칸을 바꿨습니다. 임시 자리 하나를 계속 다시 씁니다.`, [i, j]);
  } else for (let i = 0; i < n; i++) {
    out[i] = a[n - 1 - i];
    push("하나 옮기기", `${n - 1 - i}번 칸의 값을 새 배열의 ${i}번 칸에 적었습니다.`, [n - 1 - i]);
  }
  return frames;
}

// 5. 운이 좋을 때와 나쁠 때
const BOX = [8, 3, 5, 1, 9, 2, 7, 4];
function searchFrames(want) {
  const at = BOX.indexOf(want), end = at < 0 ? BOX.length : at + 1;
  return Array.from({ length: end + 1 }, (_, i) => {
    const found = i === end && at >= 0;
    return {
      label: "다음 칸 보기",
      html: `<b>찾는 값: ${want}</b>` + cells(BOX.map((x, k) => cell(x, k === i - 1 ? (found ? "good" : "bad") : k < i ? "done" : ""))) + score(`본 칸 <b>${i}</b> / ${BOX.length}`),
      text: !i ? "앞에서부터 한 칸씩 봅니다." : found ? `찾았습니다. ${i}칸 만에 끝났습니다.` : i === end ? "끝까지 봤지만 없습니다. 없다는 것을 알려면 전부 봐야 합니다." : "이 값이 아닙니다.",
    };
  });
}

const BIG_O = [
{ name: "왜 필요할까",
  head: "몇 초가 아니라 얼마나 빨리 늘어나는지를 본다",
  sub: "같은 코드도 컴퓨터마다 걸리는 시간이 다릅니다. 그래서 시간 대신, 입력이 커질 때 일이 얼마나 늘어나는지를 비교합니다.",
  show: () => choose(Object.keys(GROW).map((k) => [k, k]), (k) => play(growFrames(k))),
  items: [
    ["시간 복잡도와 Big-O", `<p><b>시간 복잡도</b>는 입력 크기에 따라 일의 수가 어떻게 늘어나는지를 나타낸 것입니다. 이것을 적는 방법이 <b>Big-O 표기</b>이고, <code>O(n)</code>은 '오 엔' 또는 '빅오 엔'이라고 읽습니다.</p>`],
    ["입력이 1,000개와 100만 개일 때", `<div class="scroll"><table><tr><th>표기</th><th>1,000개</th><th>100만 개</th></tr>${Object.entries(GROW).map(([k, { f }]) => `<tr><td><b>${k}</b></td><td>${num(f(1000))}</td><td>${num(f(1e6))}</td></tr>`).join("")}</table></div><p>O(n²)은 100만 개에서 1조 번입니다. 컴퓨터를 10배 빠른 것으로 바꿔도 따라잡기 어렵습니다.</p>`],
    ["작은 것은 버린다", `<p>일의 수가 <code>3n² + 5n + 100</code>이라면 O(n²)이라고 적습니다. n이 커지면 n²이 나머지를 압도하기 때문입니다.</p><p>n이 1,000일 때 3n²은 ${num(3e6)}인데 5n + 100은 ${num(5100)}뿐입니다. 앞에 곱해진 3도 늘어나는 <b>모양</b>에는 영향을 주지 않아 버립니다.</p>`],
  ],
  sum: "Big-O는 걸리는 시간이 아니라, 입력이 커질 때 일이 늘어나는 모양이다" },

{ name: "코드에서 세기",
  head: "안에 있으면 곱하고, 차례로 있으면 더한다",
  sub: "복잡도는 외우는 것이 아니라 세는 것입니다. 코드 모양을 골라 '일하기'가 몇 번 실행되는지 직접 세어 보세요.",
  show: () => choose(Object.entries(LOOPS).map(([k, v]) => [v.name, k]), (k) => play(loopFrames(k))),
  items: [
    ["세 가지만 기억하기", `<table><tr><th>코드 모양</th><th>계산</th><th>결과</th></tr><tr><td>반복 안에 반복</td><td>n × n</td><td>O(n²)</td></tr><tr><td>차례로 반복</td><td>n + n</td><td>O(n)</td></tr><tr><td>매번 반으로 줄기</td><td>n → n/2 → n/4 …</td><td>O(log n)</td></tr></table>`],
    ["log n은 '반으로 몇 번 나눌 수 있나'", `<p>16은 8, 4, 2, 1로 네 번 나누면 1이 됩니다. 그래서 log₂16 = 4입니다. 100만도 약 ${num(Math.log2(1e6))}번이면 1이 됩니다.</p><p>두꺼운 사전에서 가운데를 펼쳐 절반을 버리며 찾는 방법이 바로 이것입니다.</p>`],
    ["반복이 두 겹이어도 O(n)일 수 있다", `<p>안쪽 반복이 항상 10번이라면 n × 10 = 10n이고, 상수를 버리면 O(n)입니다. 겹의 수가 아니라 <b>n에 따라 늘어나는지</b>를 봐야 합니다.</p>`],
  ],
  sum: "겹치면 곱하고, 이어지면 더하고, 반씩 줄면 log n이다" },

{ name: "숨은 반복",
  head: "반복문이 하나뿐인데 O(n²)일 수 있다",
  sub: "'목록에 있나?'라는 한 줄 안에 반복이 숨어 있습니다. 목록과 집합으로 바꿔 가며 확인한 횟수를 비교해 보세요.",
  show: () => choose([["목록(리스트)", 0], ["집합(해시)", 1]], (s) => play(hiddenFrames(s))),
  items: [
    ["한 줄이 한 번의 일은 아니다", `<p>목록에서 값이 있는지 확인하려면 앞에서부터 견줘야 합니다. 없으면 끝까지 봅니다. 이 O(n)짜리 한 줄을 n번 되풀이하니 전체는 <b>O(n²)</b>입니다.</p><p>그림에서는 6개라 ${ITEMS.length * (ITEMS.length - 1) / 2}번이지만, 10만 개면 약 50억 번이 됩니다.</p>`],
    ["집합으로 바꾸면", `<p>해시로 만든 집합은 값으로 자리를 계산해 바로 찾아가므로 평균 O(1)입니다. 전체는 O(n)으로 줄어듭니다.</p><p>대신 이미 본 값을 저장할 자리가 더 필요합니다. <b>메모리를 더 써서 시간을 줄이는</b> 흔한 방법입니다.</p>`],
  ],
  sum: "라이브러리를 부르는 한 줄 안에 무엇이 숨어 있는지도 세어야 한다" },

{ name: "메모리도 센다",
  head: "빠른 것만이 전부가 아니다",
  sub: "배열을 뒤집는 두 방법입니다. 둘 다 O(n)이지만, 더 쓰는 자리가 다릅니다.",
  show: () => choose([["새 배열에 옮기기", 0], ["제자리에서 바꾸기", 1]], (s) => play(spaceFrames(s))),
  items: [
    ["공간 복잡도", `<p>입력이 커질 때 <b>메모리를 얼마나 더 쓰는지</b>를 나타낸 것입니다. 여기서는 입력 자체를 빼고 추가로 쓴 자리만 셌습니다.</p><table><tr><th>방법</th><th>시간</th><th>추가 공간</th></tr><tr><td>새 배열에 옮기기</td><td>O(n)</td><td>O(n)</td></tr><tr><td>제자리에서 바꾸기</td><td>O(n)</td><td>O(1)</td></tr></table>`],
    ["제자리가 늘 좋을까", `<p>제자리에서 바꾸면 원래 배열이 사라집니다. 원본이 또 필요하다면 새 배열을 만드는 편이 안전합니다. 메모리가 넉넉한지, 원본이 필요한지를 보고 고릅니다.</p>`],
  ],
  sum: "시간과 공간은 따로 센다. 하나를 아끼려면 다른 하나를 더 쓰는 일이 많다" },

{ name: "운이 나쁠 때",
  head: "같은 코드도 입력에 따라 일의 수가 다르다",
  sub: "앞에서부터 찾는 코드입니다. 찾는 값이 어디에 있는지에 따라 몇 칸을 보게 되는지 비교해 보세요.",
  show: () => choose([["맨 앞에 있을 때", 8], ["중간에 있을 때", 9], ["없을 때", 6]], (w) => play(searchFrames(w))),
  items: [
    ["최선 · 평균 · 최악", `<table><tr><th></th><th>상황</th><th>보는 칸</th></tr><tr><td>최선</td><td>맨 앞에 있다</td><td>1</td></tr><tr><td>평균</td><td>있고, 어디든 고르게 있을 수 있다</td><td>약 n/2 → O(n)</td></tr><tr><td>최악</td><td>맨 뒤에 있거나 없다</td><td>n → O(n)</td></tr></table><p>따로 말이 없으면 보통 <b>최악</b>을 기준으로 이야기합니다. '아무리 나빠도 이 정도'라고 말할 수 있어야 믿고 쓸 수 있기 때문입니다.</p>`],
    ["Big-O가 곧 최악이라는 뜻은 아니다", `<p>Big-O는 '이보다 빨리 늘어나지는 않는다'는 <b>위쪽 한계</b>를 적는 방법입니다. 최악, 평균, 최선 어느 경우에든 쓸 수 있습니다. 그래서 '평균 O(1), 최악 O(n)'처럼 함께 말합니다.</p>`],
    ["문제를 풀 때 어림하는 법", `<p>단순한 일은 1초에 약 1억 번 한다고 어림합니다. n이 10만이면 O(n²)은 100억 번이라 너무 느리고, O(n log n)은 약 ${num(1e5 * Math.log2(1e5) / 1e4)}만 번이라 넉넉합니다. 정확한 값이 아니라 방법을 고를 때 쓰는 눈금입니다.</p>`],
  ],
  sum: "어떤 경우를 말하는지 함께 밝힌다. 말이 없으면 보통 최악이다" },
];
