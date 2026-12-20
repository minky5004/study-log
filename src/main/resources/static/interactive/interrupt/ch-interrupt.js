// CPU 시간을 한 칸씩 그린 줄. 칸: [이름, 종류]
const TONE = { work: "good", check: "bad", handle: "on", os: "on", loop: "" };
const strip = (label, slots, upto) => group(label, cells(slots.map(([name, kind], i) => (i < upto ? cell(name, TONE[kind], i + 1) : cell("·", "empty", i + 1)))));
// 설명이 같은 장면이 이어지면 마지막 하나로 묶는다
const merge = (frames) => frames.reduce((out, f) => {
  const prev = out.at(-1), n = prev && prev.text === f.text ? prev.n + 1 : 1;
  if (n > 1) out.pop();
  return [...out, { ...f, n, label: n > 1 ? `${n}칸 진행` : f.label }];
}, []);
const count = (slots, kind) => slots.filter((s) => s[1] === kind).length;

// 1. 장치가 done 번째 칸이 끝날 때 준비된다. 언제 알아차리고 처리하나
const READY = 5, SPAN = 10;
function watch(every, done = READY, total = SPAN) {
  const slots = [];
  let seen = false, handled = 0;
  for (let k = 1; k <= total; k++) {
    const ready = k > done;
    if (handled) slots.push(["일", "work"]);
    else if (seen || (every === 0 && ready)) { slots.push(["처리", "handle"]); handled = k; }
    else if (every && k % every === 0) { slots.push(["확인", "check"]); seen = ready; }
    else slots.push(["일", "work"]);
  }
  return { slots, handled, late: handled - done - 1 };
}
function watchFrames(every) {
  const r = watch(every), how = every === 0 ? "장치가 준비되면 CPU에 신호를 보냅니다. CPU는 그때까지 자기 일을 합니다." : every === 1 ? "CPU가 매 칸마다 장치가 준비됐는지 확인합니다." : `CPU가 일하다가 ${every}칸마다 한 번씩 장치가 준비됐는지 확인합니다.`;
  const view = (k) => strip("CPU가 한 일", r.slots, k) + group("디스크", cells([k >= READY ? (r.handled && k >= r.handled ? cell("처리됨", "done") : cell("준비됨", "good")) : cell("읽는 중", "empty")]));
  const fr = [{ html: view(0), text: `디스크에 읽기를 시켰고 ${READY}칸 뒤에 끝납니다. ${how}` }];
  r.slots.forEach(([, kind], i) => {
    const k = i + 1, end = k === SPAN, ready = k > READY;
    const now = kind === "check" ? (ready ? "확인해 보니 디스크가 준비됐습니다. 다음 칸에 처리합니다." : "확인했지만 아직입니다. 확인하는 데 쓴 칸은 버렸습니다.")
      : kind === "handle" ? (every === 0 ? "신호를 받아 바로 처리합니다." : `디스크가 읽은 것을 처리합니다. 준비되고 ${r.late}칸 늦었습니다.`)
        : "CPU가 자기 일을 합니다.";
    const ring = k === READY ? " 이 칸이 끝날 때 디스크가 준비됩니다." : "";
    fr.push({ label: "한 칸", html: view(k) + (end ? score(`자기 일 <b>${count(r.slots, "work")}칸</b> · 확인 <b>${count(r.slots, "check")}칸</b> · 늦은 시간 <b>${r.late}칸</b>`) : ""), text: now + ring });
  });
  return merge(fr);
}

// 2. 하던 일을 저장하고 돌아오기. 레지스터 하나(R1)만 있는 CPU
const MAIN = [["R1 = 5", () => 5], ["R1 = R1 + 10", (r) => r + 10], ["R1 = R1 × 2", (r) => r * 2], ["합계 = R1", (r) => r]], KEY = 65, HIT = 1;
function serve(keep) {
  const s = { pc: 0, r1: 0, stack: [], buf: null, total: null, where: "main" }, out = [];
  const snap = (label, text) => out.push({ label, text, s: JSON.parse(JSON.stringify(s)) });
  const run = () => {
    s.r1 = MAIN[s.pc][1](s.r1);
    if (s.pc === MAIN.length - 1) s.total = s.r1;
    s.at = s.pc++;
  };
  while (s.pc <= HIT) { run(); snap("명령 하나 실행", `${s.at}번 명령을 실행해 R1이 ${s.r1}입니다.${s.at === HIT ? " 이때 키보드가 눌려 신호가 왔습니다. CPU는 실행하던 명령은 마치고 나서 신호를 봅니다." : ""}`); }
  s.stack.push(["돌아갈 곳", s.pc]);
  if (keep) s.stack.push(["R1", s.r1]);
  s.where = "save";
  snap("하던 일 적어 두기", keep ? `돌아와서 실행할 명령 번호 ${s.pc}와 R1의 값 ${josa(s.r1, "을", "를")} 스택에 적어 둡니다.` : `돌아와서 실행할 명령 번호 ${s.pc}만 적고, R1은 적어 두지 않았습니다.`);
  s.where = "table";
  snap("처리할 코드 찾기", "키보드 신호의 번호로 표(인터럽트 벡터 테이블)를 찾아봅니다. 표에는 번호마다 처리할 코드의 위치가 적혀 있습니다.");
  s.where = "isr"; s.r1 = KEY; s.buf = KEY;
  snap("처리 코드 실행", `처리 코드가 누른 키의 값 ${josa(KEY, "을", "를")} R1에 담아 버퍼로 옮깁니다. 원래 R1에 있던 값은 덮어써졌습니다.`);
  if (keep) s.r1 = s.stack.pop()[1];
  s.pc = s.stack.pop()[1]; s.where = "main"; s.at = null;
  snap("하던 일로 돌아가기", keep ? `적어 둔 값을 되돌려 R1은 다시 ${s.r1}, 다음 명령은 ${s.pc}번입니다.` : `다음 명령은 ${s.pc}번이 맞지만, R1에는 처리 코드가 쓰던 ${josa(s.r1, "이", "가")} 남아 있습니다.`);
  while (s.pc < MAIN.length) { run(); snap("명령 하나 실행", s.total === null ? `${s.at}번 명령을 실행해 R1이 ${s.r1}입니다.` : `${s.at}번 명령을 실행해 합계에 ${josa(s.r1, "을", "를")} 적습니다.`); }
  return out;
}
function serveFrames(keep) {
  const view = (s) => groups([group("하던 일", code(MAIN.map(([l], i) => `${i} &nbsp;${l}`), s.where === "main" && s.at != null ? s.at : [])),
    group("인터럽트 처리", code(["적어 두기", "표에서 찾기", "R1 = 누른 키, 버퍼 = R1"], { save: 0, table: 1, isr: 2 }[s.where] ?? []))])
    + groups([group("CPU", cells([cell(s.pc, "", "다음 명령"), cell(s.r1, "on", "R1")])), group("스택", cells(s.stack.length ? s.stack.map(([n, v]) => cell(v, "", n)) : [cell("빔", "empty")])),
      group("결과", cells([cell(s.buf ?? "·", s.buf === null ? "empty" : "", "키 버퍼"), cell(s.total ?? "·", s.total === null ? "empty" : s.total === 30 ? "good" : "bad", "합계")]))]);
  const r = serve(keep), fr = [{ html: view({ pc: 0, r1: 0, stack: [], buf: null, total: null }), text: "CPU가 명령을 차례로 실행합니다. (5 + 10) × 2 이니 합계는 30이 되어야 합니다. 도중에 키보드가 눌립니다." }];
  r.forEach((x, i) => {
    const end = i === r.length - 1;
    fr.push({ label: x.label, html: view(x.s) + (end ? score(`합계 <b>${x.s.total}</b> · 맞는 값 30`) : ""), text: x.text + (end ? (keep ? " 중간에 다녀왔는데도 결과가 맞습니다." : " 하던 일이 조용히 틀어졌습니다. 그래서 처리 코드는 자기가 쓸 레지스터를 먼저 적어 둡니다.") : "") });
  });
  return fr;
}

// 3. 종류. back: 처리한 뒤 돌아갈 명령 (다음 · 같은 명령 · 없음)
const LINES = (mid) => ["a = 1;", mid, "c = a + 1;"];
const KINDS = {
  key: { mid: "b = 2;", from: "CPU 밖", who: "키보드", name: "인터럽트", back: "next", cause: "b = 2 를 실행하는 동안 누군가 키보드를 눌렀습니다. 이 명령과는 아무 상관이 없는 일입니다.", act: "운영체제가 누른 키를 읽어 버퍼에 넣습니다." },
  call: { mid: "read(fd, buf, 5);", from: "CPU 안", who: "실행하던 명령", name: "트랩", back: "next", cause: "프로그램이 파일을 읽어 달라고 일부러 운영체제를 부르는 명령을 실행했습니다.", act: "운영체제가 파일을 읽어 줍니다. 이것이 시스템 콜입니다." },
  page: { mid: "b = list[0];", from: "CPU 안", who: "실행하던 명령", name: "폴트", back: "same", cause: "읽으려는 페이지가 아직 메모리에 없어 명령을 마치지 못했습니다.", act: "운영체제가 디스크에서 페이지를 가져다 놓습니다." },
  div: { mid: "b = a / 0;", from: "CPU 안", who: "실행하던 명령", name: "폴트", back: "none", cause: "정수를 0으로 나누라는 명령이라 CPU가 계산할 수 없습니다.", act: "운영체제가 살펴보니 고쳐 줄 수 있는 문제가 아닙니다." },
};
const resume = (back, at) => ({ next: at + 1, same: at, none: null })[back];
function kindFrames(key) {
  const k = KINDS[key], at = 1, to = resume(k.back, at), lines = LINES(k.mid);
  const view = (now, os, known) => groups([group("프로그램", code(lines, now ?? [])), group("운영체제", cells([cell(os, os === "쉬는 중" ? "empty" : "on")]))])
    + group("무슨 일인가", cells(known ? [cell(k.name, "on", "이름"), cell(k.from, "", "어디서"), cell(k.who, "", "누가")] : [cell("·", "empty")]));
  const end = { next: `${at + 1}번째 줄을 마쳤으니 다음 줄로 돌아갑니다.`, same: "명령을 마치지 못했으니 같은 줄을 다시 실행합니다. 이번에는 페이지가 있어서 성공합니다.", none: "돌아갈 곳이 없습니다. 프로그램을 끝냅니다." }[k.back];
  return [{ html: view(0, "쉬는 중"), text: "프로그램이 첫 줄을 실행하고 있습니다." },
    { label: "다음 줄 실행", html: view(at, "쉬는 중", true), text: k.cause },
    { label: "운영체제로 넘어가기", html: view(null, "처리 중", true), text: k.act },
    { label: "처리 끝", html: view(to, "쉬는 중", true) + score(`처리한 뒤 <b>${{ next: "다음 줄", same: "같은 줄 다시", none: "프로그램 끝" }[k.back]}</b>`), text: end }];
}

// 4. 처리하는 도중에 또 오면. at 온 칸 · len 걸리는 칸 · prio 클수록 급함
const CALLS = [{ name: "디스크", at: 2, len: 4, prio: 1 }, { name: "네트워크", at: 3, len: 2, prio: 3 }, { name: "키보드", at: 4, len: 1, prio: 2 }];
function nest(allow, calls = CALLS, total = SPAN) {
  const jobs = calls.map((c) => ({ ...c, left: c.len, start: null })), stack = [], pending = [], out = [];
  for (let k = 1; k <= total; k++) {
    const came = jobs.filter((j) => j.at === k);
    pending.push(...came);
    pending.sort((a, b) => b.prio - a.prio || a.at - b.at);
    const top = stack.at(-1);
    let began = null;
    if (pending.length && (!top || (allow && pending[0].prio > top.prio))) { began = pending.shift(); began.start = k; stack.push(began); }
    const now = stack.at(-1), cut = began && top ? top.name : null, was = out.at(-1);
    if (now && --now.left === 0) stack.pop();
    out.push({ name: now ? now.name : "일", kind: now ? "handle" : "work", came: came.map((j) => j.name), began: began && began.name, cut, stopped: cut && was.name === cut, ended: now && now.left === 0 ? now.name : null, stack: stack.filter((j) => j !== now).map((j) => j.name), pending: pending.map((j) => j.name) });
  }
  return { out, wait: Object.fromEntries(jobs.map((j) => [j.name, j.start - j.at])) };
}
function nestFrames(allow) {
  const r = nest(allow), slots = r.out.map((o) => [o.name, o.kind]);
  const view = (k) => { const o = r.out[k - 1]; return strip("CPU가 한 일", slots, k) + groups([group("기다리는 신호", cells(o && o.pending.length ? o.pending.map((n) => cell(n, "bad")) : [cell("없음", "empty")])), group("처리하다 만 것", cells(o && o.stack.length ? o.stack.map((n) => cell(n)) : [cell("없음", "empty")]))]); };
  const fr = [{ html: view(0), text: `급한 순서는 네트워크, 키보드, 디스크입니다. ${allow ? "처리하는 도중이라도 더 급한 신호가 오면 먼저 처리합니다." : "하나를 처리하는 동안에는 다른 신호를 받지 않습니다."}` }];
  r.out.forEach((o, i) => {
    const end = i === r.out.length - 1, t = [];
    if (o.came.length) t.push(`${o.came.join(", ")} 신호가 왔습니다.`);
    if (o.cut) t.push(o.stopped ? `더 급하므로 ${josa(o.cut, "을", "를")} 멈추고 ${o.began} 신호부터 처리합니다.` : `멈춰 둔 ${o.cut}보다 ${o.began} 쪽이 급하므로 ${o.began} 신호부터 처리합니다.`);
    else if (o.began) t.push(`${o.began} 신호를 처리하기 시작합니다.`);
    else if (o.came.length) t.push(`${o.name} 신호를 처리하는 중이라 기다리게 합니다.`);
    else t.push(o.kind === "work" ? "처리할 신호가 없어 하던 일을 합니다." : `${o.name} 신호를 이어서 처리합니다.`);
    if (o.ended) t.push(`${o.ended} 처리가 끝났습니다.`);
    fr.push({ label: "한 칸", html: view(i + 1) + (end ? score(`급한 네트워크 신호가 기다린 시간 <b>${r.wait.네트워크}칸</b>`) : ""), text: t.join(" ") });
  });
  return merge(fr);
}

// 5. 타이머. A는 끝나지 않는 프로그램, B는 3칸이면 끝나는 프로그램
const B_LEN = 3;
function timer(quantum, total = 12) {
  const slots = [], queue = ["A", "B"], left = { A: Infinity, B: B_LEN };
  let used = 0;
  while (slots.length < total) {
    const p = queue[0];
    slots.push([p, p === "A" ? "loop" : "work"]);
    left[p]--; used++;
    const ended = left[p] === 0;
    if (ended || (quantum && used === quantum)) {
      if (slots.length < total) slots.push(["OS", "os"]);
      queue.shift(); if (!ended) queue.push(p);
      used = 0;
    }
  }
  return { slots, left };
}
function timerFrames(quantum) {
  const r = timer(quantum), fr = [{ html: strip("CPU를 쓴 쪽", r.slots, 0), text: `A는 while (true) 로 끝없이 돌고, B는 ${B_LEN}칸이면 끝납니다. CPU는 하나입니다. ${quantum ? `타이머가 ${quantum}칸마다 신호를 보냅니다.` : "타이머가 없습니다."}` }];
  r.slots.forEach(([name], i) => {
    const end = i === r.slots.length - 1, done = r.slots.slice(0, i + 1).filter((s) => s[0] === "B").length;
    const t = name === "A" ? (quantum ? "A가 돕니다." : "A가 돕니다. A가 스스로 멈추지 않으니 운영체제의 코드는 실행될 기회가 없습니다.")
      : name === "B" ? (done === B_LEN ? "B가 일을 마쳤습니다." : "B가 일합니다.")
        : r.slots[i - 1][0] === "A" ? "타이머 신호가 와서 운영체제가 CPU를 되찾고, 다음 차례를 정합니다." : "B가 끝나서 운영체제가 다음 차례를 정합니다.";
    fr.push({ label: "한 칸", html: strip("CPU를 쓴 쪽", r.slots, i + 1) + (end ? score(done === B_LEN ? "<b>B 끝남</b> · A가 있어도 B가 일할 수 있음" : `<b>B는 ${done}칸</b> — 컴퓨터가 멈춘 것처럼 보임`) : ""), text: t });
  });
  return merge(fr);
}

const INTERRUPT = [
{ name: "기다리는 두 방법",
  head: "계속 들여다볼까, 부르면 갈까",
  sub: "라면 물이 끓는지 냄비 앞에 서서 볼 수도 있고, 주전자가 삑 울리면 갈 수도 있습니다. CPU가 느린 장치를 기다릴 때도 두 방법이 있습니다.",
  show: () => choose([["계속 확인하면", 1], ["가끔 확인하면", 4], ["신호를 받으면", 0]], (k) => play(watchFrames(k))),
  items: [
    ["인터럽트", `<p>CPU에 "지금 처리할 일이 생겼다" 고 알리는 신호, 그리고 그 신호를 받아 하던 일을 잠시 멈추고 처리하는 방식입니다. 처리가 끝나면 하던 일로 돌아갑니다.</p>`],
    ["폴링", `<p>장치의 상태를 CPU가 직접 되풀이해서 확인하는 방식입니다. 자주 보면 CPU를 버리고, 드물게 보면 늦게 압니다.</p>`],
    ["폴링이 나을 때도 있다", `<p>신호 하나를 처리할 때마다 하던 일을 멈추고 돌아오는 비용이 듭니다. 신호가 쉴 새 없이 오면 차라리 모아서 확인하는 편이 쌉니다. 리눅스는 네트워크 패킷이 몰리면 신호를 잠깐 끄고 폴링으로 바꿉니다.</p>`],
    ["큰 데이터는 DMA", `<p>디스크에서 읽은 데이터를 CPU가 한 조각씩 옮기면 그동안 다른 일을 못 합니다. DMA 장치가 메모리까지 옮겨 놓고, 다 끝났을 때 한 번만 신호를 보냅니다.</p>`],
  ],
  sum: "폴링은 CPU가 물어보고 인터럽트는 장치가 알려 준다. 언제 올지 모르는 일은 신호를 받는 편이 낫다" },

{ name: "다녀오는 과정",
  head: "하던 일을 적어 두어야 제대로 돌아온다",
  sub: "책을 읽다 전화를 받으려면 책갈피를 꽂아 둡니다. CPU도 어디까지 했는지 적어 두고 신호를 처리하러 갑니다.",
  show: () => choose([["모두 적어 두면", true], ["R1을 빠뜨리면", false]], (k) => play(serveFrames(k))),
  items: [
    ["인터럽트 서비스 루틴", `<p>신호를 처리하는 코드입니다. 인터럽트 핸들러라고도 합니다. 장치마다 다르고, 운영체제와 디바이스 드라이버가 준비해 둡니다.</p>`],
    ["인터럽트 벡터 테이블", `<p>신호 번호마다 처리할 코드의 위치를 적은 표입니다. 컴퓨터가 켜질 때 운영체제가 채워 둡니다. CPU는 번호만 보고 바로 찾아갑니다.</p>`],
    ["누가 무엇을 적어 두나", `<p>돌아갈 위치와 상태 레지스터는 CPU가 스스로 적고, 나머지 레지스터는 처리 코드가 쓰기 전에 적어 두는 것이 보통입니다.</p>`],
    ["문맥 교환과 다르다", `<p>인터럽트를 처리하고 나면 대개 하던 프로그램으로 그대로 돌아갑니다. 다른 프로그램으로 바꾸는 문맥 교환은 처리하는 도중에 운영체제가 필요하다고 판단할 때만 일어납니다.</p>`],
  ],
  sum: "실행하던 명령을 마치고 → 상태를 적어 두고 → 표에서 처리할 코드를 찾아 실행한 뒤 → 되돌려 이어서 한다" },

{ name: "종류",
  head: "밖에서 온 신호와 안에서 생긴 일",
  sub: "처리하는 길은 비슷하지만 원인이 다릅니다. 실행하던 명령 때문에 생겼는지, 처리한 뒤 어디로 돌아가는지를 보면 구분됩니다.",
  show: () => choose([["키보드", "key"], ["시스템 콜", "call"], ["페이지 폴트", "page"], ["0으로 나누기", "div"]], (k) => play(kindFrames(k))),
  items: [
    ["외부 인터럽트", `<p>키보드 · 디스크 · 네트워크 · 타이머처럼 CPU 밖의 장치가 보냅니다. 실행 중인 명령과 상관없이 아무 때나 오므로 비동기라고 합니다. 좁은 뜻의 인터럽트는 이것만 가리킵니다.</p>`],
    ["예외", `<p>실행하던 명령 때문에 생기는 일입니다. 같은 명령을 같은 상황에서 실행하면 또 생기므로 동기라고 합니다. 트랩과 폴트가 여기에 듭니다. 책에 따라 내부 인터럽트라고도 합니다.</p>`],
    ["소프트웨어 인터럽트", `<p>프로그램이 일부러 일으키는 것입니다. 시스템 콜이 대표적입니다.</p>`],
    ["책마다 이름이 다르다", `<p>트랩을 예외 전체를 부르는 말로 쓰는 책도 있습니다. 이름보다 "누가 일으켰나", "어디로 돌아가나" 로 기억하면 헷갈리지 않습니다.</p>`],
  ],
  sum: "장치가 아무 때나 보내면 외부 인터럽트, 실행하던 명령이 일으키면 예외다" },

{ name: "겹치면",
  head: "처리하는 중에 더 급한 신호가 오면",
  sub: "신호는 한꺼번에 몰려올 수 있습니다. 하나씩 끝낼 때까지 막아 둘 수도 있고, 더 급한 것을 먼저 받을 수도 있습니다.",
  show: () => choose([["하나씩 처리", false], ["급한 것 먼저", true]], (k) => play(nestFrames(k))),
  items: [
    ["인터럽트 막기", `<p>처리 코드가 중요한 데이터를 고치는 동안에는 다른 신호를 잠깐 막아 둡니다(마스킹). 오래 막으면 급한 신호가 늦어지므로 짧게 끝내야 합니다.</p>`],
    ["막을 수 없는 신호", `<p>메모리 고장처럼 바로 알아야 하는 신호는 막을 수 없게 따로 둡니다. NMI(Non-Maskable Interrupt)라고 합니다.</p>`],
    ["둘로 나누기", `<p>처리 코드는 꼭 지금 해야 할 일만 하고, 오래 걸리는 일은 뒤로 미룹니다. 리눅스에서는 앞을 상반부(top half), 뒤를 하반부(bottom half)라고 부릅니다.</p>`],
  ],
  sum: "우선순위를 두면 급한 신호가 덜 기다리고, 처리 코드는 짧을수록 좋다" },

{ name: "타이머",
  head: "타이머가 있어야 운영체제가 CPU를 되찾는다",
  sub: "운영체제도 프로그램이라 CPU를 받아야 실행됩니다. 끝나지 않는 프로그램이 CPU를 쥐고 있으면 누가 빼앗을까요?",
  show: () => choose([["타이머가 없으면", 0], ["타이머가 있으면", 3]], (k) => play(timerFrames(k))),
  items: [
    ["타이머 인터럽트", `<p>정해진 시간마다 하드웨어가 보내는 신호입니다. 이때 운영체제의 코드가 실행되면서 다음에 누가 CPU를 쓸지 정합니다. 시간을 잘게 나눠 쓰는 선점형 스케줄링은 이 신호 덕분에 가능합니다.</p>`],
    ["프로그램이 끌 수는 없나", `<p>타이머나 인터럽트를 끄는 명령은 커널 모드에서만 쓸 수 있습니다. 일반 프로그램이 쓰려 하면 예외가 생겨 운영체제로 넘어갑니다.</p>`],
    ["기다리는 동안 CPU가 노는 것은 아니다", `<p>프로그램이 디스크나 네트워크를 기다리면 운영체제는 그 스레드를 재우고 다른 스레드를 실행합니다. 장치가 준비됐다는 인터럽트가 오면 다시 깨웁니다.</p>`],
  ],
  sum: "타이머 인터럽트가 정해진 시간마다 CPU를 운영체제에 돌려주어, 한 프로그램이 독차지하지 못한다" },
];
