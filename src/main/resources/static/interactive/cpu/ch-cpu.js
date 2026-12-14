// 설명용으로 만든 아주 작은 CPU. 화면의 값은 전부 이 CPU 가 명령어를 실행한 결과다
// 명령어: LOAD R 주소 · STORE R 주소 · ADD R R · SUB R R · JZ R 갈곳 · JUMP 갈곳 · HALT
function execute(prog, mem) {
  const s = { pc: 0, r: { R1: 0, R2: 0, R3: 0 }, mem: { ...mem } }, log = [];
  while (log.length < 100) {
    const at = s.pc, [op, a, b] = prog[at];
    const before = { r: { ...s.r }, mem: { ...s.mem } };
    s.pc++;
    const fetched = s.pc;
    let jumped = false;
    if (op === "LOAD") s.r[a] = s.mem[b];
    if (op === "STORE") s.mem[b] = s.r[a];
    if (op === "ADD") s.r[a] += s.r[b];
    if (op === "SUB") s.r[a] -= s.r[b];
    if (op === "JUMP") { s.pc = a; jumped = true; }
    if (op === "JZ" && s.r[a] === 0) { s.pc = b; jumped = true; }
    log.push({ at, op, a, b, before, fetched, jumped, pc: s.pc, r: { ...s.r }, mem: { ...s.mem } });
    if (op === "HALT") break;
  }
  return log;
}
const show1 = ([op, a, b]) => `${op}${a === undefined ? "" : " " + a}${b === undefined ? "" : ", " + (op === "LOAD" || op === "STORE" ? `[${b}]` : b)}`;
const listing = (prog, now) => code(prog.map((x, i) => `${i}: ${show1(x)}`), now);
function parts(v, old = v) {
  const box = (obj, was, unit = "") => cells(Object.entries(obj).map(([k, x]) => cell(x, was && was[k] !== x ? "good" : "", k + unit)));
  return groups([group("CPU 안", cells([cell(v.pc, "on", "PC"), cell(v.ir ?? "—", v.ir ? "" : "empty", "IR")]) + `<div style="height:6px"></div>` + box(v.r, old.r)), group("메모리의 데이터", box(v.mem, old.mem, "번"))]);
}
const meaning = ({ op, a, b, before, r, mem, jumped }) =>
  op === "LOAD" ? `메모리 ${b}번의 값을 ${a}에 가져왔습니다. ${a}의 값은 ${r[a]}입니다.`
  : op === "STORE" ? `${a}의 값을 메모리 ${b}번에 적었습니다. 이제 ${b}번은 ${mem[b]}입니다.`
  : op === "ADD" || op === "SUB" ? `ALU가 계산했습니다. ${before.r[a]} ${op === "ADD" ? "+" : "−"} ${before.r[b]} = ${r[a]}`
  : op === "JUMP" ? `PC를 ${a}으로 덮어썼습니다. 다음에는 ${a}번 명령어로 갑니다.`
  : op === "JZ" ? (jumped ? `${a}가 0입니다. PC를 ${b}로 바꿔 반복을 빠져나갑니다.` : `${a}가 0이 아닙니다. PC를 바꾸지 않고 그대로 다음으로 갑니다.`)
  : "멈추라는 명령어입니다. 프로그램이 끝났습니다.";

// 1. 명령어 하나를 세 단계로
const SUM = [["LOAD", "R1", 10], ["LOAD", "R2", 11], ["ADD", "R1", "R2"], ["STORE", "R1", 12], ["HALT"]];
function cycleFrames() {
  const mem = { 10: 3, 11: 4, 12: 0 }, r0 = { R1: 0, R2: 0 };
  const two = (r) => ({ R1: r.R1, R2: r.R2 });
  const frames = [{ html: listing(SUM, []) + parts({ pc: 0, r: r0, mem }), text: "c = a + b를 하는 프로그램입니다. a는 10번, b는 11번, c는 12번에 있습니다. PC는 다음에 할 명령어의 번호입니다." }];
  execute(SUM, mem).forEach((s) => {
    const was = { pc: s.fetched, ir: s.op, r: two(s.before.r), mem: s.before.mem };
    frames.push({ label: "인출", html: listing(SUM, s.at) + parts(was), text: `${s.at}번 명령어를 꺼내 IR에 넣었습니다. PC는 벌써 다음 번호인 ${s.fetched}입니다.` });
    frames.push({ label: "해석", html: listing(SUM, s.at) + parts(was), text: { LOAD: "'메모리에서 가져오라'는 뜻입니다. 제어 장치가 메모리에 신호를 보냅니다.", STORE: "'메모리에 적으라'는 뜻입니다.", ADD: "'더하라'는 뜻입니다. 제어 장치가 ALU에 일을 맡깁니다.", HALT: "'멈추라'는 뜻입니다." }[s.op] });
    frames.push({ label: "실행", html: listing(SUM, s.at) + parts({ pc: s.pc, ir: s.op, r: two(s.r), mem: s.mem }, was), text: meaning(s) });
  });
  return frames;
}

// 2. 되돌아가면 반복문 — n + … + 1
const LOOP = [["LOAD", "R1", 22], ["LOAD", "R2", 20], ["LOAD", "R3", 21], ["JZ", "R2", 7], ["ADD", "R1", "R2"], ["SUB", "R2", "R3"], ["JUMP", 3], ["STORE", "R1", 22], ["HALT"]];
function loopFrames(n) {
  const mem = { 20: n, 21: 1, 22: 0 };
  return [{ html: listing(LOOP, []) + parts({ pc: 0, r: { R1: 0, R2: 0, R3: 0 }, mem }), text: `${n}부터 1까지 더하는 프로그램입니다. R1은 합, R2는 남은 횟수입니다. 한 번 누를 때마다 명령어 하나를 실행합니다.` },
    ...execute(LOOP, mem).map((s) => ({ label: "명령어 하나 실행", html: listing(LOOP, s.at) + parts({ pc: s.pc, ir: s.op, r: s.r, mem: s.mem }, { r: s.before.r, mem: s.before.mem }), text: meaning(s) }))];
}

// 3. 메모리까지 오가는 길
const ROUTES = {
  fetch: { start: "PC가 가리키는 3번 명령어를 가져오겠습니다.", init: { PC: 3 }, steps: [
    ["MAR ← PC", (s) => (s.MAR = s.PC), "어디를 읽을지 주소를 MAR에 적습니다."],
    ["MBR ← 메모리[MAR]", (s) => { s.MBR = s.M[s.MAR]; s.PC++; }, "메모리가 그 주소의 내용을 MBR로 보냅니다. 그사이 PC는 다음 명령어로 넘어갑니다."],
    ["IR ← MBR", (s) => (s.IR = s.MBR), "가져온 것이 명령어이므로 IR로 옮깁니다."]] },
  load: { start: "LOAD R1, [10]을 실행하겠습니다. 10번에 있는 값을 가져옵니다.", init: { PC: 4, IR: "LOAD R1, [10]" }, steps: [
    ["MAR ← 10", (s) => (s.MAR = 10), "명령어에 적힌 주소 10을 MAR에 적습니다."],
    ["MBR ← 메모리[MAR]", (s) => (s.MBR = s.M[s.MAR]), "메모리가 10번의 값을 MBR로 보냅니다."],
    ["R1 ← MBR", (s) => (s.R1 = s.MBR), "이번에는 데이터이므로 R1로 옮깁니다."]] },
  store: { start: "STORE R1, [12]를 실행하겠습니다. R1의 9를 12번에 적습니다.", init: { PC: 5, IR: "STORE R1, [12]", R1: 9 }, steps: [
    ["MAR ← 12", (s) => (s.MAR = 12), "적을 곳의 주소 12를 MAR에 적습니다."],
    ["MBR ← R1", (s) => (s.MBR = s.R1), "적을 값을 MBR에 올려 둡니다."],
    ["메모리[MAR] ← MBR", (s) => (s.M[s.MAR] = s.MBR), "메모리가 MBR의 값을 12번에 적습니다."]] },
};
function routeFrames(key) {
  const { start, init, steps } = ROUTES[key];
  const s = { PC: "—", MAR: "—", MBR: "—", IR: "—", R1: "—", ...init, M: { 3: "LOAD R1, [10]", 10: 7, 12: 0 } };
  let was = { ...s, M: { ...s.M } };
  const draw = () => {
    const html = groups([group("CPU 안", cells(["PC", "IR", "R1", "MAR", "MBR"].map((k) => cell(s[k], was[k] !== s[k] ? "good" : s[k] === "—" ? "empty" : "", k)))), group("메모리", cells(Object.keys(s.M).map((k) => cell(s.M[k], was.M[k] !== s.M[k] ? "good" : "", k + "번"))))]);
    was = { ...s, M: { ...s.M } };
    return html;
  };
  return [{ html: draw(), text: start }, ...steps.map(([label, f, text]) => { f(s); return { label, html: draw(), text }; })];
}

// 4. 함수에서 돌아올 자리
function callFrames(useStack) {
  const lines = ["main  2: a 부르기", "main  3: 다음 일", "a    10: 일하기", "a    11: b 부르기", "a    12: 다음 일", "a    13: 돌아가기", "b    20: 일하기", "b    21: 돌아가기"];
  const where = { 2: 0, 3: 1, 10: 2, 11: 3, 12: 4, 13: 5, 20: 6, 21: 7 };
  let pc = 2, saved = [];
  const frames = [];
  const snap = (label, text, cls = "") => frames.push({ label, text, html: code(lines, where[pc])
    + group(useStack ? "돌아올 자리를 쌓은 곳 (오른쪽이 맨 위)" : "돌아올 자리를 적는 레지스터 하나", cells(saved.length ? saved.map((x, i) => cell(x, i === saved.length - 1 ? cls || "on" : "")) : [cell("빔", "empty")])) });
  const call = (to) => { useStack ? saved.push(pc + 1) : (saved = [pc + 1]); pc = to; };
  const back = () => { pc = saved.at(-1); if (useStack) saved.pop(); };
  snap("", "main이 a를 부르고, a가 다시 b를 부릅니다. 부른 곳으로 돌아오려면 돌아올 자리를 적어 둬야 합니다.");
  call(10); snap("a 부르기", "돌아올 자리 3을 적고 a로 갔습니다.");
  pc = 11; snap("a에서 일하기", "a가 이제 b를 부르려고 합니다.");
  call(20); snap("b 부르기", useStack ? "돌아올 자리 12를 위에 쌓았습니다. 아래의 3은 그대로 있습니다." : "레지스터가 하나뿐이라 12를 적으면서 3이 지워졌습니다.", useStack ? "" : "bad");
  pc = 21; snap("b에서 일하기", "b의 일이 끝났습니다.");
  back(); snap("b에서 돌아가기", "12로 돌아왔습니다. 여기까지는 문제가 없습니다.");
  pc = 13; snap("a의 남은 일 하기", "a도 끝났습니다. 이제 main으로 돌아가야 합니다.");
  back(); snap("a에서 돌아가기", useStack ? "맨 위에 남은 3을 꺼내 main으로 돌아왔습니다." : "적힌 값이 12라서 다시 a의 중간으로 갔습니다. main으로 영영 돌아갈 수 없습니다.", useStack ? "" : "bad");
  return frames;
}

// 5. 겹쳐서 처리하기. starts 는 명령어마다 인출을 시작하는 박자
const PIPES = { seq: [0, 3, 6, 9], pipe: [0, 1, 2, 3], jump: [0, 1, 4, 5] };
function pipeFrames(key) {
  const starts = PIPES[key], total = starts.at(-1) + 3;
  const names = key === "jump" ? ["명령어 1", "점프", "갈 곳의 1", "갈 곳의 2"] : ["명령어 1", "명령어 2", "명령어 3", "명령어 4"];
  const rows = names.map((name, i) => ({ name, at: (t) => "인해실"[t - starts[i]] || "" }));
  // 점프를 실행하기 전에 미리 꺼내 둔 두 명령어는 버려진다
  if (key === "jump") rows.splice(2, 0, { name: "버린 것", bad: true, at: (t) => ({ 2: "인", 3: "해" })[t] || "" }, { name: "버린 것", bad: true, at: (t) => ({ 3: "인" })[t] || "" });
  return Array.from({ length: total + 1 }, (_, now) => ({
    label: "한 박자 진행",
    html: `<div class="scroll"><table class="mx pipe"><tr><th></th>${Array.from({ length: total }, (_, t) => `<th>${t + 1}</th>`).join("")}</tr>${rows.map((r) => `<tr><th>${r.name}</th>${Array.from({ length: total }, (_, t) => `<td class="${t < now && r.at(t) ? (r.bad ? "x" : "on") : ""}">${t < now ? r.at(t) : ""}</td>`).join("")}</tr>`).join("")}</table></div>` + score(`지난 박자 <b>${now}</b> · 끝난 명령어 <b>${starts.filter((s) => s + 3 <= now).length}</b> / 4`),
    text: !now ? "인은 인출, 해는 해석, 실은 실행입니다. 단계마다 한 박자가 걸린다고 하겠습니다."
      : now === total ? { seq: "12박자가 걸렸습니다. 인출 담당은 나머지 두 박자 동안 놀고 있었습니다.", pipe: "6박자 만에 끝났습니다. 명령어 하나는 여전히 3박자지만, 겹쳐서 처리하니 전체가 빨라졌습니다.", jump: "점프 때문에 두 박자를 버려 8박자가 걸렸습니다." }[key]
      : key === "jump" && now === 4 ? "점프를 실행하고 나서야 다음이 어디인지 알았습니다. 미리 꺼내 둔 명령어 두 개를 버립니다."
      : key === "seq" ? "앞 명령어가 완전히 끝나야 다음 명령어를 꺼냅니다." : "앞 명령어를 해석하는 동안 다음 명령어를 꺼냅니다.",
  }));
}

const CPU = [
{ name: "명령어 하나",
  head: "꺼내고, 알아듣고, 해낸다",
  sub: "CPU는 요리사이고 프로그램은 요리책입니다. 한 줄을 읽고, 무슨 뜻인지 이해하고, 그대로 합니다. 그리고 다음 줄로 넘어갑니다.",
  show: () => play(cycleFrames()),
  items: [
    ["CPU 안의 세 부품", `<table><tr><th>부품</th><th>하는 일</th></tr><tr><td><b>ALU</b> (연산 장치)</td><td>더하기, 빼기, 비교 같은 계산</td></tr><tr><td><b>제어 장치</b></td><td>명령어를 해석하고 다른 부품에 일을 시키기</td></tr><tr><td><b>레지스터</b></td><td>지금 쓰는 값을 담는, CPU 안의 아주 작고 빠른 칸</td></tr></table>`],
    ["특별한 레지스터 두 개", `<ul><li><b>PC</b>(프로그램 카운터): <b>다음에</b> 꺼낼 명령어의 주소. 몇 개를 실행했는지 세는 것이 아닙니다.</li><li><b>IR</b>(명령어 레지스터): <b>지금</b> 처리하고 있는 명령어.</li></ul>`],
    ["한 줄이 네 명령어가 된다", `<p>우리가 쓰는 <code>c = a + b</code> 한 줄은 '가져오기, 가져오기, 더하기, 적기' 네 명령어가 됩니다. 이 CPU의 ALU는 레지스터에 있는 값만 계산할 수 있기 때문입니다.</p><p>ARM이 이런 방식이고, x86처럼 메모리의 값을 바로 더하는 명령어가 있는 CPU도 있습니다.</p>`],
    ["명령어도 메모리에 있다", `<p>명령어와 데이터를 모두 같은 메모리에 숫자로 넣어 두는 것을 <b>프로그램 내장 방식</b>이라고 합니다. 덕분에 회로를 바꾸지 않고 메모리의 내용만 바꿔 다른 프로그램을 돌릴 수 있습니다.</p>`],
  ],
  sum: "CPU는 인출, 해석, 실행을 되풀이한다. 다음에 할 일은 PC가 알고 있다" },

{ name: "반복문의 정체",
  head: "PC를 앞으로 되돌리면 반복문이 된다",
  sub: "CPU에는 '반복'이라는 부품이 없습니다. 번호를 덮어쓰는 명령어가 있을 뿐입니다. PC가 언제 되돌아가는지 지켜보세요.",
  show: () => choose([["3번 반복", 3], ["1번 반복", 1], ["0번 반복", 0]], (n) => play(loopFrames(n))),
  items: [
    ["점프와 조건 점프", `<table><tr><th>명령어</th><th>하는 일</th><th>우리 코드에서는</th></tr><tr><td><code>JUMP 3</code></td><td>무조건 PC를 3으로</td><td>반복문의 처음으로</td></tr><tr><td><code>JZ R2, 7</code></td><td>R2가 0일 때만 PC를 7로</td><td>반복문의 조건, if</td></tr></table>`],
    ["검사는 한 번 더 일어난다", `<p>3번 반복하면 조건 검사는 <b>4번</b> 일어납니다. 마지막 검사에서 '이제 그만'을 알아내기 때문입니다. 위 그림에서 3번 명령어가 몇 번 실행되는지 세어 보세요.</p>`],
    ["PC는 1씩 늘까", `<p>그림에서는 명령어마다 번호를 하나씩 주어 1씩 늘어납니다. 실제로는 주소라서 <b>명령어의 길이만큼</b> 늘어납니다. 명령어가 4바이트라면 4씩 늘어납니다.</p>`],
  ],
  sum: "반복문과 조건문은 PC를 바꾸는 명령어로 만들어진다" },

{ name: "메모리 가는 길",
  head: "주소를 적는 칸과 물건을 받는 칸",
  sub: "CPU가 메모리와 주고받을 때는 중간 칸 두 개를 거칩니다. 창고 창구에 '몇 번 선반'이라고 적어 내고, 옆 칸으로 물건을 받는 것과 같습니다.",
  show: () => choose([["명령어 가져오기", "fetch"], ["값 읽기", "load"], ["값 쓰기", "store"]], (k) => play(routeFrames(k))),
  items: [
    ["MAR과 MBR", `<ul><li><b>MAR</b>(메모리 주소 레지스터): 읽거나 쓸 <b>주소</b></li><li><b>MBR</b>(메모리 버퍼 레지스터): 오가는 <b>내용</b>. MDR이라고도 부릅니다.</li></ul>`],
    ["명령어인지 데이터인지 어떻게 알까", `<p>메모리에는 둘 다 숫자로 들어 있어 겉모습으로는 구분할 수 없습니다. <b>언제 가져왔는지</b>로 갈립니다. 인출 단계에서 가져온 것은 명령어로 여겨 IR로, 실행 단계에서 가져온 것은 데이터로 여겨 레지스터로 보냅니다.</p>`],
  ],
  sum: "주소는 MAR로 보내고, 내용은 MBR로 주고받는다" },

{ name: "돌아올 자리",
  head: "함수가 끝나면 어디로 돌아갈까",
  sub: "함수를 부르는 것도 점프입니다. 다만 돌아올 자리를 적어 둬야 합니다. 한 칸에만 적을 때와 쌓아 둘 때를 비교해 보세요.",
  show: () => choose([["한 칸에만 적기", 0], ["쌓아 두기", 1]], (s) => play(callFrames(s))),
  items: [
    ["콜 스택", `<p>함수를 부를 때마다 돌아올 주소를 위에 쌓고, 끝날 때 맨 위에서 꺼내는 것을 <b>콜 스택</b>이라고 합니다. 마지막에 부른 함수가 먼저 끝나기 때문에 순서가 꼭 맞습니다.</p><p>적어 두는 것은 계산하던 값이 아니라 <b>부른 곳 바로 다음 명령어의 주소</b>입니다. 그 함수가 쓰던 변수들도 함께 쌓입니다.</p>`],
    ["너무 깊이 부르면", `<p>콜 스택의 크기는 정해져 있습니다. 끝나지 않고 계속 부르기만 하면 자리가 모자라 프로그램이 멈춥니다. 이것이 <b>스택 오버플로</b>입니다.</p>`],
    ["레지스터에 적는 CPU도 있다", `<p>ARM은 돌아올 주소를 먼저 레지스터 하나에 적습니다. 빠르기 때문입니다. 그 함수가 또 다른 함수를 부를 때는, 덮어쓰기 전에 스택으로 옮겨 둡니다.</p>`],
  ],
  sum: "돌아올 주소를 쌓아 두면 몇 겹을 불러도 제자리로 돌아온다" },

{ name: "겹쳐서 처리하기",
  head: "빨래가 도는 동안 다음 빨래를 준비한다",
  sub: "인출, 해석, 실행은 서로 다른 부품이 맡습니다. 그렇다면 놀지 않게 겹쳐서 시킬 수 있습니다. 명령어 네 개가 끝나는 데 몇 박자가 걸리는지 비교해 보세요.",
  show: () => choose([["하나씩", "seq"], ["겹쳐서", "pipe"], ["점프가 끼면", "jump"]], (k) => play(pipeFrames(k))),
  items: [
    ["파이프라인", `<p>명령어 처리를 단계로 나눠 겹쳐 돌리는 것을 <b>파이프라인</b>이라고 합니다. 명령어 <b>하나</b>가 끝나는 시간은 줄지 않지만, 같은 시간에 <b>끝나는 개수</b>가 늘어납니다.</p>`],
    ["클럭", `<p>그림의 박자에 해당하는 것이 <b>클럭</b>입니다. 4GHz는 1초에 40억 박자라는 뜻입니다. 클럭이 같아도 한 박자에 끝내는 명령어 수가 다르면 속도가 다릅니다.</p>`],
    ["점프를 미리 맞히기", `<p>점프가 끼면 다음에 무엇을 꺼낼지 알 수 없습니다. 그래서 요즘 CPU는 지난 결과를 보고 <b>어디로 갈지 예측</b>해서 미리 꺼냅니다. 맞으면 이득이고, 틀리면 꺼낸 것을 버립니다.</p>`],
  ],
  sum: "하나를 빨리 끝내는 대신 여러 개를 겹친다. 점프가 그 흐름을 끊는다" },
];
