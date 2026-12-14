const stackBox = (list, cls = "on") => group("콜 스택 (오른쪽이 맨 위)", cells(list.length ? list.map((x, i) => cell(x, i === list.length - 1 ? cls : "")) : [cell("빔", "empty")]));

// 1. 쌓였다가 풀린다
const SUM = ["sum(n)", "    if n == 0: return 0", "    return n + sum(n - 1)"];
function sumFrames(n) {
  const st = [], frames = [];
  let deep = 0;
  const add = (label, text, now, cls) => { deep = Math.max(deep, st.length); frames.push({ label, text, html: code(SUM, now) + stackBox(st, cls) + score(`지금 쌓인 호출 <b>${st.length}</b> · 가장 많을 때 <b>${deep}</b>`) }); };
  add("", `1부터 ${n}까지 더하는 함수입니다. 자기 자신을 부릅니다.`, []);
  (function sum(k) {
    st.push(`sum(${k})`);
    add(`sum(${k}) 부르기`, k ? `${k} + sum(${k - 1})을 계산해야 합니다. 답을 모르니 ${josa(k, "을", "를")} 들고 기다립니다.` : "더 줄일 수 없는 가장 작은 문제입니다. 바로 0을 돌려줄 수 있습니다.", k ? 2 : 1, k ? "on" : "good");
    const r = k ? k + sum(k - 1) : 0;
    st.pop();
    add(`sum(${k}) 끝내기`, k ? `미뤄 둔 덧셈 ${k} + ${r - k} = ${r}. sum(${k})의 답은 ${r}입니다.` : "0을 돌려주고 맨 위에서 빠졌습니다. 이제부터 거꾸로 올라갑니다.", k ? 2 : 1);
    return r;
  })(n);
  return frames;
}

// 2. 멈추지 않으면 — 이 그림의 스택은 8칸
const LIMIT = 8;
const STOPS = {
  ok: { lines: ["f(n)", "    if n == 0: return", "    f(n - 1)"], stop: (n) => n === 0, down: 1, start: "n을 1씩 줄이고 0이면 멈춥니다." },
  none: { lines: ["f(n)", "    f(n - 1)"], stop: () => false, down: 1, start: "멈추는 줄이 없습니다." },
  skip: { lines: ["f(n)", "    if n == 0: return", "    f(n - 2)"], stop: (n) => n === 0, down: 2, start: "멈추는 줄은 있습니다. 그런데 2씩 줄입니다." },
};
function stopFrames(key) {
  const { lines, stop, down, start } = STOPS[key], st = [], frames = [{ html: code(lines, []) + stackBox([]) + score(`스택 <b>0</b> / ${LIMIT}칸`), text: `${start} f(5)를 불러 보겠습니다.` }];
  for (let n = 5; ; n -= down) {
    if (st.length === LIMIT) {
      frames.push({ label: `f(${n}) 부르기`, html: code(lines, lines.length - 1) + stackBox(st, "bad") + score(`스택 <b>${LIMIT}</b> / ${LIMIT}칸`), text: "더 쌓을 자리가 없습니다. 스택 오버플로로 프로그램이 멈춥니다." });
      return frames;
    }
    st.push(`f(${n})`);
    const end = stop(n);
    frames.push({ label: `f(${n}) 부르기`, html: code(lines, end ? 1 : lines.length - 1) + stackBox(st, end ? "good" : "on") + score(`스택 <b>${st.length}</b> / ${LIMIT}칸`),
      text: end ? "0에 닿았습니다. 이제 차례로 끝나며 스택이 비워집니다." : n < 0 && n + down > 0 ? "1 다음이 −1입니다. 0을 건너뛰어 버렸습니다." : n < 0 ? "0에서 점점 멀어지고 있습니다." : "한 칸 더 쌓였습니다." });
    if (end) return frames;
  }
}

// 3. 부르기 전에 쓰기, 부른 뒤에 쓰기
function orderFrames(before) {
  const lines = before ? ["f(n)", "    if n == 0: return", "    print(n)", "    f(n - 1)"] : ["f(n)", "    if n == 0: return", "    f(n - 1)", "    print(n)"];
  const p = lines.indexOf("    print(n)"), c = lines.indexOf("    f(n - 1)");
  const st = [], out = [], frames = [];
  const add = (label, text, now) => frames.push({ label, text, html: code(lines, now) + stackBox(st) + group("화면에 찍힌 것", cells(out.length ? out.map((x) => cell(x, "good")) : [cell("없음", "empty")])) });
  add("", "f(3)을 부르면 무엇이 찍힐까요? 먼저 짐작해 보세요.", []);
  (function f(n) {
    st.push(`f(${n})`);
    add(`f(${n}) 부르기`, n ? (before ? "먼저 찍고 나서 더 작은 것을 부를 차례입니다." : "찍기 전에 더 작은 것부터 불러야 합니다.") : "0이라 아무것도 하지 않고 돌아갑니다.", n ? (before ? p : c) : 1);
    if (n) {
      const print = () => { out.push(n); add(`${n} 찍기`, before ? "내려가는 길에 찍었습니다." : "부른 것이 모두 끝나고 돌아온 뒤에야 찍습니다.", p); };
      if (before) print();
      f(n - 1);
      if (!before) print();
    }
    st.pop();
  })(3);
  add("모두 끝내기", `찍힌 순서는 ${out.join(", ")}입니다.`, []);
  return frames;
}

// 4. 피보나치 — 호출을 실제로 세어 모은다
function fibCalls(n, memo) {
  const calls = [], saved = {};
  (function fib(k) {
    const hit = memo && k in saved;
    calls.push({ k, hit });
    if (k < 2) return k;
    if (hit) return saved[k];
    return (saved[k] = fib(k - 1) + fib(k - 2));
  })(n);
  return calls;
}
// 큰 n 은 목록을 쌓으면 메모리를 많이 써서 횟수만 센다
const fibCount = (n) => (n < 2 ? 1 : 1 + fibCount(n - 1) + fibCount(n - 2));
function fibFrames(memo) {
  const n = 5, calls = fibCalls(n, memo), count = Array(n + 1).fill(0);
  const draw = (k) => cells(count.map((c, i) => cell(`fib(${i})`, i === k ? (c > 1 ? "bad" : "good") : "", c ? `${c}번` : "—")).reverse()) + score(`지금까지 부른 횟수 <b>${count.reduce((a, b) => a + b)}</b>`);
  return [{ html: draw(-1), text: "앞의 두 수를 더하는 피보나치 수입니다. fib(5) = fib(4) + fib(3)처럼 두 갈래로 갈라집니다." }, ...calls.map(({ k, hit }) => {
    count[k]++;
    return { label: `fib(${k}) 부르기`, html: draw(k), text: hit ? `적어 둔 fib(${k})의 답을 바로 썼습니다. 아래로 더 내려가지 않습니다.` : count[k] > 1 && k > 1 ? `fib(${k})는 벌써 ${count[k]}번째입니다. 같은 계산을 처음부터 다시 합니다.` : k < 2 ? `fib(${k})는 바로 답할 수 있습니다.` : `fib(${k})를 처음 계산합니다.` };
  })];
}

// 5. 얼마나 깊어지나 — 2의 n제곱
const path = (n, half) => { const list = [n]; while (n) list.push((n = half ? Math.floor(n / 2) : n - 1)); return list; };
function depthFrames(half) {
  const list = path(10, half);
  return [0, ...list.keys()].map((_, i) => ({
    label: i ? `pow(${list[i - 1]}) 부르기` : "",
    html: code(half ? ["pow(n)", "    if n == 0: return 1", "    반 = pow(n ÷ 2)", "    return 반 × 반 (홀수면 × 2)"] : ["pow(n)", "    if n == 0: return 1", "    return 2 × pow(n - 1)"], i ? (list[i - 1] ? 2 : 1) : []) + stackBox(list.slice(0, i).map((x) => `pow(${x})`)) + score(`쌓인 호출 <b>${i}</b>`),
    text: !i ? "2를 10번 곱한 값을 구합니다." : i === 1 ? "처음 문제입니다. 아직 줄어들지 않았습니다." : i === list.length ? `${i}칸 만에 끝에 닿았습니다.` : half ? "문제가 절반이 되었습니다." : "문제가 1만큼 줄었습니다.",
  }));
}

const RECURSION = [
{ name: "쌓였다가 풀린다",
  head: "답을 모르면 들고 기다린다",
  sub: "줄 맨 앞까지 몇 명인지 궁금할 때, 앞사람에게 물어보면 그 사람도 앞사람에게 묻습니다. 맨 앞사람이 '0명'이라고 하면 1씩 더해지며 답이 돌아옵니다.",
  show: () => choose([["sum(3)", 3], ["sum(5)", 5]], (n) => play(sumFrames(n))),
  items: [
    ["꼭 있어야 하는 두 부분", `<table><tr><th>부분</th><th>하는 일</th></tr><tr><td><b>기저 조건</b></td><td>더 줄이지 않고 바로 답하는 가장 작은 문제</td></tr><tr><td><b>재귀 단계</b></td><td>문제를 조금 줄여 자기 자신에게 맡기기</td></tr></table><p>자기 자신을 부르는 함수를 <b>재귀 함수</b>라고 합니다. 큰 문제를 <b>같은 모양의 더 작은 문제</b>로 바꿔 푸는 방법입니다.</p>`],
    ["쌓이는 칸에는 무엇이 있을까", `<p>함수를 부를 때마다 콜 스택에 <b>프레임</b>이 하나씩 쌓입니다. 프레임에는 그 호출의 매개변수, 지역 변수, 돌아올 주소가 들어 있습니다. 그래서 <code>n</code>이라는 이름이 같아도 호출마다 값이 따로입니다.</p>`],
    ["공간 복잡도는 깊이로 센다", `<p>sum(n)은 호출이 n + 1개 동시에 쌓입니다. 반복문으로 더하면 추가 공간이 O(1)이지만, 이 재귀는 <b>O(n)</b>입니다.</p>`],
  ],
  sum: "내려가며 쌓고, 가장 작은 문제에 닿은 뒤 올라오며 계산한다" },

{ name: "멈추지 않으면",
  head: "멈추는 줄이 있어도 닿지 못하면 소용없다",
  sub: "이 그림의 스택은 8칸입니다. 세 함수 중 무사히 끝나는 것은 하나뿐입니다.",
  show: () => choose([["올바른 재귀", "ok"], ["멈추는 줄이 없음", "none"], ["건너뛰어 버림", "skip"]], (k) => play(stopFrames(k))),
  items: [
    ["확인할 것 두 가지", `<ol><li>기저 조건이 있는가</li><li>부를 때마다 <b>기저 조건 쪽으로 반드시 가까워지는가</b></li></ol><p>건너뛸 수 있다면 <code>n == 0</code> 대신 <code>n &lt;= 0</code>처럼 넉넉하게 잡습니다.</p>`],
    ["맞게 짜도 터질 수 있다", `<p>스택의 크기는 정해져 있습니다. 2026년 11월에 제 PC(윈도우 11, 자바 25, 기본 설정)에서 <code>sum(n)</code>은 약 8천~1만 2천 번째 호출에서 터졌습니다. 실행할 때마다 달랐습니다.</p><p>그러니 숫자를 외우기보다 <b>깊이가 입력만큼 깊어지는지</b>를 봅니다. 10만 단계가 될 수 있다면 반복문으로 바꿉니다.</p>`],
  ],
  sum: "기저 조건이 있는지, 그리고 정말 그쪽으로 줄어드는지를 본다" },

{ name: "앞에 쓸까 뒤에 쓸까",
  head: "한 줄의 위치가 순서를 뒤집는다",
  sub: "화면에 찍는 줄을 부르기 전에 둘 때와 부른 뒤에 둘 때를 비교해 보세요. 나머지는 똑같습니다.",
  show: () => choose([["부르기 전에 찍기", 1], ["부른 뒤에 찍기", 0]], (b) => play(orderFrames(b))),
  items: [
    ["내려갈 때와 올라올 때", `<p>부르기 <b>전</b>의 코드는 내려가는 길에, 부른 <b>뒤</b>의 코드는 올라오는 길에 실행됩니다. 올라올 때는 가장 깊은 것부터라 순서가 거꾸로입니다.</p>`],
    ["폴더 지우기로 생각해 보기", `<p>폴더 이름을 훑어 출력할 때는 바깥부터 보여 주니 <b>부르기 전</b>에 씁니다. 폴더를 지울 때는 안쪽을 먼저 비워야 하니 <b>부른 뒤</b>에 지웁니다.</p>`],
  ],
  sum: "부르기 전은 바깥부터, 부른 뒤는 가장 깊은 곳부터 실행된다" },

{ name: "같은 계산 되풀이",
  head: "깊이는 얕은데 호출이 너무 많다",
  sub: "fib(5)를 구하는 동안 같은 계산을 몇 번이나 다시 하는지 세어 보세요. 한 번 구한 답을 적어 두면 얼마나 줄어들까요?",
  show: () => choose([["그냥 부르기", 0], ["답을 적어 두기", 1]], (m) => play(fibFrames(m))),
  items: [
    ["호출 수가 폭발한다", `<table><tr><th></th><th>그냥 부르기</th><th>적어 두기</th></tr>${[5, 10, 20, 30].map((n) => `<tr><td>fib(${n})</td><td>${fibCount(n).toLocaleString("ko-KR")}번</td><td>${fibCalls(n, true).length}번</td></tr>`).join("")}</table><p>이 표는 지금 이 페이지가 실제로 불러서 센 값입니다. n이 1 늘 때마다 호출이 약 1.6배가 됩니다.</p>`],
    ["메모이제이션", `<p>한 번 구한 답을 적어 두고 다시 쓰는 것을 <b>메모이제이션</b>이라고 합니다. 각 값을 한 번씩만 계산하니 O(n)으로 줄어듭니다. 동적 계획법의 출발점입니다.</p>`],
    ["적어 두어도 깊이는 그대로다", `<p>fib(100000)을 메모이제이션으로 처음 부르면, 호출 수는 약 20만 번으로 줄어도 <b>깊이는 약 10만</b>입니다. 직접 해 보니 7,643단계에서 스택 오버플로가 났습니다.</p><p>깊이까지 없애려면 작은 값부터 <b>반복문으로 채워 올라갑니다.</b></p>`],
  ],
  sum: "시간은 호출 수로, 공간은 깊이로 센다. 적어 두기는 호출 수만 줄인다" },

{ name: "반씩 줄이기",
  head: "어떻게 줄이느냐가 깊이를 정한다",
  sub: "2를 10번 곱하는 두 방법입니다. 1씩 줄일 때와 반씩 줄일 때 몇 칸이 쌓이는지 비교해 보세요.",
  show: () => choose([["1씩 줄이기", 0], ["반씩 줄이기", 1]], (h) => play(depthFrames(h))),
  items: [
    ["n이 100만이라면", `<table><tr><th>방법</th><th>쌓이는 호출</th></tr><tr><td>1씩 줄이기</td><td>${path(1e6, false).length.toLocaleString("ko-KR")}</td></tr><tr><td>반씩 줄이기</td><td>${path(1e6, true).length}</td></tr></table><p>반씩 줄이면 깊이가 <b>O(log n)</b>이라 스택 걱정이 거의 없습니다.</p>`],
    ["재귀와 반복문, 무엇을 쓸까", `<table><tr><th>재귀가 잘 맞는 곳</th><th>반복문이 나은 곳</th></tr><tr><td>폴더나 트리처럼 모양이 스스로 되풀이되는 것</td><td>단순히 차례로 세거나 더하는 것</td></tr><tr><td>반씩 나누는 정렬과 탐색</td><td>깊이가 입력만큼 깊어지는 것</td></tr></table><p>모든 재귀는 반복문과 직접 만든 스택으로 바꿀 수 있습니다. 콜 스택이 하던 일을 내가 만든 스택이 대신하는 것입니다.</p>`],
  ],
  sum: "문제가 같은 모양으로 쪼개지고 빨리 작아질 때 재귀가 빛난다" },
];
