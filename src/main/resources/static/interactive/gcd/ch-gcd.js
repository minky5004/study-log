const num = (x) => x.toLocaleString("ko-KR");

// 나머지로 줄이는 과정. 단계: a ÷ b = 몫 q, 나머지 r
function euclid(a, b) {
  const log = [];
  while (b) { log.push({ a, b, q: Math.floor(a / b), r: a % b }); [a, b] = [b, a % b]; }
  return { log, answer: a };
}
const lcm = (a, b) => (a && b ? (a / euclid(a, b).answer) * b : 0);

// 1. 타일로 보기. 남은 직사각형에 들어가는 가장 큰 정사각형부터 채운다
function tiles(w, h) {
  const log = [];
  let x = 0, y = 0;
  while (w && h) {
    const side = Math.min(w, h), count = Math.floor(Math.max(w, h) / side), wide = w >= h;
    log.push({ side, list: Array.from({ length: count }, (_, i) => (wide ? [x + i * side, y] : [x, y + i * side])) });
    if (wide) { x += count * side; w -= count * side; } else { y += count * side; h -= count * side; }
    log.at(-1).rest = w && h ? [w, h] : null;
  }
  return log;
}
function floor(w, h, squares, name) {
  const k = 320 / w;
  return `<svg viewBox="0 0 324 ${h * k + 4}" width="100%" style="max-width:420px" role="img" aria-label="${name}"><rect x="2" y="2" width="320" height="${h * k}" style="fill:var(--canvas);stroke:var(--ink);stroke-width:2"/>${squares.map(([x, y, side, cls]) => `<rect x="${2 + x * k}" y="${2 + y * k}" width="${side * k}" height="${side * k}" style="fill:var(${PAINT[cls][0]});stroke:var(${PAINT[cls][1]});stroke-width:1.5"/>${side * k > 24 ? `<text x="${2 + (x + side / 2) * k}" y="${7 + (y + side / 2) * k}" text-anchor="middle" style="font-size:14px;font-weight:600;fill:var(--ink)">${side}</text>` : ""}`).join("")}</svg>`;
}
function tileFrames([w, h]) {
  const log = tiles(w, h), g = log.at(-1).side;
  const view = (k) => floor(w, h, log.slice(0, k).flatMap((e, i) => e.list.map(([x, y]) => [x, y, e.side, i === k - 1 ? "on" : "done"])), `가로 ${w}, 세로 ${h}인 바닥`);
  const all = Array.from({ length: (w / g) * (h / g) }, (_, i) => [(i % (w / g)) * g, Math.floor(i / (w / g)) * g, g, "good"]);
  return [{ html: view(0), text: `가로 ${w}, 세로 ${h}인 바닥을 똑같은 정사각형 타일로 빈틈없이 덮으려고 합니다. 가장 큰 타일은 얼마일까요?` },
    ...log.map((e, i) => ({ label: `한 변 ${e.side} 놓기`, html: view(i + 1), text: `한 변이 ${e.side}인 정사각형이 ${e.list.length}개 들어갑니다. ${e.rest ? `${e.rest[0]} × ${e.rest[1]} 자리가 남았습니다.` : "남는 자리가 없습니다."}` })),
    { label: "같은 타일로 다시 덮기", html: floor(w, h, all, `한 변 ${g}인 타일로 덮은 바닥`) + score(`${josa(w, "과", "와")} ${h}의 최대공약수 <b>${g}</b>`), text: g === 1 ? `한 변이 1인 타일로만 바닥 전체를 덮을 수 있습니다. 최대공약수가 1인 두 수를 서로소라고 합니다.` : `마지막에 딱 맞은 ${g}짜리 타일이면 바닥 전체도 빈틈없이 덮입니다. ${josa(g, "이", "가")} 두 수를 모두 나누는 가장 큰 수입니다.` }];
}

// 2. 나머지로 줄이기
function modFrames([a, b]) {
  const { log, answer } = euclid(a, b), row = (e) => `${e.a} % ${e.b} = ${e.r}`;
  const view = (k) => code([`gcd(${a}, ${b})`, ...log.slice(0, k).map(row)], k);
  return [{ html: view(0), text: `${josa(a, "과", "와")} ${b}의 최대공약수를 구합니다. 앞의 수를 뒤의 수로 나눈 나머지를 봅니다.` },
    ...log.map((e, i) => ({ label: `${e.a} % ${e.b}`, html: view(i + 1) + (e.r ? "" : score(`최대공약수 <b>${answer}</b>`)), text: e.r ? (i === 0 && e.a < e.b ? `${e.a}에는 ${josa(e.b, "이", "가")} 한 번도 들어가지 않아 나머지가 ${e.a} 그대로입니다. 다음에는 ${josa(e.b, "과", "와")} ${josa(e.r, "이", "가")} 되어 저절로 자리가 바뀝니다.` : `나머지가 ${e.r}입니다. 이제 ${josa(e.b, "과", "와")} ${josa(e.r, "을", "를")} 봅니다.`) : `나머지가 0입니다. 이때 나눈 수 ${josa(answer, "이", "가")} 최대공약수입니다.` }))];
}

// 3. 왜 나머지만 봐도 되나
const divisors = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const common = (a, b) => divisors(a).filter((d) => b % d === 0);
function whyFrames([a, b]) {
  const r = a % b, q = Math.floor(a / b), both = common(a, b), next = common(b, r);
  const row = (n, mark) => group(`${n}의 약수`, cells(divisors(n).map((d) => cell(d, mark.includes(d) ? "good" : ""))));
  return [{ html: row(a, []) + row(b, []), text: `${josa(a, "과", "와")} ${b}의 약수를 모두 적었습니다. 약수는 나누어떨어지게 하는 수입니다.` },
    { label: "공통인 것 찾기", html: row(a, both) + row(b, both), text: `둘 다 나누는 수는 ${both.join(", ")}입니다.` },
    { label: `${josa(a, "을", "를")} 나머지로 바꾸기`, html: row(b, next) + row(r, next) + score(`${a} = ${b} × ${q} + ${r}`), text: `${a} 대신 나머지 ${josa(r, "을", "를")} 놓아도 공통인 약수는 ${next.join(", ")}입니다. 앞과 똑같습니다.` },
    { label: "까닭 보기", html: score(`${a} - ${b} × ${q} = <b>${r}</b>`) + score(`${b} × ${q} + ${r} = <b>${a}</b>`), text: `${josa(a, "과", "와")} ${josa(b, "을", "를")} 모두 나누는 수는 빼고 남은 ${r}도 나눕니다. 거꾸로 ${josa(b, "과", "와")} ${josa(r, "을", "를")} 모두 나누는 수는 더한 ${a}도 나눕니다. 그래서 공약수가 바뀌지 않습니다.` }];
}

// 4. 최소공배수. 뒤처진 쪽을 한 번씩 앞으로 보낸다
function meet(a, b) {
  const log = [];
  let x = a, y = b;
  while (x !== y) { if (x < y) x += a; else y += b; log.push([x, y]); }
  return { log, answer: x };
}
function meetFrames([a, b]) {
  const { log, answer } = meet(a, b), g = euclid(a, b).answer;
  const row = (n, now) => group(`${n}분마다`, cells(Array.from({ length: now / n }, (_, i) => cell((i + 1) * n, (i + 1) * n === answer && now === answer ? "good" : (i + 1) * n === now ? "on" : "done"))));
  const view = ([x, y]) => row(a, x) + row(b, y);
  return [{ html: view([a, b]), text: `${a}분마다 오는 버스와 ${b}분마다 오는 버스가 방금 함께 떠났습니다. 다음에 함께 오는 때는 몇 분 뒤일까요?` },
    ...log.map((p, i) => { const who = i ? (p[0] !== log[i - 1][0] ? 0 : 1) : p[0] !== a ? 0 : 1, hit = p[0] === p[1]; return { label: `${[a, b][who]}분 버스 더 보기`, html: view(p), text: hit ? `둘 다 ${answer}분에 옵니다. 두 수의 배수 가운데 처음으로 같아진 ${josa(answer, "이", "가")} 최소공배수입니다.` : `${p[who]}분에 옵니다. 아직 같지 않으니 더 이른 쪽을 다음으로 넘깁니다.` }; }),
    { label: "식으로 구하기", html: view([answer, answer]) + score(`${a} ÷ ${g} × ${b} = <b>${answer}</b>`), text: g === 1 ? `최대공약수가 1이라 두 수를 곱한 값이 그대로 최소공배수입니다.` : `두 수에는 ${josa(g, "이", "가")} 똑같이 들어 있습니다. 그냥 곱하면 ${josa(g, "을", "를")} 두 번 곱하게 되니 한 번 나눕니다.` }];
}

// 5. 자바 int 로 계산하면. 32칸을 넘은 윗부분이 잘린다
const BIG = [60000, 48000];
function overFrames(first) {
  const [a, b] = BIG, g = euclid(a, b).answer, product = Math.imul(a, b), part = a / g;
  const rows = first === "times" ? [`a * b     ${num(product)}`, `  / gcd   ${num(Math.trunc(product / g))}`] : [`a / gcd   ${num(part)}`, `  * b     ${num(Math.imul(part, b))}`];
  const view = (k) => code([`a = ${num(a)}, b = ${num(b)}`, `gcd = ${num(g)}`, ...rows.slice(0, k)], k + 1);
  return [{ html: view(0), text: `${num(a)}과 ${num(b)}의 최소공배수는 ${num(lcm(a, b))}입니다. 자바의 int로 구해 보겠습니다.` },
    ...(first === "times" ? [{ label: "먼저 곱하기", html: view(1), text: `원래 곱은 ${num(a * b)}입니다. int에 담을 수 있는 가장 큰 수 2,147,483,647을 넘어 엉뚱한 음수가 되었습니다.` }, { label: "나누기", html: view(2), text: "이미 깨진 값을 나누니 답도 틀립니다. 오류는 나지 않습니다." }]
      : [{ label: "먼저 나누기", html: view(1), text: `최대공약수로 먼저 나누면 ${num(part)}입니다. 최대공약수는 a의 약수라 늘 나누어떨어집니다.` }, { label: "곱하기", html: view(2), text: "넘치지 않고 맞는 답이 나옵니다. 계산 순서만 바꿨습니다." }])];
}
function zeroFrames() {
  return [{ html: code(["gcd(5, 0)"], 0), text: "0은 5로 나누어도 나머지가 없습니다. 그래서 5와 0의 최대공약수는 5입니다." },
    { label: "나머지부터 구하기", html: code(["gcd(5, 0)", "5 % 0", "ArithmeticException: / by zero"], 2), text: "나머지를 먼저 구하는 코드는 0으로 나누다가 멈춥니다." },
    { label: "0인지 먼저 보기", html: code(["gcd(5, 0)", "b == 0", "return 5"], 2), text: "뒤의 수가 0인지 먼저 보면 앞의 수를 그대로 돌려줍니다. 0으로 나눌 일이 없습니다." }];
}

// 6. 직접 세기
function downward(a, b) { let looks = 0; for (let d = Math.min(a, b); ; d--) { looks++; if (a % d === 0 && b % d === 0) return { looks, answer: d }; } }
const PAIRS = [[24, 18], [1000, 618], [100000, 61803], [1000000, 618033]];
const fib = (n) => { let [a, b] = [1, 1]; for (let i = 2; i < n; i++) [a, b] = [b, a + b]; return b; };
const HARD = [[13, 8], [89, 55], [987, 610], [832040, 514229]];
const table = (heads, rows, k) => `<div class="scroll"><table class="mx"><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map(([name, ...list], i) => `<tr><th>${name}</th>${list.map((v, j) => `<td class="${i < k && j === list.length - 1 ? "on" : ""}">${i < k ? num(v) : "-"}</td>`).join("")}</tr>`).join("")}</table></div>`;
function paceFrames() {
  const rows = PAIRS.map(([a, b]) => [`${num(a)}, ${num(b)}`, downward(a, b).looks, euclid(a, b).log.length]), heads = ["두 수", "하나씩 내려가며", "나머지로"];
  return [{ html: table(heads, rows, 0), text: "작은 수부터 1씩 줄이며 둘 다 나누는 수를 찾는 방법과, 나머지로 줄이는 방법의 횟수를 셉니다." },
    ...rows.map((r, i) => ({ label: `${r[0]}`, html: table(heads, rows, i + 1), text: `하나씩 내려가면 ${num(r[1])}번, 나머지로 줄이면 ${r[2]}번입니다.${i === rows.length - 1 ? " 수가 만 배 넘게 커졌는데도 스무 번이 안 됩니다." : ""}` }))];
}
function hardFrames() {
  const rows = HARD.map(([a, b]) => [`${num(a)}, ${num(b)}`, String(b).length, euclid(a, b).log.length]), heads = ["두 수", "작은 수의 자릿수", "나머지로"];
  return [{ html: table(heads, rows, 0), text: "앞의 두 수를 더해 다음 수를 만드는 피보나치 수에서 이웃한 둘을 고릅니다. 몫이 거의 늘 1이라 가장 느리게 줄어드는 짝입니다." },
    ...rows.map((r, i) => ({ label: r[0], html: table(heads, rows, i + 1), text: `작은 수가 ${r[1]}자리이고 ${r[2]}번 나눴습니다.${i === rows.length - 1 ? " 가장 오래 걸리는 짝인데도 작은 수 자릿수의 5배를 넘지 않습니다." : ""}` }))];
}

const GCD = [
{ name: "타일로 보기",
  head: "바닥을 빈틈없이 덮는 가장 큰 정사각형을 찾는다",
  sub: "최대공약수는 두 수를 모두 나누는 가장 큰 수입니다. 가로와 세로가 두 수인 바닥으로 바꿔 생각해 보세요.",
  show: () => choose([["24와 18", [24, 18]], ["30과 12", [30, 12]], ["35와 12", [35, 12]]], (p) => play(tileFrames(p))),
  items: [
    ["최대공약수", `<p>두 수를 모두 나누어떨어지게 하는 수를 공약수, 그 가운데 가장 큰 것을 최대공약수라고 합니다. 영어 greatest common divisor를 줄여 GCD라고 씁니다.</p>`],
    ["왜 큰 정사각형부터 놓나", `<p>두 수를 모두 나누는 타일은 큰 정사각형도 빈틈없이 덮습니다. 그래서 큰 정사각형을 떼어 내고 남은 자리만 봐도 답이 같습니다.</p>`],
    ["어디에 쓰나", `<ul><li>분수를 가장 간단하게 만들 때 분자와 분모를 최대공약수로 나눕니다.</li><li>화면 비율 1920 × 1080을 16 : 9로 줄일 때 120으로 나눕니다.</li></ul>`],
  ],
  sum: "최대공약수는 두 변을 모두 딱 맞게 채우는 가장 큰 타일의 길이다" },

{ name: "나머지로 줄이기",
  head: "나눈 나머지로 바꾸기를 0이 될 때까지 되풀이한다",
  sub: "타일을 놓는 일을 식으로 쓰면 나머지 구하기입니다. 두 수의 순서를 바꿔도 되는지도 보세요.",
  show: () => choose([["24와 18", [24, 18]], ["18과 24", [18, 24]], ["1071과 462", [1071, 462]]], (p) => play(modFrames(p))),
  items: [
    ["유클리드 호제법", `<p>큰 수를 작은 수로 나눈 나머지로 바꿔 가며 최대공약수를 구하는 방법입니다. 2,300년쯤 전 유클리드의 책에 실려 있습니다.</p>`],
    ["코드", `<pre>int gcd(int a, int b) {
    if (b == 0) return a;
    return gcd(b, a % b);
}</pre><p>반복문으로 쓰면 이렇습니다.</p><pre>while (b != 0) {
    int r = a % b;
    a = b;
    b = r;
}
return a;</pre>`],
    ["큰 수를 앞에 놓지 않아도 된다", `<p>작은 수가 앞에 오면 첫 번째 나머지가 그 수 그대로라 다음 단계에서 자리가 바뀝니다. 한 번 더 나눌 뿐입니다.</p><p>자바에서 <code>swap(a, b)</code> 같은 메서드를 만들어도 두 변수는 바뀌지 않습니다. 메서드에는 값이 복사되어 넘어가기 때문입니다.</p>`],
  ],
  sum: "a와 b를 b와 a % b로 바꾸고, 뒤가 0이 되면 앞이 답이다" },

{ name: "왜 나머지만 봐도 되나",
  head: "나머지로 바꿔도 공약수는 하나도 달라지지 않는다",
  sub: "큰 수를 나머지로 바꾸면 수는 작아지는데 답은 그대로입니다. 약수를 모두 적어 확인해 보세요.",
  show: () => choose([["24와 18", [24, 18]], ["30과 12", [30, 12]]], (p) => play(whyFrames(p))),
  items: [
    ["말로 풀면", `<p>사과 24개와 귤 18개를 똑같이 나눌 수 있는 사람 수라면, 둘의 차이인 6개도 똑같이 나눌 수 있습니다. 한 번 빼는 대신 뺄 수 있을 때까지 뺀 것이 나머지입니다.</p>`],
    ["빼기로 해도 된다", `<p>큰 수에서 작은 수를 계속 빼도 같은 답이 나옵니다. 1,000,000과 1이라면 백만 번 가까이 빼야 하지만 나머지는 한 번이면 됩니다.</p>`],
    ["반드시 끝난다", `<p>나머지는 나눈 수보다 늘 작습니다. 뒤의 수가 계속 작아지니 언젠가 0이 됩니다.</p>`],
  ],
  sum: "두 수를 모두 나누는 수는 나머지도 나눈다. 그래서 작은 문제로 바꿔도 답이 같다" },

{ name: "최소공배수",
  head: "두 수를 곱하고 똑같이 든 부분을 한 번 나눈다",
  sub: "버스 두 대가 다시 함께 오는 때를 찾습니다. 하나씩 세어 본 값과 식으로 구한 값이 같은지 보세요.",
  show: () => choose([["12분과 18분", [12, 18]], ["4분과 6분", [4, 6]], ["5분과 7분", [5, 7]]], (p) => play(meetFrames(p))),
  items: [
    ["최소공배수", `<p>두 수의 배수 가운데 처음으로 같아지는 수입니다. 영어 least common multiple을 줄여 LCM이라고 씁니다.</p>`],
    ["왜 나누나", `<p>12는 6 × 2, 18은 6 × 3입니다. 그냥 곱하면 6이 두 번 들어갑니다. 6 × 2 × 3 = 36이면 12로도 18로도 나누어떨어집니다.</p>`],
    ["수가 셋 이상이면", `<p>앞에서부터 둘씩 묶어 갑니다. 최대공약수도 최소공배수도 같은 방법입니다.</p><pre>long result = nums[0];
for (int x : nums) result = lcm(result, x);</pre><p>세 수를 모두 곱해 최대공약수로 한 번 나누면 틀립니다.</p>`],
  ],
  sum: "최소공배수는 a ÷ 최대공약수 × b이다" },

{ name: "곱하면 넘친다",
  head: "먼저 나누고 곱해야 int를 넘치지 않는다",
  sub: "답이 작아도 계산하는 도중에 넘칠 수 있습니다. 0이 들어올 때도 함께 살펴보세요.",
  show: () => choose([["먼저 곱하기", "times"], ["먼저 나누기", "divide"], ["0이 들어오면", "zero"]], (k) => play(k === "zero" ? zeroFrames() : overFrames(k))),
  items: [
    ["안전한 코드", `<pre>long lcm(long a, long b) {
    if (a == 0 || b == 0) return 0;
    return a / gcd(a, b) * b;
}</pre><p>여기서는 <code>gcd</code>도 long을 받게 합니다. 답 자체가 int보다 클 수 있어 long을 씁니다. long도 넘칠 만큼 큰 수라면 <code>Math.multiplyExact</code>로 넘침을 알아챌 수 있습니다.</p>`],
    ["음수가 들어오면", `<p>자바의 <code>%</code>는 앞의 수가 음수이면 음수를 돌려줄 수 있습니다. <code>gcd(4, -6)</code>이 -2가 되기도 합니다. 들어온 수에 <code>Math.abs</code>를 먼저 씌웁니다.</p>`],
    ["이미 있는 것", `<p>자바의 <code>BigInteger</code>에는 <code>gcd</code> 메서드가 있습니다. int와 long에는 없어서 직접 씁니다.</p>`],
  ],
  sum: "나누기를 먼저 하고, 뒤의 수가 0인지부터 본다" },

{ name: "직접 세기",
  head: "백만까지의 수는 서른 번 안에 끝난다",
  sub: "하나씩 줄이며 찾는 방법과 견줘 보고, 가장 오래 걸리는 짝도 넣어 보세요.",
  show: () => choose([["수가 커지면", "pace"], ["가장 느린 짝", "hard"]], (k) => play(k === "pace" ? paceFrames() : hardFrames())),
  items: [
    ["얼마나 빨리 줄어드나", `<p>두 번 나누면 큰 수가 절반보다 작아집니다. 그래서 O(log N)입니다. N은 두 수 가운데 작은 쪽으로 봐도 됩니다.</p>`],
    ["자릿수의 5배", `<p>나누는 횟수가 작은 수 자릿수의 5배를 넘지 않는다는 것이 1844년에 증명되었습니다. 열 자리 수라도 50번 안에 끝납니다.</p>`],
  ],
  sum: "하나씩 줄이면 O(N), 나머지로 줄이면 O(log N)이다" },
];
