// 1. 같은 일을 하는 명령. 명령 하나 = [글자, 안에서 하는 일들]. tmp 는 프로그램이 볼 수 없는 CPU 안의 임시 자리
const DOES = {
  x86: { mem: { x: 5 }, prog: [["add [x], 1", [["load", "tmp", "x"], ["add", "tmp", "tmp", 1], ["store", "tmp", "x"]]]] },
  arm: { mem: { x: 5 }, prog: [["ldr w0, [x]", [["load", "w0", "x"]]], ["add w0, w0, 1", [["add", "w0", "w0", 1]]], ["str w0, [x]", [["store", "w0", "x"]]]] },
  sum: { mem: { a: 3, b: 4, c: 0 }, prog: [["ldr w0, [a]", [["load", "w0", "a"]]], ["ldr w1, [b]", [["load", "w1", "b"]]], ["add w0, w0, w1", [["add", "w0", "w0", "w1"]]], ["str w0, [c]", [["store", "w0", "c"]]]] },
};
function work({ mem, prog }) {
  const log = [];
  let m = { ...mem }, r = {}, trips = 0;
  prog.forEach(([, ops], line) => ops.forEach(([op, a, b, c]) => {
    if (op === "load") { r = { ...r, [a]: m[b] }; trips++; }
    if (op === "add") r = { ...r, [a]: r[b] + (typeof c === "number" ? c : r[c]) };
    if (op === "store") { m = { ...m, [b]: r[a] }; trips++; }
    log.push({ line, op, a, b, c, m, r, trips });
  }));
  return log;
}
function workFrames(key) {
  const { mem, prog } = DOES[key], log = work(DOES[key]), lines = prog.map(([t]) => t);
  const where = (r) => (r === "tmp" ? "CPU 안 임시 자리" : r);
  const view = (m, r, line, hot, hotR) => code(lines, line) + groups([
    group("CPU", cells(Object.keys(r).length ? Object.entries(r).map(([k, v]) => cell(v, k === hotR ? "on" : "", where(k))) : [cell("빔", "empty")])),
    group("메모리", cells(Object.entries(m).map(([k, v]) => cell(v, k === hot ? "on" : "", k))))]);
  const goal = key === "sum" ? "메모리의 a와 b를 더해 c에 넣으려고 합니다." : "메모리에 있는 x를 1 늘리려고 합니다.";
  return [{ html: view(mem, {}, -1), text: `${goal} 필요한 명령은 ${prog.length}개입니다.` },
    ...log.map((e, i) => ({
      label: { load: "메모리에서 읽기", add: "더하기", store: "메모리에 쓰기" }[e.op],
      html: view(e.m, e.r, e.line, e.op === "load" || e.op === "store" ? e.b : "", e.op === "store" ? "" : e.a) + (i === log.length - 1 ? score(`명령 <b>${prog.length}개</b> · 메모리에 다녀온 횟수 <b>${e.trips}번</b>`) : ""),
      text: (e.op === "load" ? `메모리의 ${e.b}에서 ${josa(e.r[e.a], "을", "를")} 읽어 CPU 안으로 가져옵니다.` : e.op === "add" ? `CPU 안에서 더해 ${josa(e.r[e.a], "이", "가")} 됩니다.` : `${josa(e.r[e.a], "을", "를")} 메모리의 ${e.b}에 씁니다.`)
        + (key === "x86" ? (i < log.length - 1 ? " 아직 같은 명령 안입니다." : " 명령은 하나였지만 안에서는 세 가지 일을 했습니다.") : i === log.length - 1 ? " 명령 하나가 한 가지 일만 했습니다." : ""),
    }))];
}

// 2. 명령의 길이. 실제 기계어 바이트이고, 하는 일은 양쪽이 같다(받은 값 + 5 + 1 을 돌려준다)
const BYTES = {
  arm: "a1 00 80 52 00 00 01 0b 00 04 00 11 c0 03 5f d6".split(" "),
  x86: "b8 05 00 00 00 01 f8 83 c0 01 c3".split(" "),
};
const X86_LEN = { b8: 5, "01": 2, 83: 3, c3: 1 };
const MEANS = ["5 넣기", "더하기", "1 더하기", "돌아가기"];
// 걸음마다 새로 알아낸 명령의 시작 자리. 길이가 같으면 한 번에, 다르면 앞 명령을 봐야 다음 자리를 안다
function starts(kind) {
  const b = BYTES[kind];
  if (kind === "arm") return [b.flatMap((_, i) => (i % 4 ? [] : [i]))];
  const steps = [];
  for (let at = 0; at < b.length; at += X86_LEN[b[at]]) steps.push([at]);
  return steps;
}
function lengthFrames(kind) {
  const b = BYTES[kind], steps = starts(kind), all = steps.flat();
  // 찾은 명령은 따로 묶고, 나머지는 아직 끊지 못한 한 덩어리로 둔다
  const view = (known, fresh = []) => {
    const cut = known.length === all.length ? b.length : all[known.length], bytes = (from, to, cls) => cells(b.slice(from, to).map((x) => cell(x, cls)));
    return groups([...known.map((s, k) => group(`${k + 1}번 · ${MEANS[k]}`, bytes(s, all[k + 1] ?? b.length, fresh.includes(s) ? "on" : "done"))), ...(cut < b.length ? [group("어디서 끊어질까", bytes(cut, b.length, ""))] : [])]);
  };
  const fr = [{ html: view([]), text: `명령 ${all.length}개가 메모리에 바이트로 이어져 있습니다. 여러 명령을 한꺼번에 읽으려면 어디서 끊어지는지부터 알아야 합니다.` }];
  steps.forEach((s, i) => {
    const known = steps.slice(0, i + 1).flat(), last = i === steps.length - 1, k = all.indexOf(s[0]), len = (all[k + 1] ?? b.length) - s[0];
    fr.push({ label: s.length > 1 ? "4바이트씩 끊기" : `${k + 1}번 명령 읽기`, html: view(known, s) + (last ? score(`명령 ${all.length}개의 자리를 아는 데 <b>${steps.length}걸음</b> · 크기 <b>${b.length}바이트</b>`) : ""),
      text: s.length > 1 ? `모두 4바이트이니 시작하는 자리 ${all.length}곳을 보지 않고도 압니다. 명령 ${all.length}개를 동시에 읽기 시작할 수 있습니다.`
        : `"${MEANS[k]}" 명령이고 ${len}바이트입니다. ${last ? "네 걸음 만에 다 찾았습니다. 대신 전체 크기는 더 작습니다." : "이것을 알아야 다음 명령이 어디서 시작하는지 압니다."}` });
  });
  return fr;
}

// 3. 같은 명령, 다른 칩. 레지스터마다 한 번만 쓰므로 앞 값이 나왔는지만 보면 된다
const PROGRAM = [
  { to: "r1", text: "r1 = 2", from: [], run: () => 2 },
  { to: "r2", text: "r2 = r1 + 3", from: ["r1"], run: (r) => r.r1 + 3 },
  { to: "r3", text: "r3 = r1 + r2", from: ["r1", "r2"], run: (r) => r.r1 + r.r2 },
  { to: "r4", text: "r4 = 10", from: [], run: () => 10 },
  { to: "r5", text: "r5 = r4 + 1", from: ["r4"], run: (r) => r.r4 + 1 },
  { to: "r6", text: "r6 = r3 + r5", from: ["r3", "r5"], run: (r) => r.r3 + r.r5 },
];
const CHIPS = { small: { width: 1, skip: false }, wide: { width: 2, skip: false }, smart: { width: 2, skip: true } };
function runChip({ width, skip }, prog = PROGRAM) {
  let regs = {}, left = prog.map((_, i) => i);
  const turns = [];
  while (left.length) {
    const now = [];
    for (const i of left) {
      if (now.length === width) break;
      if (prog[i].from.every((k) => k in regs)) now.push(i);
      else if (!skip) break;
    }
    regs = { ...regs, ...Object.fromEntries(now.map((i) => [prog[i].to, prog[i].run(regs)])) };
    left = left.filter((i) => !now.includes(i));
    turns.push({ now, regs });
  }
  return turns;
}
function chipFrames(key) {
  const chip = CHIPS[key], turns = runChip(chip), lines = PROGRAM.map((p, i) => `${i + 1}  ${p.text}`);
  const view = (n) => code(lines, n ? turns[n - 1].now : []) + group("박자마다 실행한 명령", cells(n ? turns.slice(0, n).map((t, i) => cell(t.now.map((x) => x + 1).join(" · "), i === n - 1 ? "on" : "done", `${i + 1}박자`)) : [cell("없음", "empty")]));
  const who = { small: "한 박자에 하나씩 실행하는 작은 칩입니다.", wide: "한 박자에 두 개까지, 적힌 순서대로 실행하는 칩입니다.", smart: "한 박자에 두 개까지, 준비된 명령을 먼저 실행하는 칩입니다." }[key];
  return [{ html: view(0), text: `${who} 명령 ${PROGRAM.length}줄은 세 칩에서 모두 같습니다.` },
    ...turns.map((t, i) => {
      const nums = t.now.map((x) => x + 1), last = i === turns.length - 1, jump = t.now.some((x) => turns.slice(i + 1).some((u) => u.now.some((y) => y < x)));
      return { label: `${i + 1}박자`, html: view(i + 1) + (last ? score(`걸린 시간 <b>${turns.length}박자</b> · 결과 r6 = <b>${t.regs.r6}</b>`) : ""),
        text: `${nums.join("번과 ")}번을 실행합니다. ${last ? "마지막 결과는 어느 칩에서나 같습니다." : jump ? "앞 줄이 아직 남았지만, 기다릴 값이 없는 줄이라 먼저 했습니다." : chip.width > 1 && nums.length === 1 ? "다음 줄은 이번에 나오는 값이 필요해서 함께 할 수 없습니다." : "값은 다음 박자부터 쓸 수 있습니다."}` };
    })];
}

// 4. 다른 명령 집합의 컴퓨터로 옮기기. 컴퓨터는 ARM 이고, 파일에는 어느 명령 집합용인지 적혀 있다
const MOVE = {
  copy: { made: "x86-64", helper: null },
  build: { made: "ARM64", helper: null },
  translate: { made: "x86-64", helper: { reads: "x86-64", name: "번역기" } },
  java: { made: "바이트코드", helper: { reads: "바이트코드", name: "ARM용 JVM" } },
};
const HOST = "ARM64";
const launch = ({ made, helper }) => (made === HOST ? "직접" : helper && helper.reads === made ? helper.name : null);
function moveFrames(key) {
  const x = MOVE[key], how = launch(x);
  const view = (n) => groups([group("소스 코드", cells([cell("main", n === 0 ? "on" : "")])),
    group("실행 파일", cells([n > 0 ? cell("app", n === 1 ? "on" : "", `${x.made}용`) : cell("없음", "empty")])),
    group(`${HOST} 컴퓨터`, cells([n > 1 ? cell(n > 2 ? (how ? "실행됨" : "거절") : "app", n > 2 ? (how ? "good" : "bad") : "on", n > 2 && how && how !== "직접" ? how : `CPU는 ${HOST}`) : cell("빔", "empty", `CPU는 ${HOST}`)]))]);
  return [{ html: view(0), text: "같은 소스 코드를 ARM 컴퓨터에서 실행하려고 합니다." },
    { label: "컴파일", html: view(1), text: { copy: "늘 쓰던 x86 PC에서 컴파일했습니다. 파일에는 x86-64 명령이 들어 있습니다.", build: "이번에는 ARM용으로 다시 컴파일했습니다. 소스 코드는 그대로입니다.", translate: "x86 PC에서 컴파일한 파일입니다. 소스 코드가 없어 다시 만들 수 없다고 해 봅시다.", java: "자바 컴파일러는 CPU의 명령이 아니라 바이트코드를 만듭니다." }[key] },
    { label: "ARM 컴퓨터로 옮기기", html: view(2), text: "파일을 복사했습니다. 복사는 어떤 파일이든 됩니다." },
    { label: "실행하기", html: view(3) + score(how ? `결과 <b>실행됨</b> · ${how === "직접" ? "CPU가 직접 읽음" : `${how} 사용`}` : "결과 <b>exec format error</b>"),
      text: { copy: "운영체제가 파일에 적힌 명령 집합을 보고 거절합니다. 이 CPU는 x86-64 명령을 모릅니다.", build: "파일의 명령과 CPU의 명령 집합이 같아 그대로 실행됩니다.", translate: "번역기가 x86-64 명령을 ARM 명령으로 바꿔 실행합니다. 번역하는 만큼 느려질 수 있습니다.", java: "JVM이 바이트코드를 ARM 명령으로 바꿔 실행합니다. 파일은 그대로지만 JVM은 ARM용이어야 합니다." }[key] }];
}

// 5. 큰 코어와 작은 코어. 빠르기와 전기는 설명을 위해 정한 값이다
const CORES = { big: { name: "큰 코어", speed: 3, power: 6 }, little: { name: "작은 코어", speed: 1, power: 1 } };
const TASKS = [{ name: "게임", size: 6, by: 2, heavy: true }, { name: "음악", size: 3, by: 12 }, { name: "알림", size: 2, by: 12 }];
function assign(policy, tasks = TASKS) {
  const free = { big: 0, little: 0 };
  return tasks.map((t) => {
    const core = policy === "mix" ? (t.heavy ? "big" : "little") : policy, from = free[core], end = from + Math.ceil(t.size / CORES[core].speed);
    free[core] = end;
    return { ...t, core, from, end, ok: end <= t.by, cost: (end - from) * CORES[core].power };
  });
}
function coreFrames(policy) {
  const done = assign(policy), used = Object.keys(CORES).filter((c) => policy === "mix" || c === policy);
  const view = (n) => groups(used.map((c) => group(CORES[c].name, cells(n && done.slice(0, n).some((t) => t.core === c)
    ? done.slice(0, n).filter((t) => t.core === c).flatMap((t) => Array.from({ length: t.end - t.from }, (_, i) => cell(t.name, t === done[n - 1] ? (t.ok ? "on" : "bad") : "done", t.from + i + 1))) : [cell("쉼", "empty")]))));
  const sum = (n) => done.slice(0, n).reduce((a, t) => a + t.cost, 0);
  return [{ html: group("할 일", cells(TASKS.map((t) => cell(t.name, "", `${t.by}칸 안에`)))), text: "게임 화면은 급하고 무겁습니다. 음악과 알림은 가볍고 급하지 않습니다. 시간은 칸으로 셉니다." },
    ...done.map((t, i) => ({ label: `${t.name} 맡기기`, html: view(i + 1) + score(i === done.length - 1 ? `제시간에 끝난 일 <b>${done.filter((x) => x.ok).length}개</b> · 쓴 전기 <b>${sum(i + 1)}</b>` : `쓴 전기 ${sum(i + 1)}`),
      text: `${CORES[t.core].name}가 ${josa(t.name, "을", "를")} ${t.end}번째 칸에 끝냅니다. 전기를 ${t.cost}만큼 썼습니다. ${t.ok ? "제시간입니다." : `${t.by}칸 안에 끝내야 하니 늦어서 화면이 끊깁니다.`}` }))];
}

const ARM = [
{ name: "나눠서 하기",
  head: "명령 하나에 한 가지 일만 시킨다",
  sub: "CPU가 알아듣는 명령의 목록을 명령 집합이라고 합니다. PC의 x86과 스마트폰의 ARM은 목록이 다릅니다. \"장 봐서 요리해\"라고 한 번에 말할지, \"장 봐\", \"요리해\"로 나눠 말할지의 차이입니다.",
  show: () => choose([["x86처럼 한 번에", "x86"], ["ARM처럼 나눠서", "arm"], ["ARM으로 두 값 더하기", "sum"]], (k) => play(workFrames(k))),
  items: [
    ["RISC와 CISC", `<p>명령을 단순하게 만들고 여러 개로 나눠 쓰는 방식을 RISC, 한 명령이 여러 일을 할 수 있는 방식을 CISC라고 합니다. ARM은 RISC, x86은 CISC로 분류합니다.</p>`],
    ["load/store 구조", `<p>ARM에서 계산 명령은 CPU 안의 레지스터만 씁니다. 메모리는 읽는 명령(<code>ldr</code>)과 쓰는 명령(<code>str</code>)으로만 다룹니다.</p>`],
    ["메모리에 가는 횟수는 같다", `<p>x를 1 늘리는 일은 어느 쪽이든 한 번 읽고 한 번 써야 합니다. 명령의 개수가 많다고 그만큼 느린 것은 아닙니다.</p>`],
    ["x86도 안에서는 나눈다", `<p>요즘 x86 CPU는 복잡한 명령을 읽은 뒤 더 작은 동작(마이크로 연산)으로 쪼개 실행합니다. 겉의 명령은 달라도 안의 모습은 많이 비슷해졌습니다.</p>`],
  ],
  sum: "ARM은 메모리 읽기, 계산, 쓰기를 서로 다른 명령으로 나누는 RISC 방식이다" },

{ name: "명령의 길이",
  head: "길이가 같으면 한꺼번에 끊을 수 있다",
  sub: "빠른 CPU는 명령을 여러 개씩 한꺼번에 읽습니다. 그러려면 다음 명령이 어디서 시작하는지 알아야 합니다. 받은 값에 5와 1을 더해 돌려주는 같은 프로그램을 두 기계어로 비교합니다.",
  show: () => choose([["ARM · 모두 4바이트", "arm"], ["x86 · 길이가 제각각", "x86"]], (k) => play(lengthFrames(k))),
  items: [
    ["고정 길이의 좋은 점", `<p>64비트 ARM의 명령은 모두 4바이트입니다. 시작하는 자리가 정해져 있어, 명령을 해석하는 회로를 여러 개 나란히 두기 쉽습니다.</p>`],
    ["가변 길이의 좋은 점", `<p>x86의 명령은 1바이트에서 15바이트까지입니다. 짧은 명령은 짧게 적을 수 있어 프로그램이 작아지기도 합니다.</p>`],
    ["실제 x86은 한 걸음씩만 하지 않는다", `<p>위 그림은 왜 어려운지만 보여 줍니다. 실제 x86 CPU는 길이를 미리 짐작해 나란히 해석하고, 해석한 결과를 캐시에 넣어 다시 씁니다. 그만큼 회로가 복잡해집니다.</p>`],
    ["ARM에도 짧은 명령이 있다", `<p>작은 기기에 쓰는 Thumb 명령은 2바이트와 4바이트를 섞어 씁니다. 메모리가 적은 곳에서 프로그램 크기를 줄이기 위해서입니다.</p>`],
  ],
  sum: "64비트 ARM은 모든 명령이 4바이트라 여러 명령을 한꺼번에 해석하기 쉽다" },

{ name: "같은 명령, 다른 칩",
  head: "명령은 약속이고, 만드는 방법은 회사마다 다르다",
  sub: "ARM이라는 이름의 칩은 여러 회사가 만듭니다. 알아듣는 명령은 같지만 속은 다릅니다. 같은 여섯 줄을 서로 다른 칩에 넣어 보세요.",
  show: () => choose([["한 번에 하나", "small"], ["한 번에 둘", "wide"], ["둘씩 · 준비된 것부터", "smart"]], (k) => play(chipFrames(k))),
  items: [
    ["명령 집합과 내부 설계", `<p>어떤 명령이 있고 결과가 무엇인지 정한 약속이 명령 집합(ISA)입니다. 그 약속을 회로로 지키는 방법이 내부 설계(마이크로아키텍처)입니다. 같은 명령 집합의 칩끼리는 속도와 전기 사용량이 달라도 결과가 같습니다.</p>`],
    ["ARM은 칩 대신 설계를 판다", `<p>ARM은 오랫동안 칩을 직접 팔지 않고 설계를 빌려주는 방식으로 사업해 왔습니다.</p><table><tr><th>빌리는 것</th><th>칩 회사가 하는 일</th></tr><tr><td>완성된 코어 설계(Cortex 등)</td><td>가져다 다른 부품과 합쳐 칩을 만듦</td></tr><tr><td>명령 집합을 쓸 권리</td><td>코어를 직접 설계함(예: 애플)</td></tr></table>`],
    ["준비된 것부터 실행하기", `<p>적힌 순서와 달리, 필요한 값이 준비된 명령부터 실행하는 것을 비순차 실행이라고 합니다. 결과는 순서대로 한 것과 같게 맞춥니다.</p>`],
    ["이름의 뜻", `<p>1980년대 영국 에이콘(Acorn)이 만들 때는 Acorn RISC Machine이었고, 나중에 Advanced RISC Machine으로 바뀌었습니다.</p>`],
  ],
  sum: "같은 명령 집합을 쓰는 칩은 결과가 같고, 빠르기와 전기 사용량은 내부 설계가 정한다" },

{ name: "그대로 옮기면",
  head: "CPU가 다르면 실행 파일도 다르다",
  sub: "x86 PC에서 만든 프로그램을 ARM 노트북이나 ARM 서버로 옮기면 어떻게 될까요? 네 가지 방법을 눌러 보세요.",
  show: () => choose([["파일만 복사", "copy"], ["다시 컴파일", "build"], ["번역기 쓰기", "translate"], ["자바 프로그램", "java"]], (k) => play(moveFrames(k))),
  items: [
    ["도커 이미지도 마찬가지", `<p>이미지 안에는 실행 파일이 들어 있어 CPU에 맞아야 합니다. ARM 맥에서 만든 이미지를 x86 서버에서 실행하면 같은 오류가 날 수 있습니다. <code>docker build --platform linux/amd64</code>처럼 대상을 정하거나 두 가지를 모두 담은 이미지를 만듭니다.</p>`],
    ["소스를 고쳐야 할 때", `<p>대부분은 다시 컴파일하면 됩니다. 어셈블리를 직접 쓴 부분이나 x86 전용 명령을 쓴 부분은 고쳐야 합니다. 자바 프로그램도 C로 만든 라이브러리를 함께 쓴다면 ARM용이 필요합니다.</p>`],
    ["ARM끼리는 다 통할까", `<p>CPU가 같은 명령을 알아들어도 운영체제가 다르면 실행되지 않습니다. 운영체제를 옮길 때도 화면이나 통신 장치가 기기마다 달라 그 기기에 맞는 드라이버가 필요합니다.</p>`],
    ["숨어 있던 버그", `<p>ARM은 메모리에 읽고 쓰는 순서를 x86보다 자유롭게 바꿀 수 있습니다. 동기화를 빠뜨린 멀티스레드 코드가 x86에서는 멀쩡해 보이다가 ARM에서 틀릴 수 있습니다.</p>`],
  ],
  sum: "실행 파일은 명령 집합에 묶여 있어서 다시 컴파일하거나, 번역기나 JVM이 사이에서 바꿔 줘야 한다" },

{ name: "큰 코어와 작은 코어",
  head: "급한 일만 큰 코어에 맡긴다",
  sub: "스마트폰은 빠르면서도 배터리가 오래가야 합니다. 가까운 곳에 짐 하나를 나르는데 트럭을 쓰면 낭비입니다. 그래서 한 칩에 성격이 다른 코어를 함께 넣습니다.",
  show: () => choose([["큰 코어만", "big"], ["작은 코어만", "little"], ["나눠 맡기기", "mix"]], (k) => play(coreFrames(k))),
  items: [
    ["그림에서 정한 값", `<p>큰 코어는 3배 빠르지만 같은 시간에 전기를 6배 쓴다고 정했습니다. 실제 비율은 칩마다 다릅니다. 같은 일을 할 때 큰 코어가 전기를 더 쓴다는 점이 중요합니다.</p>`],
    ["big.LITTLE", `<p>ARM이 이 방식에 붙인 이름입니다. 두 코어는 같은 명령을 알아들으므로, 운영체제가 프로그램을 한쪽에서 다른 쪽으로 옮길 수 있습니다.</p>`],
    ["누가 나누나", `<p>운영체제의 스케줄러가 정합니다. 일이 얼마나 무거운지와 전기를 얼마나 쓸지 함께 따져 코어를 고릅니다.</p>`],
    ["ARM이라서 전기를 덜 쓸까", `<p>명령 집합만으로 정해지지는 않습니다. 2013년에 실제 칩들을 재 본 연구는 RISC인지 CISC인지보다 어떤 성능을 목표로 설계했는지가 전기 사용량을 가른다고 보았습니다. ARM은 오래전부터 작은 기기를 목표로 만들어 온 덕이 큽니다.</p>`],
    ["ARM은 느릴까", `<p>예전에는 작은 기기용이 많았지만, 지금은 노트북과 클라우드 서버에도 씁니다. AWS의 Graviton이 ARM 서버 칩입니다.</p>`],
  ],
  sum: "무겁고 급한 일은 큰 코어가, 가벼운 일은 작은 코어가 맡아 빠르기와 전기를 함께 챙긴다" },
];
