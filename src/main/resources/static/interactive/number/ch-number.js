// 비트는 모두 실제 수에서 뽑아낸다
const bits8 = (n) => (n & 255).toString(2).padStart(8, "0");
const signed = (n) => (n << 24) >> 24; // 8칸을 부호 있는 수로 읽은 값
const row = (label, bits, cls = "") => group(label, cells([...bits].map((b, i) => cell(b, typeof cls === "function" ? cls(i) : cls))));

// 1. 스위치 8개
function switchPlay() {
  let n = 13;
  stage.innerHTML = `<div id="scene"></div>`;
  button("모두 끄기", () => { n = 0; draw(); });
  button("모두 켜기", () => { n = 255; draw(); });
  button("1 더하기", () => { n = (n + 1) & 255; draw(); }, true);
  function draw(focus) {
    const on = [...Array(8).keys()].map((i) => 128 >> i).filter((v) => n & v);
    $("#scene").innerHTML = `<div class="cells">${[...Array(8).keys()].map((i) => 128 >> i).map((v) =>
      `<button class="cell ${n & v ? "good" : ""}" data-v="${v}" aria-pressed="${!!(n & v)}" aria-label="${v} 자리">${n & v ? 1 : 0}<small>${v}</small></button>`).join("")}</div>` + score(`${on.join(" + ") || "0"} = <b>${n}</b>`);
    document.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { n ^= b.dataset.v; draw(b.dataset.v); }));
    if (focus) $(`[data-v="${focus}"]`).focus({ preventScroll: true });
    say(n === 255 ? "스위치 8개를 모두 켜면 255입니다. 여기서 1을 더하면 어떻게 될까요?" : n === 0 ? "모두 꺼지면 0입니다." : "숫자 칸을 눌러 켜고 꺼 보세요. 켜진 칸의 값을 모두 더한 것이 이 수입니다.");
  }
  draw();
}

// 2. 음수 만들기
function negFrames(x) {
  const flip = ~x & 255, neg = (flip + 1) & 255, sum = (x & 255) + neg;
  const r = [row(`${x}`, bits8(x)), row("뒤집기", bits8(flip), "on"), row(`1 더하기 → ${signed(neg)}`, bits8(neg), "good")];
  const stuck = signed(neg) === x;
  return [
    { html: r[0], text: `8칸으로 적은 ${x}입니다. 부호를 반대로 바꿔 보겠습니다.` },
    { label: "0과 1 뒤집기", html: r.slice(0, 2).join(""), text: "0은 1로, 1은 0으로 모두 뒤집습니다. 아직 끝이 아닙니다." },
    { label: "1 더하기", html: r.join(""), text: stuck ? `1을 더했더니 다시 ${x}입니다. 8칸에는 128을 담을 자리가 없어서 제자리로 돌아왔습니다.` : `1을 더한 결과는 ${signed(neg)}입니다. 이 방법을 2의 보수라고 합니다.` },
    { label: "원래 수와 더하기", html: r[0] + r[2] + row("더한 결과", sum.toString(2).padStart(9, "0"), (i) => (i ? "good" : "bad")),
      text: stuck ? "그래도 원래 수와 더하면 8칸은 모두 0입니다. 맨 앞의 1은 담을 자리가 없어 버려집니다." : "9칸이 되었지만 담을 자리는 8칸뿐이라 맨 앞의 1은 버려집니다. 남은 것은 0입니다.\n보통 덧셈만 했는데 뺄셈이 되었습니다." },
  ];
}

// 3. 넘치면
function overFrames(isSigned) {
  const start = isSigned ? 125 : 253, read = (n) => (isSigned ? signed(n) : n & 255);
  return Array.from({ length: 5 }, (_, i) => {
    const now = read(start + i), before = read(start + i - 1), jump = i && now < before;
    return {
      label: "1 더하기",
      html: row(isSigned ? "맨 앞 칸은 부호 (1이면 음수)" : "부호 없이 8칸 모두 크기", bits8(start + i), (k) => (isSigned && !k ? "on" : jump ? "bad" : "")) + `<b style="font-size:28px" class="mono">${now}</b>`,
      text: !i ? `${now}에서 1씩 더해 보세요.` : jump ? `${before}에 1을 더했는데 결과는 ${now}입니다. 이것이 오버플로입니다. 오류 표시도 없습니다.` : `${now}입니다.`,
    };
  });
}

// 4. 소수를 2진수로 — 분자만 정수로 계산해서 오차 없이 따라간다
const FRACTIONS = { "0.5": [1, 2], "0.625": [5, 8], "0.1": [1, 10] };
function fracFrames(key) {
  const [top, den] = FRACTIONS[key], seen = [top], steps = [];
  let rem = top, loop = false;
  while (rem && !loop) {
    const twice = rem * 2, bit = twice >= den ? 1 : 0;
    steps.push({ from: rem / den, twice: twice / den, bit });
    rem = twice - bit * den;
    loop = seen.includes(rem);
    seen.push(rem);
  }
  return [{ html: `<b class="mono" style="font-size:24px">${key}</b>`, text: "2를 곱해서 1 이상이면 1, 1보다 작으면 0을 적습니다. 남은 소수 부분으로 되풀이합니다." },
    ...steps.map((s, i) => ({
      label: "2 곱하기",
      html: `<div class="scroll"><table class="mx"><tr><th>계산</th><th>적을 값</th></tr>${steps.slice(0, i + 1).map((x, k) => `<tr><td>${x.from} × 2 = ${x.twice}</td><td class="${k === i ? "on" : ""}">${x.bit}</td></tr>`).join("")}</table></div><b class="mono" style="font-size:20px">0.${steps.slice(0, i + 1).map((x) => x.bit).join("")}${i === steps.length - 1 && loop ? "…" : ""}</b>`,
      text: i < steps.length - 1 ? `계산 결과 ${s.twice} — ${s.bit ? "1 이상이라 1을 적고 1을 뺍니다." : "1보다 작아 0을 적습니다."}`
        : loop ? `남은 ${rem / den}는 앞에서 이미 나왔던 값입니다. 여기부터 같은 계산이 끝없이 되풀이됩니다.\n칸이 몇 개든 ${key}을 정확히 담을 수 없습니다.`
        : `남은 것이 없습니다. ${key}는 2진수로 딱 떨어집니다.`,
    }))];
}

// 5. 부동소수점 — 32비트 실수의 실제 비트를 꺼낸다
function floatFrames(x) {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, x);
  const all = view.getUint32(0).toString(2).padStart(32, "0");
  const sign = all[0], exp = all.slice(1, 9), frac = all.slice(9), e = parseInt(exp, 2) - 127;
  const raw = Math.abs(x).toString(2), short = raw.length > 18 ? raw.slice(0, 18) + "…" : raw;
  const cut = frac.replace(/0+$/, "") || "0", one = `1.${cut.length > 14 ? cut.slice(0, 14) + "…" : cut} × 2^${e}`;
  const back = view.getFloat32(0), m = (t) => `<b class="mono" style="font-size:18px">${t}</b>`;
  const parts = groups([group("부호 1칸", m(sign)), group("지수 8칸", m(exp)), group("가수 23칸", m(frac))]);
  return [
    { html: m(x), text: "이 수를 32칸에 담아 보겠습니다." },
    { label: "2진수로 바꾸기", html: m(x) + m((x < 0 ? "-" : "") + short), text: raw.length > 18 ? "2진수로 적으면 끝없이 이어집니다." : "2진수로 적었습니다." },
    { label: "소수점 옮기기", html: m((x < 0 ? "-" : "") + short) + m((x < 0 ? "-" : "") + one), text: `맨 앞이 1이 되도록 소수점을 옮기고, 몇 칸 옮겼는지(${e})를 따로 적습니다. 소수점이 움직여서 '부동(떠다니는)' 소수점입니다.` },
    { label: "세 칸에 나눠 담기", html: m((x < 0 ? "-" : "") + one) + parts, text: `부호, 지수, 가수에 나눠 담습니다. 지수는 음수도 담으려고 127을 더해 ${e + 127}로 적습니다. 맨 앞의 1은 늘 있으니 적지 않습니다.` },
    { label: "다시 읽어 보기", html: parts + m(back), text: back === x ? "넣은 값이 그대로 나왔습니다." : "23칸에서 잘렸기 때문에 조금 다른 값이 되었습니다. 이것이 부동소수점 오차입니다." },
  ];
}

const NUMBER = [
{ name: "0과 1로 세기",
  head: "스위치 여덟 개로 수를 만든다",
  sub: "컴퓨터는 켜짐(1)과 꺼짐(0) 두 가지만 구분합니다. 그래서 자리마다 값이 2배씩 커지는 2진수를 씁니다. 칸을 눌러 수를 만들어 보세요.",
  show: switchPlay,
  items: [
    ["10진수와 똑같은 규칙", `<p>10진수 253은 2×100 + 5×10 + 3×1입니다. 자리가 왼쪽으로 갈수록 10배가 됩니다. 2진수는 그 10이 2로 바뀌었을 뿐입니다.</p><pre>00001101 = 8 + 4 + 1 = 13</pre>`],
    ["비트와 바이트", `<p>0 또는 1을 담는 한 칸이 <b>비트</b>, 여덟 칸이 <b>바이트</b>입니다. 칸이 하나 늘면 담을 수 있는 가짓수가 2배가 됩니다.</p><table><tr><th>칸 수</th><th>가짓수</th></tr><tr><td>8</td><td>${(2 ** 8).toLocaleString("ko-KR")}</td></tr><tr><td>16</td><td>${(2 ** 16).toLocaleString("ko-KR")}</td></tr><tr><td>32</td><td>${(2 ** 32).toLocaleString("ko-KR")}</td></tr></table>`],
    ["16진수는 왜 쓸까", `<p>2진수는 길어서 읽기 어렵습니다. 네 칸을 묶으면 16가지라 한 글자(0~9, A~F)로 적을 수 있습니다. <code>11111111</code>은 <code>FF</code>입니다. 색 코드나 메모리 주소에서 자주 보입니다.</p>`],
  ],
  sum: "켜진 자리의 값을 모두 더하면 그 수다. 칸 수가 담을 수 있는 범위를 정한다" },

{ name: "음수는 어떻게",
  head: "뒤집고 1을 더하면 음수가 된다",
  sub: "컴퓨터에는 빼기 기호를 적을 칸이 따로 없습니다. 0과 1만으로 음수를 나타내는 방법을 따라가 보세요.",
  show: () => choose([["5", 5], ["1", 1], ["100", 100], ["−128", -128]], (x) => play(negFrames(x))),
  items: [
    ["왜 이렇게 복잡하게 할까", `<p>맨 앞 칸만 부호로 쓰고 나머지를 그대로 두면 쉬워 보입니다. 하지만 그러면 <b>+0과 −0이 둘</b> 생기고, 더하기와 빼기를 따로 처리해야 합니다.</p><p><b>2의 보수</b>를 쓰면 0은 하나뿐이고, <code>7 − 5</code>를 <code>7 + (−5)</code>로 바꿔 덧셈 회로 하나로 해결합니다.</p>`],
    ["맨 앞 칸의 값은 −128", `<p>8칸짜리 2의 보수에서 맨 앞 칸은 +128이 아니라 <b>−128</b>을 뜻한다고 읽으면 편합니다.</p><pre>11111011 = −128 + 64 + 32 + 16 + 8 + 2 + 1 = ${signed(0b11111011)}</pre>`],
    ["음수가 하나 더 많다", `<p>8칸의 범위는 <b>−128부터 127까지</b>입니다. 256가지를 반으로 나눴는데 0이 양수 쪽 자리를 하나 쓰기 때문입니다.</p><p>그래서 −128은 부호를 바꿀 수 없습니다. 위에서 −128을 골라 확인해 보세요. 32칸 정수의 가장 작은 값도 마찬가지라, 절댓값을 구해도 음수가 그대로 나오는 언어가 있습니다.</p>`],
  ],
  sum: "2의 보수는 덧셈 회로 하나로 뺄셈까지 하려고 쓰는 방법이다" },

{ name: "넘치면",
  head: "가장 큰 수에 1을 더하면 가장 작은 수가 된다",
  sub: "자동차 주행 거리계가 999999 다음에 000000이 되는 것과 같습니다. 8칸이 가득 찬 뒤 1을 더해 보세요.",
  show: () => choose([["음수도 쓰는 수", 1], ["0과 양수만", 0]], (s) => play(overFrames(s))),
  items: [
    ["조용히 틀린다", `<p>범위를 넘는 것을 <b>오버플로</b>라고 합니다. 많은 언어에서 정수가 넘쳐도 오류 없이 엉뚱한 값으로 계속 진행합니다. 그래서 찾기 어렵습니다.</p><p>언어마다 다르기도 합니다. 자바는 앞에서 본 것처럼 한 바퀴 돌고, C는 부호 있는 정수가 넘치면 결과를 보장하지 않으며, 파이썬의 정수는 필요한 만큼 칸을 늘립니다.</p>`],
    ["32칸 정수의 한계", `<table><tr><th></th><th>값</th></tr><tr><td>가장 큰 수</td><td>${(2 ** 31 - 1).toLocaleString("ko-KR")}</td></tr><tr><td>가장 작은 수</td><td>−${(2 ** 31).toLocaleString("ko-KR")}</td></tr></table><p>약 21억입니다. 조회 수, 파일 크기, 밀리초로 잰 시간은 금방 넘을 수 있어 64칸 정수를 씁니다.</p>`],
    ["중간 계산도 넘칠 수 있다", `<p>결과가 작아도 계산 도중에 넘칠 수 있습니다. 배열 번호처럼 0 이상인 두 수의 가운데를 <code>(a + b) ÷ 2</code>로 구하면 a + b에서 넘칠 수 있어, <code>a + (b − a) ÷ 2</code>로 씁니다.</p>`],
  ],
  sum: "칸이 모자라면 한 바퀴 돈다. 오류가 나지 않아서 더 위험하다" },

{ name: "0.1의 비밀",
  head: "0.1은 2진수로 끝나지 않는다",
  sub: "10진수에서 1÷3이 0.333…으로 끝나지 않듯이, 2진수에서는 0.1이 끝나지 않습니다. 세 수를 비교해 보세요.",
  show: () => choose(Object.keys(FRACTIONS).map((k) => [k, k]), (k) => play(fracFrames(k))),
  items: [
    ["그래서 생기는 일", `<pre>0.1 + 0.2 = ${0.1 + 0.2}</pre><p>이 페이지의 자바스크립트로 지금 계산한 값입니다. 0.1도 0.2도 가장 가까운 값으로 대신 저장되어, 더하면 작은 차이가 드러납니다.</p>`],
    ["딱 떨어지는 소수도 있다", `<p>0.5, 0.25, 0.125처럼 <b>2로만 나눠서</b> 만들 수 있는 수는 정확히 담깁니다. 그래서 0.5 + 0.25는 정확히 ${0.5 + 0.25}입니다.</p>`],
    ["어떻게 다뤄야 할까", `<ul><li>두 실수가 같은지는 <code>==</code> 대신 <b>차이가 충분히 작은지</b>로 봅니다.</li><li>돈처럼 정확해야 하는 값은 <b>정수(원 단위)</b>나 10진수 전용 자료형을 씁니다.</li></ul>`],
  ],
  sum: "칸을 아무리 늘려도 0.1은 정확히 담을 수 없다. 가까운 값이 저장된다" },

{ name: "소수를 담는 법",
  head: "소수점의 위치를 따로 적는다",
  sub: "아주 큰 수와 아주 작은 수를 같은 칸 수로 담으려면 요령이 필요합니다. 수를 하나 골라 32칸에 담기는 과정을 보세요.",
  show: () => choose([["5.5", 5.5], ["0.1", 0.1], ["−2", -2], ["100", 100]], (x) => play(floatFrames(x))),
  items: [
    ["고정 소수점과 부동 소수점", `<table><tr><th></th><th>고정 소수점</th><th>부동 소수점</th></tr><tr><td>소수점 위치</td><td>미리 정해 둔다</td><td>수마다 옮기고 위치를 적는다</td></tr><tr><td>좋은 점</td><td>단순하고 간격이 일정하다</td><td>아주 큰 수부터 아주 작은 수까지 담는다</td></tr><tr><td>아쉬운 점</td><td>담을 수 있는 범위가 좁다</td><td>수가 커질수록 간격이 벌어진다</td></tr></table><p>고정 소수점은 예를 들어 '앞 16칸은 정수, 뒤 16칸은 소수'처럼 정합니다. 몇 칸씩 나눌지는 쓰는 곳마다 다릅니다.</p>`],
    ["32칸과 64칸", `<table><tr><th></th><th>부호</th><th>지수</th><th>가수</th><th>믿을 수 있는 10진 자리</th></tr><tr><td>32비트 (float)</td><td>1</td><td>8</td><td>23</td><td>약 7자리</td></tr><tr><td>64비트 (double)</td><td>1</td><td>11</td><td>52</td><td>약 15자리</td></tr></table><p>이렇게 나누는 규칙이 <b>IEEE 754</b> 표준입니다. 대부분의 컴퓨터가 같은 규칙을 씁니다.</p>`],
    ["큰 수에서는 1도 사라진다", `<p>가수의 칸이 정해져 있어서 아주 큰 수에는 작은 수를 더해도 티가 나지 않습니다. 32비트 실수로 계산하면 이렇습니다.</p><pre>16,777,216 + 1 = ${Math.fround(16777216 + 1).toLocaleString("ko-KR")}</pre>`],
  ],
  sum: "부동소수점은 부호, 지수, 가수로 나눠 담는다. 범위를 얻고 정확함을 조금 내준다" },
];
