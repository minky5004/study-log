const modeCell = (m) => cell(m, m === "커널 모드" ? "on" : m === "끝남" ? "bad" : "", "지금 모드");

// 1. 모드. priv 는 커널 모드에서만 되는 일 · call 은 운영체제에 부탁
const PROGS = {
  calc: [{ line: "x = 1 + 2;" }, { line: "y = x * 2;" }],
  direct: [{ line: "x = 1 + 2;" }, { line: "디스크에 직접 쓰기;", priv: true }, { line: "y = x * 2;" }],
  call: [{ line: "x = 1 + 2;" }, { line: "write(fd, x);", call: true }, { line: "y = x * 2;" }],
};
function protect(prog) {
  const out = [];
  for (const [at, op] of prog.entries()) {
    if (op.priv) { out.push({ at, mode: "끝남", disk: false, what: "trap" }); return { out, killed: true }; }
    if (op.call) out.push({ at, mode: "커널 모드", disk: false, what: "enter" }, { at, mode: "커널 모드", disk: true, what: "write" }, { at, mode: "사용자 모드", disk: true, what: "back" });
    else out.push({ at, mode: "사용자 모드", disk: out.some((o) => o.disk), what: "run" });
  }
  return { out, killed: false };
}
function modeFrames(key) {
  const prog = PROGS[key], r = protect(prog);
  const view = (s) => groups([group("프로그램", code(prog.map((p) => p.line), s ? s.at : [])), group("CPU", cells([modeCell(s ? s.mode : "사용자 모드")])), group("파일", cells([s && s.disk ? cell("3", "good") : cell("빔", "empty")]))]);
  const say1 = { run: () => "계산은 사용자 모드에서 그대로 됩니다. 운영체제를 부르지 않습니다.", trap: () => "사용자 모드에서는 할 수 없는 일이라 CPU가 막고 운영체제에 알립니다. 운영체제가 프로그램을 끝냅니다.",
    enter: () => "write 는 운영체제에 부탁하는 함수입니다. CPU가 커널 모드로 바뀌고 운영체제의 코드가 실행됩니다.", write: () => "운영체제가 써도 되는 파일인지 확인한 뒤 대신 씁니다.", back: () => "사용자 모드로 돌아와 프로그램이 이어서 실행됩니다." };
  const fr = [{ html: view(null), text: { calc: "계산만 하는 프로그램입니다.", direct: "프로그램이 운영체제를 거치지 않고 디스크에 직접 쓰려 합니다.", call: "이번에는 운영체제에 써 달라고 부탁합니다." }[key] }];
  const label = { run: "다음 줄", trap: "다음 줄", enter: "다음 줄", write: "운영체제가 처리", back: "돌아가기" };
  r.out.forEach((s, i) => fr.push({ label: label[s.what], text: say1[s.what](), html: view(s) + (i === r.out.length - 1 ? score(r.killed ? "<b>프로그램 끝남</b> · 파일은 그대로" : `<b>끝까지 실행</b> · 커널 모드로 바뀐 횟수 ${r.out.filter((o) => o.what === "enter").length}번`) : "") }));
  return fr;
}

// 2. read 한 번. 번호와 인자를 레지스터에 담아 넘기고, 커널이 표에서 찾아 확인한 뒤 처리한다
const TABLE = ["read", "write", "open", "close"], FILES = { 0: "키보드", 1: "화면", 2: "화면", 3: "memo.txt" }, DATA = "hello";
function kernel({ no, fd, okBuf, len }) {
  if (!TABLE[no]) return { ok: false, err: "ENOSYS" };
  if (!(fd in FILES)) return { ok: false, err: "EBADF" };
  if (!okBuf) return { ok: false, err: "EFAULT" };
  return { ok: true, value: Math.min(len, DATA.length) };
}
const READS = { ok: { no: 0, fd: 3, okBuf: true, len: 5 }, fd: { no: 0, fd: 9, okBuf: true, len: 5 }, buf: { no: 0, fd: 3, okBuf: false, len: 5 } };
function readFrames(key) {
  const q = READS[key], r = kernel(q), name = TABLE[q.no], ret = r.ok ? r.value : -1;
  const view = (mode, { reg = false, row = false, check = false, buf = false, res = false } = {}) =>
    groups([group("CPU", cells([modeCell(mode)])), group("레지스터", cells(reg ? [cell(q.no, "on", "번호"), cell(q.fd, "", "fd"), cell(q.okBuf ? "buf" : "엉뚱한 곳", "", "담을 곳"), cell(q.len, "", "길이")] : [cell("·", "empty")]))])
    + groups([group("시스템 콜 표", cells(TABLE.map((t, i) => cell(t, row && i === q.no ? "on" : "", i)))), group("열린 파일", cells(Object.entries(FILES).map(([n, f]) => cell(f, check && Number(n) === q.fd ? "on" : "", n))))])
    + groups([group("buf", cells([buf ? cell(DATA, "good") : cell("빔", "empty")])), group("돌려받은 값", cells([res ? cell(ret, r.ok ? "good" : "bad") : cell("·", "empty")]))]);
  const fail = { EBADF: `fd ${q.fd}번으로 열린 파일이 없습니다.`, EFAULT: "담을 곳의 주소가 이 프로그램의 메모리가 아닙니다." }[r.err];
  return [{ html: view("사용자 모드"), text: `프로그램이 read(${q.fd}, ${q.okBuf ? "buf" : "엉뚱한 주소"}, ${q.len}) 를 불렀습니다. fd는 열린 파일에 붙은 번호입니다.` },
    { label: "번호와 인자 담기", html: view("사용자 모드", { reg: true }), text: `C 라이브러리가 read 의 번호 ${josa(q.no, "과", "와")} 인자를 레지스터에 담습니다. 아직 사용자 모드입니다.` },
    { label: "커널로 들어가기", html: view("커널 모드", { reg: true }), text: "syscall 명령을 실행하자 CPU가 커널 모드로 바뀌고, 운영체제가 정해 둔 위치의 코드로 갑니다." },
    { label: "표에서 찾기", html: view("커널 모드", { reg: true, row: true }), text: `시스템 콜 표의 ${q.no}번 칸에 적힌 ${name} 처리 코드를 부릅니다.` },
    { label: "인자 확인", html: view("커널 모드", { reg: true, row: true, check: true }), text: r.ok ? `fd ${q.fd}번은 ${FILES[q.fd]} 이고, 담을 곳도 이 프로그램의 메모리가 맞습니다.` : `${fail} 커널은 넘겨받은 값을 믿지 않고 꼭 확인합니다.` },
    { label: r.ok ? "읽어서 담기" : "오류로 끝내기", html: view("커널 모드", { reg: true, row: true, check: true, buf: r.ok }), text: r.ok ? `${FILES[q.fd]} 에서 ${r.value}바이트를 읽어 프로그램의 buf에 담아 줍니다.` : `파일은 읽지 않고 오류 번호 ${r.err} 를 돌려주기로 합니다.` },
    { label: "프로그램으로 돌아가기", html: view("사용자 모드", { buf: r.ok, res: true }) + score(r.ok ? `읽은 바이트 수 <b>${ret}</b>` : `<b>${ret}</b> · errno = ${r.err}`), text: r.ok ? `사용자 모드로 돌아와 읽은 바이트 수 ${josa(ret, "을", "를")} 돌려받습니다.` : "사용자 모드로 돌아와 C 라이브러리가 -1을 돌려주고, 까닭은 errno 에 담아 둡니다. 프로그램은 끝나지 않고 이어집니다." }];
}

// 3. 모아서 부르기. 버퍼가 차거나 글자가 끝나면 write 한 번
const TEXT = "HELLO SYSTEM";
function flushes(text, size) {
  const out = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}
const blank = (ch) => (ch === " " ? "␣" : ch);
function bufferFrames(size) {
  const parts = flushes(TEXT, size), boxes = (s, cls) => cells(s ? [...s].map((c) => cell(blank(c), cls)) : [cell("빔", "empty")]);
  const view = (buf, file, n) => group(`버퍼 · ${size}글자`, boxes(buf, "on")) + group("파일", boxes(file, "good")) + score(`write 시스템 콜 <b>${n}번</b>`);
  const fr = [{ html: view("", "", 0), text: `글자 ${TEXT.length}개를 파일에 씁니다. ${size === 1 ? "한 글자마다 바로 운영체제를 부릅니다." : `버퍼에 ${size}글자가 모이면 한꺼번에 부탁합니다.`}` }];
  let file = "";
  parts.forEach((p, i) => {
    if (size > 1) fr.push({ label: "버퍼 채우기", html: view(p, file, i), text: `${p.length}글자를 버퍼에 모았습니다. 메모리에 적는 일이라 운영체제를 부르지 않습니다.` });
    file += p;
    const end = i === parts.length - 1;
    fr.push({ label: "write 부르기", html: view("", file, i + 1), text: `write 를 한 번 불러 ${p.length}글자를 씁니다. 커널 모드에 다녀오기는 지금까지 ${i + 1}번입니다.${end ? ` 같은 ${TEXT.length}글자를 시스템 콜 ${parts.length}번으로 썼습니다.` : ""}` });
  });
  return fr;
}

// 4 · 5. 프로세스 흉내. 줄: [보이는 코드, 하는 일, 인자]
const P_FORK = [['puts("시작");', "print", "시작"], ["rc = fork();", "fork"], ["if (rc == 0) {", "if0", 4], ['&nbsp; puts("자식"); exit(0); }', "last", "자식"], ['puts("부모");', "print", "부모"]];
const P_WAIT = [...P_FORK.slice(0, 4), ["wait(NULL);", "wait"], P_FORK[4]];
const P_LS = [['puts("memo.txt");', "last", "memo.txt"]];
const P_SHELL = [["rc = fork();", "fork"], ["if (rc == 0)", "if0", 3], ['&nbsp; exec("ls");', "exec"], ["wait(NULL);", "wait"], ["다음 명령 기다리기;", "idle"]];
const P_ONLY = [['exec("ls");', "exec"], ["다음 명령 기다리기;", "idle"]];
const P_LEAVE = [...P_SHELL.slice(0, 3), P_SHELL[4]];
// first: "parent" 면 먼저 생긴 쪽, "child" 면 나중에 생긴 쪽부터 실행한다
function procs(prog, first = "parent", name = "프로그램") {
  const list = [{ pid: 100, ppid: 1, pc: 0, rc: null, state: "ready", prog: name, lines: prog }], text = [], out = [];
  const kids = (p) => list.filter((x) => x.ppid === p.pid && x.state !== "gone");
  const quit = (p) => {
    const mom = list.find((x) => x.pid === p.ppid);
    kids(p).forEach((c) => { if (c.state === "zombie") c.state = "gone"; c.ppid = 1; });
    p.state = !mom || mom.state === "gone" ? "gone" : "zombie";
    // 기다리던 부모를 깨우고 자식을 거둬 간다
    if (mom && mom.state === "waiting") { p.state = "gone"; mom.state = "ready"; mom.pc++; return mom.pid; }
    return null;
  };
  for (;;) {
    const can = list.filter((p) => p.state === "ready");
    if (!can.length) return { out, list, text };
    const p = first === "child" ? can.at(-1) : can[0], at = p.pc, [, op, arg] = p.lines[at], ev = { pid: p.pid, op, at };
    if (op === "print" || op === "last") { text.push(arg); ev.say = arg; }
    if (op === "fork") { const c = { ...p, pid: 100 + list.length, ppid: p.pid, rc: 0, pc: at + 1 }; list.push(c); p.rc = c.pid; ev.child = c.pid; }
    if (op === "exec") { p.lines = P_LS; p.prog = "ls"; p.pc = 0; }
    else if (op === "if0") p.pc = p.rc === 0 ? at + 1 : arg;
    else if (op === "wait") {
      const done = kids(p).find((c) => c.state === "zombie");
      if (done) { done.state = "gone"; ev.took = done.pid; p.pc++; }
      else if (kids(p).length) p.state = "waiting";
      else p.pc++;
    } else if (op === "idle") p.state = "idle";
    else if (op !== "last") p.pc++;
    if (op === "last" || p.pc >= p.lines.length) { ev.ended = true; ev.woke = quit(p); }
    ev.rc = p.rc;
    out.push({ ...ev, list: JSON.parse(JSON.stringify(list)), text: [...text] });
  }
}
const STATE = { ready: "", waiting: " · 자식 기다림", idle: " · 명령 기다림", zombie: " · 좀비", gone: " · 끝" };
const procView = (list, text, ev) => groups(list.map((p) => group(`${p.pid} ${p.prog}${STATE[p.state]}`, code(p.lines.map((l) => l[0]), ev && ev.pid === p.pid && ev.op !== "exec" ? ev.at : []))))
  + groups([group("fork가 돌려준 값", cells(list.map((p) => cell(p.rc ?? "·", p.rc === null ? "empty" : "", p.pid)))), group("화면", cells(text.length ? text.map((t) => cell(t, "good")) : [cell("빔", "empty")]))]);
const quote = (w) => `"${w}"${josa(w, "이라고", "라고").slice(w.length)}`;
function tellProc(e) {
  const who = `프로세스 ${josa(e.pid, "이", "가")}`;
  const t = { print: () => `${who} 화면에 ${quote(e.say)} 씁니다.`, last: () => `${who} 화면에 ${quote(e.say)} 쓰고 끝납니다.`,
    fork: () => `${who} fork를 불러 자기와 똑같은 ${e.child}번을 만듭니다. 부모 ${e.pid}번은 ${josa(e.child, "을", "를")}, 자식 ${e.child}번은 0을 돌려받습니다.`,
    if0: () => (e.rc === 0 ? `${e.pid}번의 rc는 0이라 자기가 자식인 줄 압니다.` : `${e.pid}번의 rc는 ${josa(e.rc, "이라서", "라서")} 자기가 부모인 줄 압니다.`),
    exec: () => `${who} exec를 부르자 내용이 통째로 ls 프로그램으로 바뀝니다. 번호는 ${e.pid}번 그대로이고, 원래 코드의 다음 줄은 사라졌습니다.`,
    wait: () => (e.took ? `${who} 이미 끝난 자식 ${e.took}번을 거둬 갑니다.` : `${who} 자식이 끝날 때까지 잠듭니다.`),
    idle: () => `${who} 다음 명령을 기다립니다.` }[e.op]();
  return t + (e.ended && e.op === "print" ? " 그리고 끝납니다." : "") + (e.woke ? ` 기다리던 부모 ${e.woke}번이 깨어나 자식을 거둬 갑니다.` : "");
}
function procFrames(prog, first, name, intro, end, mark) {
  const r = procs(prog, first, name), start = [{ pid: 100, rc: null, state: "ready", prog: name, lines: prog }];
  const fr = [{ html: procView(start, []), text: intro }];
  r.out.forEach((e, i) => { const last = i === r.out.length - 1; fr.push({ label: `${e.pid}번 한 걸음`, html: procView(e.list, e.text, e) + (last ? score(mark(r)) : ""), text: tellProc(e) + (last ? " " + end : "") }); });
  return fr;
}
const order = (r) => `화면에 나온 순서 <b>${r.text.join(" → ")}</b>`;
// fork 를 n 번 이어 부르면 그때 있던 프로세스가 모두 하나씩 만든다
function doubling(n) {
  const rounds = [[100]];
  for (let i = 0; i < n; i++) { const now = rounds.at(-1); rounds.push([...now, ...now.map((_, k) => 100 + now.length + k)]); }
  return rounds;
}
function forkFrames(key) {
  if (key === "three") return doubling(3).map((pids, i, all) => ({ label: i ? "fork 한 번 더" : undefined,
    html: group("프로세스", cells(pids.map((p) => cell(p, i && p >= 100 + all[i - 1].length ? "good" : "")))) + (i === 3 ? score(`fork 3번 · 프로세스 <b>${pids.length}개</b>`) : ""),
    text: i === 0 ? "fork(); fork(); fork(); 를 이어서 부르면 프로세스는 모두 몇 개가 될까요?" : `있던 ${all[i - 1].length}개가 저마다 fork를 불러 ${pids.length}개가 됐습니다.${i === 3 ? " 자식도 다음 줄부터 똑같이 실행하기 때문에 네 개가 아니라 여덟 개입니다." : ""}` }));
  const wait = key === "wait";
  return procFrames(wait ? P_WAIT : P_FORK, key === "child" ? "child" : "parent", "프로그램",
    `프로세스 하나가 fork를 부릅니다. ${wait ? "부모는 wait로 자식을 기다립니다." : key === "child" ? "이번에는 운영체제가 자식을 먼저 실행합니다." : "이번에는 운영체제가 부모를 먼저 실행합니다."}`,
    wait ? "부모가 먼저 실행돼도 자식이 끝나야 이어지므로 순서가 늘 같습니다." : "누가 먼저 실행될지는 운영체제가 정하므로, 같은 프로그램도 실행할 때마다 순서가 다를 수 있습니다.", order);
}
// 5. 셸이 명령을 실행하는 법
function shellFrames(key) {
  const [prog, intro, end, mark] = {
    all: [P_SHELL, "터미널에서 ls 를 입력했을 때 셸이 하는 일입니다.", "셸은 그대로 남아 다음 명령을 받습니다.", () => "<b>셸 살아 있음</b> · 자식은 정리됨"],
    only: [P_ONLY, "셸이 fork 없이 바로 exec를 부르면 어떻게 될까요?", "ls 가 끝나자 셸도 없습니다. 바뀐 것이 셸 자신이었기 때문입니다.", () => "<b>셸이 사라짐</b>"],
    leave: [P_LEAVE, "셸이 wait를 부르지 않으면 어떻게 될까요?", "일은 끝났지만 부모가 거둬 가지 않아 번호와 끝난 까닭이 남았습니다. 이것이 좀비 프로세스입니다.", (r) => `<b>좀비 ${r.list.filter((p) => p.state === "zombie").length}개</b>`],
  }[key];
  return procFrames(prog, "parent", "셸", intro, end, mark);
}

const SYSTEM_CALL = [
{ name: "직접 못 하는 일",
  head: "위험한 일은 운영체제만 할 수 있다",
  sub: "은행 손님은 금고에 들어가지 못하고 창구에 부탁합니다. 프로그램도 디스크나 네트워크를 직접 만지지 못하고 운영체제에 부탁합니다.",
  show: () => choose([["계산만 하면", "calc"], ["직접 쓰려 하면", "direct"], ["부탁하면", "call"]], (k) => play(modeFrames(k))),
  items: [
    ["사용자 모드와 커널 모드", `<p>CPU가 가진 두 상태입니다. 일반 프로그램은 사용자 모드에서 돌고, 장치를 다루거나 메모리 설정을 바꾸는 명령은 커널 모드에서만 됩니다. 운영체제의 핵심인 커널이 커널 모드에서 돕니다.</p>`],
    ["시스템 콜", `<p>프로그램이 운영체제의 기능을 부탁하는 창구입니다. 파일 읽기 · 쓰기, 네트워크, 프로세스 만들기, 메모리 받기가 모두 시스템 콜로 이루어집니다.</p>`],
    ["왜 나눴을까", `<p>아무 프로그램이나 디스크에 쓸 수 있으면 남의 파일을 지우거나 컴퓨터 전체를 멈출 수 있습니다. 창구를 하나로 모으면 운영체제가 권한을 확인하고, 장치가 달라도 같은 방법으로 쓰게 해 줄 수 있습니다.</p>`],
    ["운영체제가 맡은 일", `<p>CPU를 나눠 주는 프로세스 관리, 메모리와 파일 관리, 네트워크, 사용자와 권한 관리, 장치 다루기입니다. 프로그램은 이것들을 시스템 콜로 이용합니다.</p>`],
  ],
  sum: "프로그램은 사용자 모드에서 돌고, 장치를 쓰는 일은 시스템 콜로 커널에 부탁한다" },

{ name: "한 번 부르면",
  head: "번호를 넘기고 커널 모드로 들어간다",
  sub: "read 한 줄이 실행될 때 일어나는 일입니다. 부르는 모양은 함수 같지만, 중간에 CPU의 모드가 바뀌고 커널이 인자를 확인합니다.",
  show: () => choose([["파일 읽기", "ok"], ["안 연 파일", "fd"], ["엉뚱한 주소", "buf"]], (k) => play(readFrames(k))),
  items: [
    ["번호로 부르는 이유", `<p>프로그램이 커널 안의 주소로 바로 뛰어들면 확인을 건너뛸 수 있습니다. 그래서 번호만 넘기고, 들어가는 문은 커널이 정한 한 곳으로 둡니다. 그림의 번호는 x86-64 리눅스의 실제 번호입니다.</p>`],
    ["일반 함수와 다른 점", `<p>일반 함수는 같은 모드에서 같은 프로그램의 코드로 갑니다. 시스템 콜은 커널 모드로 바꾸고, 상태를 적어 두고, 인자를 확인하고, 다시 돌아오는 비용이 더 듭니다.</p>`],
    ["라이브러리 함수와의 관계", `<p>printf는 시스템 콜이 아니라 C 라이브러리 함수이고, 안에서 필요할 때 write를 부릅니다. 자바의 파일 · 소켓 클래스도 JVM을 거쳐 결국 시스템 콜을 부릅니다.</p>`],
    ["직접 보기", `<p>리눅스에서 <code>strace ls</code> 를 실행하면 ls 가 부르는 시스템 콜이 차례로 나옵니다. 느린 프로그램이 무엇을 기다리는지 찾을 때도 씁니다.</p>`],
  ],
  sum: "번호와 인자를 레지스터에 담고 커널 모드로 들어가, 커널이 확인하고 처리한 결과를 돌려받는다" },

{ name: "모아서 부르기",
  head: "한 글자마다 부르지 말고 모아서",
  sub: "우체국에 편지 열두 통을 부치러 열두 번 가지는 않습니다. 시스템 콜도 다녀오는 비용이 있어서 모아서 부르는 편이 낫습니다.",
  show: () => choose([["1글자씩", 1], ["4글자씩", 4], ["12글자 한꺼번에", 12]], (k) => play(bufferFrames(k))),
  items: [
    ["버퍼", `<p>보낼 데이터를 잠깐 모아 두는 메모리입니다. 자바의 <code>BufferedOutputStream</code> · <code>BufferedReader</code> 가 하는 일이 이것입니다. 감싸기만 해도 시스템 콜 횟수가 크게 줄어듭니다.</p>`],
    ["모아 두면 생기는 문제", `<p>버퍼에만 있고 아직 write 하지 않은 데이터는 프로그램이 갑자기 죽으면 사라집니다. 꼭 나가야 할 때는 <code>flush</code> 로 비우고, 파일은 닫아야 합니다.</p>`],
    ["write 가 끝나도 디스크는 아직", `<p>커널도 바로 디스크에 쓰지 않고 자기 메모리(페이지 캐시)에 모아 둡니다. 전원이 나가도 남아야 하면 <code>fsync</code> 를 부릅니다. 데이터베이스가 커밋할 때 이렇게 합니다.</p>`],
  ],
  sum: "시스템 콜은 부를 때마다 비용이 들어, 버퍼에 모아 부르면 같은 일을 훨씬 적은 횟수로 한다" },

{ name: "fork와 wait",
  head: "fork는 한 번 부르고 두 번 돌아온다",
  sub: "fork는 자기와 똑같은 프로세스를 하나 더 만듭니다. 둘은 fork 다음 줄부터 저마다 실행하고, 돌려받은 값으로 부모인지 자식인지 압니다.",
  show: () => choose([["부모 먼저", "parent"], ["자식 먼저", "child"], ["wait 하면", "wait"], ["fork 세 번", "three"]], (k) => play(forkFrames(k))),
  items: [
    ["무엇이 똑같을까", `<p>코드 · 변수 · 열어 둔 파일까지 그대로 물려받습니다. 하지만 메모리는 따로라서 한쪽이 변수를 바꿔도 다른 쪽은 그대로입니다.</p>`],
    ["정말 다 복사할까", `<p>처음에는 같은 메모리를 함께 보다가, 한쪽이 값을 고치려 할 때 그 페이지만 복사합니다(Copy-on-Write). 그래서 큰 프로세스도 빨리 fork할 수 있습니다.</p>`],
    ["wait", `<p>자식이 끝날 때까지 부모를 재우고, 끝난 자식의 번호와 종료 값을 받아 옵니다. 순서를 맞추는 일과 끝난 자식을 정리하는 일을 함께 합니다.</p>`],
    ["실패할 수도 있다", `<p>프로세스를 더 만들 수 없으면 fork는 음수를 돌려줍니다. 시스템 콜은 늘 실패할 수 있으니 돌려받은 값을 확인해야 합니다.</p>`],
  ],
  sum: "fork는 부모에게 자식 번호를, 자식에게 0을 돌려주고, 부모는 wait로 자식이 끝나기를 기다린다" },

{ name: "exec와 셸",
  head: "복제한 다음 내용을 갈아 끼운다",
  sub: "터미널에서 명령을 실행할 때마다 fork, exec, wait가 차례로 쓰입니다. 하나씩 빼 보면 왜 셋이 모두 필요한지 보입니다.",
  show: () => choose([["셸이 하는 일", "all"], ["fork를 빼면", "only"], ["wait를 빼면", "leave"]], (k) => play(shellFrames(k))),
  items: [
    ["exec", `<p>새 프로세스를 만들지 않고, 지금 프로세스의 코드와 메모리를 다른 프로그램으로 갈아 끼웁니다. 성공하면 원래 코드로 돌아오지 않습니다. 돌아왔다면 실패한 것입니다.</p>`],
    ["왜 둘로 나눴을까", `<p>fork와 exec 사이에 자식이 준비할 틈이 생깁니다. <code>ls &gt; out.txt</code> 처럼 출력을 파일로 돌리는 일은, 자식이 exec하기 전에 화면 대신 파일을 연결해 두는 것입니다.</p>`],
    ["좀비와 고아", `<p>끝났는데 부모가 거둬 가지 않은 자식이 좀비입니다. 번호를 차지하므로 쌓이면 새 프로세스를 못 만듭니다. 반대로 부모가 먼저 끝난 자식은 고아이고, 1번 프로세스(또는 정해진 프로세스)가 맡아 거둬 갑니다.</p>`],
    ["윈도우는 다르다", `<p>윈도우는 CreateProcess 하나로 새 프로세스를 만들면서 바로 다른 프로그램을 싣습니다. fork와 exec로 나누는 것은 유닉스 계열의 방식입니다.</p>`],
  ],
  sum: "셸은 fork로 자식을 만들고, 자식이 exec로 명령이 되며, 부모는 wait로 거둬 간다" },
];
