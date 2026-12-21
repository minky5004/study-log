const slots = (s, cap) => cells([...Array(cap)].map((_, i) => (s[i] === undefined ? cell("·", "empty") : cell(s[i] === " " ? "␣" : s[i], "on"))));
const list = (xs, cls = "good") => cells(xs.length ? xs.map((x) => cell(`"${x}"`, cls)) : [cell("빔", "empty")]);

// 1. 프로세스마다 따로인 메모리. copies 는 데이터가 복사된 횟수
function share(mode) {
  const st = { a: 0, b: 0, kernel: null, shared: null, got: null, copies: 0 }, out = [];
  const step = (who, what) => out.push({ who, what, st: { ...st } });
  if (mode === "shm") { st.shared = 0; step("AB", "attach"); }
  st.a = 5; step("A", "set");
  if (mode === "var") { st.got = st.b; step("B", "read"); }
  if (mode === "pipe") {
    st.kernel = st.a; st.copies++; step("A", "write");
    st.b = st.kernel; st.kernel = null; st.copies++; st.got = st.b; step("B", "read");
  }
  if (mode === "shm") { st.shared = st.a; step("A", "put"); st.got = st.shared; step("B", "read"); }
  return out;
}
function shareFrames(mode) {
  const view = (s) => groups([group("A의 메모리", cells([cell(s.a, s.a ? "on" : "", "x")])), group("커널", cells([s.kernel === null ? cell("빔", "empty") : cell(s.kernel, "on", "파이프")])), group("B의 메모리", cells([cell(s.b, s.b ? "on" : "", "x")]))])
    + (s.shared === null ? "" : group("공유 메모리 · A와 B가 함께 봄", cells([cell(s.shared, s.shared ? "good" : "")])));
  const said = {
    attach: "A와 B가 같은 공유 메모리를 저마다의 주소 공간에 붙입니다. 이 부분만은 둘이 함께 봅니다.",
    set: "A가 자기 x에 5를 넣습니다.",
    write: "A가 파이프에 x를 씁니다. 값이 A의 메모리에서 커널의 버퍼로 복사됩니다.",
    put: "A가 공유 메모리에 5를 씁니다. 커널을 거치지 않습니다.",
  };
  const r = share(mode), fr = [{ html: view({ a: 0, b: 0, kernel: null, shared: mode === "shm" ? 0 : null }), text: "A와 B는 서로 다른 프로세스이고, 둘 다 x라는 변수를 갖고 있습니다." }];
  r.forEach((x, i) => {
    const end = i === r.length - 1;
    const text = x.what !== "read" ? said[x.what]
      : mode === "var" ? "B가 자기 x를 읽으니 0입니다. 이름이 같아도 각자의 메모리라 A가 넣은 값이 보이지 않습니다."
        : mode === "pipe" ? "B가 파이프에서 읽습니다. 커널의 버퍼에서 B의 x로 한 번 더 복사됩니다."
          : "B가 공유 메모리를 읽으니 5입니다. 커널을 거치지 않았으니 복사도 없습니다.";
    fr.push({ label: x.what === "read" ? "B가 읽기" : x.who === "AB" ? "붙이기" : "A가 하기", html: view(x.st) + (end ? score(`B가 받은 값 <b>${x.st.got}</b> · 복사 <b>${x.st.copies}번</b>`) : ""), text });
  });
  return fr;
}

// 2. 파이프. 쓰는 쪽 W 는 글을 넣고, 읽는 쪽 R 은 끝을 알 때까지 4글자씩 꺼낸다
const PIPES = {
  big: { cap: 12, W: [["w", "HELLO WORLD"], ["close"]] },
  small: { cap: 4, W: [["w", "HELLO WORLD"], ["close"]] },
  open: { cap: 4, W: [["w", "HI"]] },
};
function pipe({ cap, W }, chunk = 4) {
  const st = { buf: "", closed: false, got: [], wpc: 0, rest: null, rdone: false }, out = [];
  const wop = () => W[st.wpc];
  const canW = () => !!wop() && (wop()[0] !== "w" || st.buf.length < cap);
  const canR = () => !st.rdone && (st.buf.length > 0 || st.closed);
  for (let k = 0; k < 60; k++) {
    const who = canW() ? "W" : canR() ? "R" : null;
    if (!who) return { out, got: st.got, stuck: !st.rdone };
    const ev = { who };
    if (who === "W" && wop()[0] === "w") {
      const s = st.rest ?? wop()[1], n = Math.min(cap - st.buf.length, s.length);
      ev.put = s.slice(0, n); st.buf += ev.put; st.rest = s.slice(n) || null;
      if (!st.rest) st.wpc++;
      ev.left = st.rest;
    } else if (who === "W") { st.closed = true; st.wpc++; ev.close = true; }
    else if (st.buf) { ev.take = st.buf.slice(0, chunk); st.buf = st.buf.slice(chunk); st.got.push(ev.take); ev.woke = !!st.rest; }
    else { ev.eof = true; st.rdone = true; }
    out.push({ ...ev, buf: st.buf, got: [...st.got], closed: st.closed, wDone: !wop(), wSleep: !!wop() && !canW(), rDone: st.rdone });
  }
}
function pipeFrames(key) {
  const p = PIPES[key], r = pipe(p);
  const view = (e) => groups([group("W · 쓰는 쪽", cells([e.wSleep ? cell("잠듦", "bad") : e.closed ? cell("닫음", "done") : e.wDone ? cell("다 씀") : cell("쓰는 중")])),
    group(`파이프 · ${p.cap}칸`, slots(e.buf, p.cap)), group("R · 읽는 쪽", cells([e.rDone ? cell("끝", "done") : cell("기다림")]))]) + group("R이 받은 것", list(e.got));
  const fr = [{ html: view({ buf: "", got: [] }), text: `W가 "${p.W[0][1]}"를 보내고, R은 4글자씩 꺼냅니다. 파이프는 커널 안의 ${p.cap}칸짜리 버퍼입니다.` }];
  r.out.forEach((e, i) => {
    const end = i === r.out.length - 1, t = [];
    if (e.put) t.push(`W가 파이프에 ${e.put.length}글자를 넣습니다.`);
    if (e.left) t.push(`파이프가 가득 차서 나머지 ${e.left.length}글자를 넣지 못하고 W가 잠듭니다.`);
    if (e.close) t.push("W가 쓰는 쪽을 닫습니다.");
    if (e.take) t.push(`R이 파이프에서 ${e.take.length}글자를 꺼냅니다.${e.woke ? " 자리가 생겨 W가 깨어납니다." : ""}`);
    if (e.eof) t.push("R이 꺼내려는데 파이프가 비었고 쓰는 쪽도 닫혔습니다. read가 0을 돌려주어 R은 끝난 줄 압니다.");
    if (end && r.stuck) t.push("파이프가 비었는데 쓰는 쪽이 아직 열려 있어, R은 더 올지 몰라 계속 기다립니다.");
    fr.push({ label: e.who === "W" ? "W가 하기" : "R이 하기", html: view(e) + (end ? score(r.stuck ? "<b>R이 영원히 기다림</b>" : `받은 글 <b>${r.got.join("")}</b> · W가 잠든 횟수 ${r.out.filter((x) => x.left).length}번`) : ""), text: t.join(" ") });
  });
  return fr;
}

// 3. 메시지 경계. [종류, 내용]
const MSGS = [[1, "AB"], [2, "OK"], [1, "CDE"]];
function deliver(mode, msgs = MSGS, size = 4) {
  if (mode === "pipe") { const all = msgs.map((m) => m[1]).join(""), out = []; for (let i = 0; i < all.length; i += size) out.push(all.slice(i, i + size)); return out; }
  const order = mode === "type" ? [...msgs.filter((m) => m[0] === 2), ...msgs.filter((m) => m[0] !== 2)] : msgs;
  return order.map((m) => m[1]);
}
function msgFrames(mode) {
  const got = deliver(mode), pipeMode = mode === "pipe";
  const view = (sent, taken) => {
    const left = pipeMode ? sent.map((m) => m[1]).join("").slice(taken.join("").length) : null;
    const queue = pipeMode ? null : sent.filter((m) => !taken.includes(m));
    return group(pipeMode ? "파이프 · 글자만 이어짐" : "메시지 큐 · 하나씩 따로", pipeMode ? cells(left ? [...left].map((c) => cell(c, "on")) : [cell("빔", "empty")]) : cells(queue.length ? queue.map((m) => cell(m[1], "on", `종류 ${m[0]}`)) : [cell("빔", "empty")]))
      + group("받는 쪽이 받은 덩어리", list(taken.map((m) => (pipeMode ? m : m[1]))));
  };
  const fr = [{ html: view([], []), text: `보내는 쪽이 "AB", "OK", "CDE" 세 덩어리를 보냅니다. ${pipeMode ? "받는 쪽은 4글자씩 읽습니다." : mode === "type" ? "받는 쪽은 종류 2를 먼저 꺼냅니다." : "받는 쪽은 한 번에 메시지 하나씩 꺼냅니다."}` }];
  MSGS.forEach((m, i) => fr.push({ label: "보내기", html: view(MSGS.slice(0, i + 1), []), text: `"${m[1]}"${pipeMode ? "를 보냅니다. 파이프에는 앞의 글자와 이어 붙습니다." : `를 종류 ${m[0]}로 보냅니다. 큐에 메시지 하나로 들어갑니다.`}` }));
  const taken = [];
  got.forEach((g, i) => {
    taken.push(pipeMode ? g : MSGS.find((m) => m[1] === g));
    const end = i === got.length - 1;
    fr.push({ label: "받기", html: view(MSGS, taken) + (end ? score(`받은 덩어리 <b>${got.join(" · ")}</b>`) : ""), text: pipeMode ? `"${g}"를 받습니다. ${i === 0 ? "보낸 덩어리의 경계가 사라져 \"AB\"와 \"OK\"가 붙어 나왔습니다." : "어디까지가 한 덩어리였는지 받는 쪽은 알 수 없습니다."}` : `"${g}"를 받습니다. 보낸 덩어리 그대로입니다.${mode === "type" && i === 0 ? " 먼저 보낸 \"AB\"보다 종류 2를 먼저 꺼냈습니다." : ""}` });
  });
  return fr;
}

// 4. 공유 메모리 위의 count++. 세마포어로 막을 수도 있다
const INC = ["read", "write"], INC_LOCK = ["wait", "read", "write", "signal"];
const alternate = (ready, k, th) => ready.find((t) => t === th[k % th.length]) ?? ready[0];
function shm(prog, n = 2, pick = alternate) {
  const st = { count: 0, sem: 1 }, th = [...Array(n)].map((_, i) => ({ name: "AB"[i], pc: 0, reg: null })), out = [];
  for (let k = 0; k < 99; k++) {
    const ready = th.filter((t) => t.pc < prog.length && !(prog[t.pc] === "wait" && st.sem === 0));
    if (!ready.length) break;
    const t = pick(ready, k, th), op = prog[t.pc++];
    if (op === "read") t.reg = st.count;
    if (op === "write") st.count = t.reg + 1;
    if (op === "wait") st.sem--;
    if (op === "signal") st.sem++;
    out.push({ who: t.name, op, count: st.count, reg: t.reg, sem: st.sem, regs: th.map((x) => x.reg), waiting: th.filter((x) => x.pc < prog.length && prog[x.pc] === "wait" && st.sem === 0).map((x) => x.name) });
  }
  return { out, count: st.count };
}
function shmFrames(lock) {
  const prog = lock ? INC_LOCK : INC, r = shm(prog), lines = lock ? ["wait(S)", "r = count", "count = r + 1", "signal(S)"] : ["r = count", "count = r + 1"];
  const view = (e, at) => groups(["A", "B"].map((n, i) => group(`${n}${e && e.waiting.includes(n) ? " · 기다림" : ""}`, code(lines, e && e.who === n ? at : []) + cells([cell(e && e.regs[i] !== null ? e.regs[i] : "·", "", "r")]))))
    + group("공유 메모리", cells([cell(e ? e.count : 0, "on", "count"), ...(lock ? [cell(e ? e.sem : 1, "", "S")] : [])]));
  const said = { wait: (e) => `${e.who}가 세마포어를 잡습니다.${e.waiting.length ? ` ${e.waiting[0]}는 세마포어가 0이라 기다립니다.` : ""}`, read: (e) => `${e.who}가 count를 읽어 r에 ${josa(e.reg, "을", "를")} 담습니다.`, write: (e) => `${e.who}가 count에 r + 1 = ${josa(e.count, "을", "를")} 씁니다.`, signal: (e) => `${e.who}가 세마포어를 놓습니다.` };
  const fr = [{ html: view(null), text: `A와 B가 공유 메모리의 count를 1씩 늘립니다. 둘이 번갈아 한 줄씩 실행합니다. 끝나면 2가 되어야 합니다.` }];
  r.out.forEach((e, i) => {
    const end = i === r.out.length - 1;
    fr.push({ label: `${e.who}가 한 줄`, html: view(e, prog.indexOf(e.op)) + (end ? score(`count = <b>${r.count}</b> · 맞는 값 2`) : ""), text: said[e.op](e) + (end ? (r.count === 2 ? " 한 번에 한 쪽만 고쳐 값이 맞습니다." : " 둘 다 0을 읽고 1을 써서, 한 번 늘린 것이 사라졌습니다.") : "") });
  });
  return fr;
}

// 5. 소켓. [누가, 할 일, 값]
const NET = {
  ok: [["S", "socket"], ["S", "bind"], ["S", "listen"], ["C1", "connect"], ["S", "accept"], ["C1", "send", "hi"], ["S", "recv", 4], ["S", "send", 4, "HI"], ["C1", "recv"], ["C1", "close"], ["S", "recv", 4]],
  early: [["S", "socket"], ["S", "bind"], ["C1", "connect"], ["S", "listen"], ["C1", "connect"]],
  two: [["S", "socket"], ["S", "bind"], ["S", "listen"], ["C1", "connect"], ["C2", "connect"], ["S", "accept"], ["S", "accept"], ["C2", "send", "two"], ["C1", "send", "hey"], ["S", "recv", 5], ["S", "recv", 4]],
};
function net(ops) {
  const st = { server: "없음", backlog: [], conns: [], clients: {}, wire: [] }, out = [];
  for (const [who, op, a, b] of ops) {
    const c = st.clients[who] ??= { state: "없음", inbox: [] }, ev = { who, op };
    if (who === "S") {
      if (op === "socket") st.server = "만듦";
      if (op === "bind") st.server = "8080번에 묶음";
      if (op === "listen") st.server = "8080번에서 기다림";
      if (op === "accept") { const from = st.backlog.shift(); st.conns.push({ fd: 4 + st.conns.length, from, inbox: [], closed: false }); ev.fd = st.conns.at(-1).fd; ev.from = from; st.clients[from].state = "연결됨"; }
      const conn = st.conns.find((x) => x.fd === a);
      if (op === "recv") { ev.fd = a; ev.from = conn.from; ev.msg = conn.inbox.shift() ?? null; ev.eof = ev.msg === null && conn.closed; if (ev.msg !== null) st.wire.find((w) => w.msg === ev.msg && !w.got).got = true; }
      if (op === "send") { ev.fd = a; ev.msg = b; st.clients[conn.from].inbox.push(b); st.wire.push({ msg: b, path: `서버 → ${conn.from}` }); }
    } else {
      if (op === "connect") { ev.ok = st.server.includes("기다림"); c.state = ev.ok ? "대기열" : "거절됨"; if (ev.ok) st.backlog.push(who); }
      const conn = st.conns.find((x) => x.from === who);
      if (op === "send") { ev.msg = a; conn.inbox.push(a); st.wire.push({ msg: a, path: `${who} → 서버` }); }
      if (op === "recv") { ev.msg = c.inbox.shift(); st.wire.find((w) => w.msg === ev.msg && !w.got).got = true; }
      if (op === "close") { conn.closed = true; c.state = "닫음"; }
    }
    out.push({ ...ev, st: JSON.parse(JSON.stringify(st)) });
  }
  return out;
}
function netFrames(key) {
  const r = net(NET[key]);
  const view = (s) => groups([group(`서버 · ${s.server}`, cells([cell(3, s.server.includes("기다림") ? "on" : "", "듣는 소켓"), ...s.conns.map((x) => cell(x.fd, x.closed ? "done" : "good", `${x.from} 전용`))])),
    ...Object.entries(s.clients).filter(([n]) => n !== "S").map(([n, c]) => group(n, cells([cell(c.state, c.state === "거절됨" ? "bad" : c.state === "연결됨" ? "good" : "")])))])
    + (s.wire?.length ? group("오간 데이터 · 파랑 보냄 · 초록 받음", cells(s.wire.map((w) => cell(w.msg, w.got ? "good" : "on", w.path)))) : "");
  const say = (e) => {
    const S = { socket: "서버가 소켓을 만듭니다.", bind: "서버가 소켓을 8080번 포트에 묶습니다.", listen: "서버가 8080번에서 연결을 기다리기 시작합니다.",
      accept: `서버가 accept로 ${e.from}의 연결을 받습니다. 듣는 소켓은 그대로 두고, ${josa(e.from, "과", "와")}만 이야기할 새 소켓 ${josa(e.fd, "을", "를")} 받습니다.`,
      recv: e.eof ? `서버가 ${e.fd}번 소켓에서 읽으려는데 ${josa(e.from, "이", "가")} 연결을 닫았습니다. 0을 받아 대화가 끝난 줄 압니다.` : `서버가 ${e.fd}번 소켓에서 "${e.msg}"를 받습니다. ${josa(e.from, "이", "가")} 보낸 것입니다.`,
      send: `서버가 ${e.fd}번 소켓으로 "${e.msg}"를 보냅니다.` };
    const w = josa(e.who, "이", "가");
    const C = { connect: e.ok ? `${w} 8080번에 연결을 요청합니다. 서버가 받아 줄 때까지 대기열에 들어갑니다.` : `${w} 8080번에 연결을 요청했지만, 서버가 아직 기다리고 있지 않아 거절됩니다.`,
      send: `${w} "${e.msg}"를 보냅니다.`, recv: `${w} "${e.msg}"를 받습니다.`, close: `${w} 연결을 닫습니다.` };
    return (e.who === "S" ? S : C)[e.op];
  };
  const fr = [{ html: view({ server: "없음", conns: [], clients: {} }), text: "서버와 클라이언트가 소켓으로 이야기합니다. 같은 컴퓨터든 다른 컴퓨터든 방법이 같습니다." }];
  r.forEach((e, i) => {
    const end = i === r.length - 1, s = e.st;
    const sum = !end ? "" : key === "early" ? `첫 요청 <b>${r.find((x) => x.op === "connect").ok ? "받아들여짐" : "거절됨"}</b> · 다시 요청 <b>${s.clients.C1.state}</b>` : `서버의 소켓 <b>${1 + s.conns.length}개</b> · 듣는 소켓 1 · 손님 전용 ${s.conns.length}`;
    fr.push({ label: `${e.who === "S" ? "서버가" : josa(e.who, "이", "가")} ${e.op}`, html: view(s) + (end ? score(sum) : ""), text: say(e) + (end && key === "early" ? " 서버가 listen한 뒤에야 연결을 받을 수 있습니다." : "") });
  });
  return fr;
}

const IPC = [
{ name: "따로 떨어진 메모리",
  head: "프로세스끼리는 변수를 나눠 쓸 수 없다",
  sub: "옆집에 쪽지를 전하려면 우편함이든 공용 게시판이든 둘 다 닿는 곳이 필요합니다. 프로세스도 메모리가 따로라서 운영체제가 마련한 통로로 주고받습니다.",
  show: () => choose([["변수로 주면", "var"], ["파이프로 보내면", "pipe"], ["공유 메모리면", "shm"]], (k) => play(shareFrames(k))),
  items: [
    ["IPC", `<p>Inter-Process Communication, 프로세스 사이의 통신입니다. 프로세스는 서로의 메모리를 볼 수 없게 막혀 있어서, 데이터를 주고받으려면 운영체제가 제공하는 방법을 써야 합니다.</p>`],
    ["두 갈래", `<p>파이프 · 메시지 큐 · 소켓처럼 커널을 거쳐 <b>보내는</b> 방법과, 공유 메모리처럼 같은 메모리를 <b>함께 보는</b> 방법이 있습니다. 보내는 쪽은 쓰기 쉽고 안전하지만 복사가 생기고, 함께 보는 쪽은 빠르지만 동시에 고치는 문제를 직접 막아야 합니다.</p>`],
    ["스레드는 다르다", `<p>한 프로세스 안의 스레드는 힙과 전역 변수를 이미 함께 씁니다. 그래서 IPC 없이도 주고받을 수 있지만, 같은 이유로 동기화가 필요합니다.</p>`],
  ],
  sum: "프로세스는 메모리가 따로라서, 커널을 거쳐 보내거나 공유 메모리를 함께 보아야 데이터를 주고받는다" },

{ name: "파이프",
  head: "한쪽에서 넣고 다른 쪽에서 꺼내는 관",
  sub: "파이프는 커널 안의 작은 버퍼입니다. 가득 차면 쓰는 쪽이, 비면 읽는 쪽이 잠들어 기다립니다.",
  show: () => choose([["버퍼가 넉넉하면", "big"], ["버퍼가 작으면", "small"], ["닫지 않으면", "open"]], (k) => play(pipeFrames(k))),
  items: [
    ["한 방향", `<p>파이프 하나는 한쪽은 쓰기만, 다른 쪽은 읽기만 합니다. 양쪽으로 주고받으려면 파이프 두 개가 필요합니다.</p>`],
    ["익명 파이프와 이름 있는 파이프", `<p>익명 파이프는 <code>pipe()</code>로 만든 뒤 fork로 자식에게 물려주므로, 부모와 자식처럼 관계가 있는 프로세스끼리만 씁니다. 이름 있는 파이프(FIFO)는 파일 시스템에 이름이 있어서 관계없는 프로세스도 그 이름을 열어 씁니다.</p>`],
    ["셸의 |", `<p><code>ls | grep txt</code>는 셸이 파이프를 만들고, ls의 출력과 grep의 입력을 거기에 이어 놓은 것입니다. 두 프로그램은 파이프인 줄 모르고 화면에 쓰고 키보드에서 읽듯이 동작합니다.</p>`],
    ["끝을 아는 법", `<p>읽는 쪽은 쓰는 쪽이 모두 닫혀야 read에서 0을 받아 끝을 압니다. 쓰는 쪽을 닫는 것을 잊으면 읽는 쪽은 영원히 기다립니다.</p>`],
  ],
  sum: "파이프는 한 방향 버퍼라, 가득 차면 쓰는 쪽이 기다리고 비면 읽는 쪽이 기다린다" },

{ name: "메시지 큐",
  head: "글자의 흐름이 아니라 메시지 하나씩",
  sub: "파이프는 보낸 글자를 이어 붙인 흐름이라 덩어리의 경계가 남지 않습니다. 메시지 큐는 보낸 단위 그대로 꺼냅니다.",
  show: () => choose([["파이프면", "pipe"], ["메시지 큐면", "queue"], ["종류로 골라 받기", "type"]], (k) => play(msgFrames(k))),
  items: [
    ["경계가 없는 흐름", `<p>파이프와 TCP 소켓은 바이트의 흐름입니다. 보낸 횟수와 받는 횟수가 같지 않을 수 있어서, 받는 쪽이 어디서 끊을지 정해야 합니다. 그래서 길이를 앞에 붙이거나 줄바꿈 같은 구분자를 씁니다.</p>`],
    ["메시지 큐", `<p>커널이 메시지를 하나씩 따로 보관합니다. 메시지에 종류 번호를 붙이면 받는 쪽이 원하는 종류만 골라 꺼낼 수도 있습니다.</p>`],
    ["Kafka · RabbitMQ와의 관계", `<p>백엔드에서 말하는 메시지 큐는 보통 서버 여러 대가 네트워크로 쓰는 별도 프로그램입니다. 한 컴퓨터 안의 운영체제 메시지 큐와 이름과 생각은 같지만 규모와 쓰임이 다릅니다.</p>`],
  ],
  sum: "파이프는 글자가 이어진 흐름이고, 메시지 큐는 보낸 덩어리를 하나씩 따로 꺼낸다" },

{ name: "공유 메모리",
  head: "가장 빠르지만, 동시에 고치면 틀어진다",
  sub: "공유 메모리는 같은 메모리를 둘이 함께 봅니다. 복사가 없어 빠르지만, 커널이 순서를 맞춰 주지 않습니다.",
  show: () => choose([["동시에 고치면", false], ["세마포어로 막으면", true]], (k) => play(shmFrames(k))),
  items: [
    ["왜 가장 빠른가", `<p>파이프는 보내는 쪽에서 커널로, 커널에서 받는 쪽으로 두 번 복사하고 매번 시스템 콜을 부릅니다. 공유 메모리는 한 번 붙여 두면 그다음부터는 일반 변수처럼 읽고 써서 커널을 거치지 않습니다.</p>`],
    ["동기화는 직접", `<p>두 프로세스가 같은 값을 동시에 고치면 경쟁 상태가 생깁니다. 세마포어나 뮤텍스로 한 번에 한 쪽만 들어가게 막아야 합니다.</p>`],
    ["메모리 맵 파일", `<p><code>mmap</code>으로 파일을 메모리에 붙이면 파일을 배열처럼 읽고 쓸 수 있습니다. 여러 프로세스가 같은 파일을 붙이면 공유 메모리처럼 함께 쓰고, 큰 파일을 나눠 쓸 때 편합니다.</p>`],
  ],
  sum: "공유 메모리는 복사가 없어 빠르지만, 동시에 고치지 않게 세마포어 같은 동기화를 직접 해야 한다" },

{ name: "소켓",
  head: "다른 컴퓨터의 프로세스와도 같은 방법으로",
  sub: "소켓은 네트워크를 건너서도 쓰는 통로입니다. 서버는 정해진 순서대로 준비해야 연결을 받을 수 있습니다.",
  show: () => choose([["연결하고 주고받기", "ok"], ["listen 전에 연결하면", "early"], ["손님이 둘이면", "two"]], (k) => play(netFrames(k))),
  items: [
    ["서버의 순서", `<p>socket으로 만들고, bind로 포트를 정하고, listen으로 기다리기 시작한 뒤, accept로 연결을 하나씩 받습니다. 클라이언트는 socket을 만들고 connect만 하면 됩니다.</p>`],
    ["accept가 주는 새 소켓", `<p>듣는 소켓은 연결을 받기만 하고, 실제 대화는 accept가 손님마다 새로 주는 소켓으로 합니다. 그래서 서버 하나가 여러 손님과 동시에 이야기할 수 있습니다.</p>`],
    ["같은 컴퓨터 안에서도", `<p>유닉스 도메인 소켓은 네트워크를 거치지 않고 같은 컴퓨터의 프로세스끼리 소켓으로 통신합니다. Docker 엔진이나 데이터베이스가 이렇게 연결을 받기도 합니다.</p>`],
    ["Spring 서버에서는", `<p>톰캣 같은 웹 서버가 이 과정을 대신합니다. 8080번에서 listen하다가 연결이 오면 accept하고, 요청을 스레드에 넘겨 컨트롤러를 부릅니다.</p>`],
  ],
  sum: "서버는 socket · bind · listen · accept 순서로 준비하고, 손님마다 새 소켓으로 이야기한다" },
];
