// 스레드 여럿이 명령을 하나씩 번갈아 실행하는 흉내. 명령: [종류, ...]
const NAMES = "ABCD";
function init(progs, { shared = {}, sems = {}, mutex = false } = {}) {
  return { th: progs.map(() => ({ pc: 0, reg: null, status: "ready" })), shared: { ...shared },
    sem: Object.fromEntries(Object.entries(sems).map(([k, v]) => [k, { v, q: [] }])), mx: mutex ? { owner: null, q: [] } : null,
    inside: [], maxInside: 0, wasted: 0, ticks: 0 };
}
function step(st, progs, t) {
  const th = st.th[t], at = th.pc, ins = progs[t][at], n = NAMES[t];
  const next = (who = t) => { st.th[who].pc++; st.th[who].status = st.th[who].pc >= progs[who].length ? "done" : "ready"; };
  let msg, kind = "run";
  st.ticks++;
  switch (ins[0]) {
    case "load": th.reg = st.shared[ins[1]]; msg = `${n}가 ${ins[1]} 값 ${josa(th.reg, "을", "를")} 읽어 둡니다.`; next(); break;
    case "add": th.reg += 1; msg = `${n}가 읽어 둔 값에 1을 더해 ${josa(th.reg, "을", "를")} 만듭니다. 아직 ${ins[1] || "count"}에는 쓰지 않았습니다.`; next(); break;
    case "store": st.shared[ins[1]] = th.reg; msg = `${n}가 ${ins[1]}에 ${josa(th.reg, "을", "를")} 씁니다.`; next(); break;
    case "set": st.shared[ins[1]] = ins[2]; msg = `${n}가 ${ins[1]}에 ${ins[2]} 값을 넣습니다.`; next(); break;
    case "P": {
      const s = st.sem[ins[1]];
      if (s.v > 0) { s.v--; msg = `${n}가 P: ${ins[1]}가 ${josa(s.v + 1, "이라", "라")} 1 줄이고(${s.v}) 지나갑니다.`; next(); }
      else { s.q.push(t); th.status = "blocked"; kind = "block"; msg = `${n}가 P: ${ins[1]}가 0이라 기다리는 줄에 서서 잠듭니다.`; }
      break;
    }
    case "V": {
      const s = st.sem[ins[1]];
      if (s.q.length) { const w = s.q.shift(); next(w); msg = `${n}가 V: 기다리던 ${NAMES[w]}를 깨워 P를 지나가게 합니다. ${ins[1]}는 0 그대로입니다.`; }
      else { s.v++; msg = `${n}가 V: 기다리는 스레드가 없어 ${ins[1]}를 1 늘립니다(${s.v}).`; }
      next(); break;
    }
    case "lock": {
      const m = st.mx;
      if (m.owner === null) { m.owner = t; msg = `${n}가 락을 잡습니다.`; next(); }
      else { m.q.push(t); th.status = "blocked"; kind = "block"; msg = `${n}가 락을 잡으려 했지만 ${NAMES[m.owner]}가 쥐고 있어 잠들어 기다립니다.`; }
      break;
    }
    case "unlock": {
      const m = st.mx;
      if (m.owner !== t) { kind = "error"; msg = `${n}가 락을 풀려 했지만 락의 주인이 ${m.owner === null ? "없어서" : `${NAMES[m.owner]}라서`} 거절됩니다. 뮤텍스는 잡은 스레드만 풀 수 있습니다.`; }
      else if (m.q.length) { const w = m.q.shift(); m.owner = w; next(w); msg = `${n}가 락을 풀자 기다리던 ${NAMES[w]}가 깨어나 바로 넘겨받습니다.`; }
      else { m.owner = null; msg = `${n}가 락을 풉니다.`; }
      next(); break;
    }
    case "spin": {
      const m = st.mx;
      if (m.owner === null) { m.owner = t; msg = `${n}가 락이 비어 있어 잡습니다.`; next(); }
      else { st.wasted++; kind = "spin"; msg = `${n}가 락이 풀렸는지 확인합니다. 아직 ${NAMES[m.owner]}가 쥐고 있어 다시 확인하러 돌아갑니다(헛돎).`; }
      break;
    }
    case "release": st.mx.owner = null; msg = `${n}가 락을 풉니다. 기다리는 스레드를 깨우지 않아도 됩니다. 확인하던 쪽이 알아서 봅니다.`; next(); break;
    case "work": msg = `${n}가 락을 쥔 채 일합니다.`; next(); break;
    case "enter": st.inside.push(t); st.maxInside = Math.max(st.maxInside, st.inside.length); kind = st.inside.length > 1 ? "error" : "run";
      msg = `${n}가 임계 구역에 들어갑니다.${st.inside.length > 1 ? ` 지금 안에 ${st.inside.map((x) => NAMES[x]).join(", ")} ${st.inside.length}개가 함께 있습니다.` : ""}`; next(); break;
    case "leave": st.inside = st.inside.filter((x) => x !== t); msg = `${n}가 임계 구역에서 나옵니다.`; next(); break;
    case "wait": {
      const busy = ins[1](st.shared);
      if (busy) { st.wasted++; kind = "spin"; msg = `${n}가 조건(${ins[2]})이 참이라 기다립니다.`; }
      else { msg = `${n}가 조건(${ins[2]})이 거짓이라 빠져나옵니다.`; next(); }
      break;
    }
  }
  return { t, kind, msg, at };
}
// 순서표(schedule)대로 실행. "rr" 이면 깨어 있는 스레드를 돌아가며. 잠든 스레드 차례는 건너뛴다
function run(progs, opts = {}, schedule = "rr", max = 40) {
  const st = init(progs, opts), out = [];
  let last = -1;
  for (let k = 0; out.length < max; k++) {
    let t;
    if (schedule === "rr") {
      const ready = progs.map((_, i) => (last + 1 + i) % progs.length).filter((i) => st.th[i].status === "ready");
      if (!ready.length) break;
      t = ready[0];
    } else {
      if (k >= schedule.length) break;
      t = schedule[k];
      if (st.th[t].status !== "ready") continue;
    }
    last = t;
    const r = step(st, progs, t);
    out.push({ ...r, st: JSON.parse(JSON.stringify(st)) });
  }
  return { out, st, stuck: st.th.some((x) => x.status !== "done") };
}

const lineOf = (ins) => ({
  load: () => `r = ${ins[1]};`, add: () => "r = r + 1;", store: () => `${ins[1]} = r;`, set: () => `${ins[1]} = ${ins[2]};`,
  P: () => `P(${ins[1]});`, V: () => `V(${ins[1]});`, lock: () => "lock(m);", unlock: () => "unlock(m);",
  spin: () => "while (!tryLock(m)) {}", release: () => "unlock(m);", work: () => "// 일하기",
  enter: () => "// ── 임계 구역 시작", leave: () => "// ── 임계 구역 끝", wait: () => `while (${ins[2]}) {}`,
})[ins[0]]();
const statusName = { ready: "", blocked: " · 잠듦", done: " · 끝" };
function view(progs, st, now, extra = "") {
  const lanes = progs.map((p, t) => group(`${NAMES[t]}${statusName[st.th[t].status]}`, code(p.map(lineOf), now && now.t === t ? now.at : [])));
  const box = [];
  for (const [k, v] of Object.entries(st.shared)) box.push(cell(`${k} = ${v}`));
  for (const [k, s] of Object.entries(st.sem)) box.push(cell(`${k} = ${s.v}`, "on", s.q.length ? `줄: ${s.q.map((x) => NAMES[x]).join(" ")}` : "줄 없음"));
  if (st.mx) box.push(cell(`락 주인 ${st.mx.owner === null ? "없음" : NAMES[st.mx.owner]}`, "on", st.mx.q.length ? `줄: ${st.mx.q.map((x) => NAMES[x]).join(" ")}` : "줄 없음"));
  box.push(cell(st.inside.length ? st.inside.map((x) => NAMES[x]).join(", ") : "아무도 없음", st.inside.length > 1 ? "bad" : st.inside.length ? "good" : "empty", "임계 구역 안"));
  return groups(lanes) + group("함께 쓰는 것", cells(box)) + extra;
}
function frames(progs, opts, schedule, intro, end, max) {
  const r = run(progs, opts, schedule, max), st0 = init(progs, opts);
  const fr = [{ html: view(progs, st0), text: intro }];
  r.out.forEach((s, i) => {
    const last = i === r.out.length - 1;
    fr.push({ label: `${NAMES[s.t]} 한 걸음`, text: s.msg + (last ? " " + end.text(r) : ""), html: view(progs, s.st, s) + (last ? score(end.score(r)) : "") });
  });
  return fr;
}

// 1. 끼어들면
const INC = [["load", "count"], ["add"], ["store", "count"]];
const INC_LOCK = [["lock"], ["load", "count"], ["add"], ["store", "count"], ["unlock"]];
function raceFrames(key) {
  const lock = key === "lock", progs = lock ? [INC_LOCK, INC_LOCK] : [INC, INC];
  const schedule = key === "seq" ? [0, 0, 0, 1, 1, 1] : key === "mix" ? [0, 1, 0, 1, 0, 1] : "rr";
  return frames(progs, { shared: { count: 0 }, mutex: lock }, schedule,
    `A와 B가 count를 1씩 늘립니다. count++ 한 줄도 CPU에서는 읽기 · 더하기 · 쓰기 세 걸음이고, 운영체제는 그 사이 어디서든 스레드를 바꿀 수 있습니다.${lock ? " 이번에는 세 걸음을 락으로 감쌉니다." : ""}`,
    { text: (r) => (r.st.shared.count === 2 ? "두 번 더해 2가 되었습니다." : `두 번 더했는데 ${r.st.shared.count}입니다. 둘 다 0을 읽어 두고 각자 1을 썼기 때문입니다. 이것이 경쟁 상태입니다.`),
      score: (r) => `count = <b>${r.st.shared.count}</b> · 맞는 값 2` });
}

// 2. 자리가 여럿이면
const SLOT = [["P", "S"], ["enter"], ["leave"], ["V", "S"]];
const slotFrames = (k) => frames([SLOT, SLOT, SLOT, SLOT], { sems: { S: k } }, "rr",
  `세마포어 S는 남은 자리 수입니다. 처음 ${k}자리에 스레드 넷이 차례로 들어오려 합니다. P는 자리를 하나 쓰고, V는 하나 돌려줍니다.`,
  { text: (r) => `모두 끝났습니다. 임계 구역 안에 동시에 있던 스레드는 많아야 ${r.st.maxInside}개로, 처음 자리 수를 넘지 않았습니다.`, score: (r) => `동시에 안에 있던 수 최대 <b>${r.st.maxInside}</b> · 자리 ${k}개` });

// 3. 주인이 있느냐
function ownerFrames(key) {
  if (key === "mutex") return frames([[["lock"], ["enter"], ["leave"], ["unlock"]], [["unlock"], ["lock"], ["enter"], ["leave"], ["unlock"]]], { mutex: true }, [0, 0, 1, 1, 0, 0, 1, 1, 1],
    "A가 락을 잡고 임계 구역에 있는 동안, B가 남의 락을 풀어 보려 합니다.",
    { text: () => "주인만 풀 수 있어서 둘이 동시에 안에 있던 적이 없습니다.", score: (r) => `동시에 안에 있던 수 최대 <b>${r.st.maxInside}</b>` });
  if (key === "binary") return frames([[["P", "S"], ["enter"], ["leave"], ["V", "S"]], [["V", "S"]], [["P", "S"], ["enter"], ["leave"], ["V", "S"]]], { sems: { S: 1 } }, [0, 0, 1, 2, 2, 0, 0, 2, 2],
    "값이 0과 1뿐인 이진 세마포어 S = 1로 같은 일을 합니다. 세마포어에는 주인이 없어서 누구나 V를 할 수 있습니다.",
    { text: (r) => `B가 한 V 한 번 때문에 한때 ${r.st.maxInside}개가 함께 안에 있었습니다. V가 P보다 한 번 많아 S가 ${r.st.sem.S.v}로 끝났습니다. 이제 둘이 함께 들어갈 수 있는 상태가 남았습니다.`, score: (r) => `동시에 안에 있던 수 최대 <b>${r.st.maxInside}</b> · 끝난 뒤 S = <b>${r.st.sem.S.v}</b>` });
  return frames([[["P", "S"], ["load", "result"]], [["set", "result", 42], ["V", "S"]]], { shared: { result: 0 }, sems: { S: 0 } }, [0, 1, 1, 0],
    "주인이 없다는 점을 거꾸로 쓰면 신호가 됩니다. S = 0에서 시작해, A는 B가 결과를 만들 때까지 기다립니다.",
    { text: (r) => `A가 B의 결과 ${josa(r.st.th[0].reg, "을", "를")} 읽었습니다. 먼저 와도 기다리기 때문에 순서가 지켜집니다.`, score: (r) => `A가 읽은 값 <b>${r.st.th[0].reg}</b>` });
}

// 4. 헛돌기와 잠들기. CPU 하나가 한 칸에 한 걸음씩
const SPIN = { A: [["spin"], ["work"], ["work"], ["work"], ["release"]], B: [["spin"], ["work"], ["release"]] };
const SLEEP = { A: [["lock"], ["work"], ["work"], ["work"], ["unlock"]], B: [["lock"], ["work"], ["unlock"]] };
function waitFrames(key) {
  const p = key === "spin" ? SPIN : SLEEP, progs = [p.A, p.B], r = run(progs, { mutex: true });
  const line = (k) => group("CPU가 쓴 시간 · 한 칸 한 걸음", cells(r.out.map((s, i) => (i > k ? cell("·", "empty") : cell(NAMES[s.t], s.kind === "spin" ? "bad" : s.kind === "block" ? "done" : "good", s.kind === "spin" ? "헛돎" : s.kind === "block" ? "잠듦" : "일")))));
  const fr = [{ html: view(progs, init(progs, { mutex: true })) + line(-1), text: `CPU 하나가 A와 B를 한 걸음씩 번갈아 실행합니다. A가 먼저 락을 잡고 세 걸음 일합니다. B는 ${key === "spin" ? "락이 풀릴 때까지 계속 확인합니다(스핀 락)" : "락이 잡혀 있으면 잠들고, 풀릴 때 깨워 달라고 합니다"}.` }];
  r.out.forEach((s, i) => {
    const last = i === r.out.length - 1;
    fr.push({ label: `${NAMES[s.t]} 한 걸음`, text: s.msg + (last ? ` 모두 ${r.out.length}칸이 걸렸고, ${r.st.wasted ? `그중 ${r.st.wasted}칸은 아무 일도 하지 못했습니다.` : "헛돈 칸은 없습니다."}` : ""), html: view(progs, s.st, s) + line(i) + (last ? score(`걸린 시간 <b>${r.out.length}칸</b> · 헛돈 시간 <b>${r.st.wasted}칸</b>`) : "") });
  });
  return fr;
}

// 5. 피터슨 알고리즘. flag는 "들어가고 싶다", turn은 "양보받은 쪽"
const peterson = (i, useTurn = true) => {
  const me = NAMES[i], you = NAMES[1 - i];
  return [["set", `flag${me}`, "true"], ...(useTurn ? [["set", "turn", `"${you}"`]] : []),
    ["wait", useTurn ? (s) => s[`flag${you}`] === "true" && s.turn === `"${you}"` : (s) => s[`flag${you}`] === "true", useTurn ? `flag${you} && turn == ${you}` : `flag${you}`],
    ["enter"], ["leave"], ["set", `flag${me}`, "false"]];
};
function petersonFrames(key) {
  const turn = key !== "flag", progs = [peterson(0, turn), peterson(1, turn)];
  const shared = turn ? { flagA: "false", flagB: "false", turn: '"A"' } : { flagA: "false", flagB: "false" };
  const schedule = key === "alone" ? [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1] : "rr";
  return frames(progs, { shared }, schedule,
    turn ? "A와 B가 락 없이 공유 변수 세 개만으로 서로 비켜 줍니다. 들어가고 싶으면 flag를 세우고, turn을 상대에게 넘긴 뒤, 상대도 원하고 차례도 상대이면 기다립니다."
      : "turn 없이 flag만 씁니다. 들어가고 싶으면 flag를 세우고, 상대의 flag가 서 있으면 기다립니다.",
    { text: (r) => (r.stuck ? "A와 B 모두 상대가 원한다는 flag만 보고 기다립니다. 둘 다 영원히 들어가지 못합니다. turn이 없으면 누가 양보할지 정할 수 없습니다." : `둘 다 임계 구역을 지나갔고, 안에 동시에 있던 적은 ${r.st.maxInside > 1 ? "있었습니다" : "없습니다"}. 둘이 겹치면 turn을 나중에 넘긴 쪽이 기다립니다.`),
      score: (r) => (r.stuck ? "<b>교착</b> — 둘 다 기다림" : `동시에 안에 있던 수 최대 <b>${r.st.maxInside}</b>`) }, 16);
}

const SEMAPHORE_MUTEX = [
{ name: "끼어들면",
  head: "한 줄짜리 count++도 중간에 끼어들 수 있다",
  sub: "여러 스레드가 같은 데이터를 고치면 실행 순서에 따라 결과가 달라집니다. 이것을 경쟁 상태라고 합니다. 같은 일을 세 가지 순서로 실행해 봅니다.",
  show: () => choose([["차례대로", "seq"], ["번갈아 끼어들면", "mix"], ["락을 걸면", "lock"]], (k) => play(raceFrames(k))),
  items: [
    ["임계 구역", `<p>공유 데이터를 건드리는 코드 부분을 <b>임계 구역</b>이라고 합니다. 한 번에 한 스레드만 들어가게 해야 결과가 실행 순서와 상관없이 같아집니다.</p>`],
    ["좋은 해법의 세 조건", `<p>한 번에 하나만 들어간다(상호 배제), 아무도 안에 없으면 원하는 쪽이 곧 들어간다(진행), 기다리는 쪽이 언젠가는 들어간다(한정된 대기). 셋을 모두 지켜야 합니다.</p>`],
    ["왜 하드웨어 도움이 필요할까", `<p>"락이 비었는지 보고 잡기" 도 두 걸음이라 그 사이에 끼어들 수 있습니다. 그래서 CPU는 확인과 변경을 끊기지 않게 한 번에 하는 명령(test-and-set, compare-and-swap)을 주고, 락은 이것으로 만듭니다.</p>`],
    ["커널 안에서도", `<p>운영체제 커널도 같은 문제를 겪습니다. 데이터를 고치다 인터럽트가 와서 같은 데이터를 건드리거나, CPU 둘이 동시에 커널 데이터에 접근할 때입니다. 잠깐 인터럽트를 막거나 데이터마다 락을 겁니다.</p>`],
  ],
  sum: "읽기 · 더하기 · 쓰기 사이에 다른 스레드가 끼어들면 값을 잃고, 락으로 감싸면 한 번에 하나만 들어간다" },

{ name: "자리가 여럿이면",
  head: "세마포어는 남은 자리를 센다",
  sub: "세마포어는 정수 하나와 기다리는 줄입니다. 들어갈 때 P로 하나 줄이고, 0이면 잠들어 기다립니다. 나올 때 V로 하나 늘리거나 기다리던 스레드를 깨웁니다.",
  show: () => choose([["자리 2개", 2], ["자리 1개", 1], ["자리 3개", 3]], (k) => play(slotFrames(k))),
  items: [
    ["P와 V", `<p>네덜란드어에서 온 이름으로, P는 "기다려 보고 줄이기", V는 "늘리고 알리기" 입니다. 책에 따라 wait · signal, acquire · release라고도 합니다. 둘 다 중간에 끊기지 않게 실행되어야 합니다.</p>`],
    ["계수 세마포어", `<p>값이 2 이상일 수 있으면 계수 세마포어입니다. DB 커넥션 10개를 나눠 쓰듯, 같은 자원이 여러 개 있을 때 동시에 쓰는 수를 제한합니다.</p>`],
    ["기다리는 동안", `<p>원본 교재의 P는 <code>while S == 0 do wait</code>처럼 계속 확인하는 모양이지만, 실제 운영체제의 세마포어는 기다리는 스레드를 줄에 세워 재우고 V가 깨웁니다. 넷째 탭에서 두 방식을 견줍니다.</p>`],
  ],
  sum: "세마포어는 남은 자리 수를 세어, 자리가 없으면 재우고 자리가 나면 깨운다" },

{ name: "주인이 있느냐",
  head: "뮤텍스는 잡은 쪽만 풀 수 있다",
  sub: "뮤텍스를 \"값이 0과 1뿐인 세마포어\" 라고 부르기도 하지만 결정적인 차이가 있습니다. 뮤텍스에는 주인이 있습니다.",
  show: () => choose([["뮤텍스", "mutex"], ["이진 세마포어", "binary"], ["신호로 쓰기", "signal"]], (k) => play(ownerFrames(k))),
  items: [
    ["뮤텍스", `<p>상호 배제(<b>Mut</b>ual <b>Ex</b>clusion)의 줄임말입니다. lock으로 잡고 unlock으로 풀며, 잡은 스레드만 풀 수 있습니다. 자바의 <code>ReentrantLock</code>은 주인이 아닌 스레드가 풀면 IllegalMonitorStateException을 던집니다.</p>`],
    ["세마포어는 신호에 맞다", `<p>세마포어는 누구나 V를 할 수 있어서 "B가 끝나면 A를 진행시켜라" 같은 순서 맞추기에 씁니다. 생산자가 만들 때마다 V, 소비자가 가져갈 때마다 P를 하는 생산자-소비자 문제가 대표적입니다.</p>`],
    ["무엇을 언제 쓸까", `<p>공유 데이터를 한 번에 하나만 고치게 하려면 뮤텍스, 같은 자원 N개를 나눠 쓰거나 스레드 사이에 신호를 주려면 세마포어가 맞습니다.</p>`],
    ["자바에서는", `<p><code>synchronized</code>와 <code>ReentrantLock</code>이 뮤텍스 역할을, <code>java.util.concurrent.Semaphore</code>가 계수 세마포어 역할을 합니다. Semaphore에는 주인이 없어서 다른 스레드가 release해도 됩니다.</p>`],
  ],
  sum: "뮤텍스는 주인이 있어 잡은 쪽만 풀고, 세마포어는 주인이 없어 자리 세기와 신호 주기에 쓴다" },

{ name: "기다리는 법",
  head: "계속 확인할까, 잠들었다 깨어날까",
  sub: "락이 잡혀 있을 때 기다리는 방법은 둘입니다. 계속 확인하며 헛도는 스핀 락과, 잠들었다가 풀리면 깨어나는 방식입니다. CPU 하나에서 견줘 봅니다.",
  show: () => choose([["계속 확인하면", "spin"], ["잠들면", "sleep"]], (k) => play(waitFrames(k))),
  items: [
    ["바쁜 대기", `<p>계속 확인하며 기다리는 것을 바쁜 대기(busy waiting)라고 합니다. CPU가 하나면 락을 쥔 스레드가 일할 시간을 빼앗아서 손해만 봅니다.</p>`],
    ["그래도 스핀 락을 쓰는 곳", `<p>CPU가 여럿이고 임계 구역이 아주 짧으면, 잠들고 깨어나는 문맥 교환보다 잠깐 도는 편이 빠릅니다. 그래서 커널 내부나 짧은 구간에는 스핀 락을 쓰고, 오래 걸릴 수 있으면 재웁니다.</p>`],
    ["섞어 쓰기", `<p>많은 락 구현은 잠깐 돌아 보다가 그래도 안 풀리면 잠듭니다. 자바의 synchronized도 경쟁이 없으면 가볍게 처리하고, 경쟁이 심해지면 운영체제의 기다리기로 넘어갑니다.</p>`],
  ],
  sum: "CPU 하나에서는 잠드는 편이 낫고, 코어가 여럿이고 구간이 짧으면 잠깐 도는 스핀 락이 낫다" },

{ name: "피터슨 알고리즘",
  head: "락 없이 변수 둘로 서로 비켜 준다",
  sub: "하드웨어 도움 없이 공유 변수만으로 두 스레드의 상호 배제를 만든 방법입니다. flag는 \"들어가고 싶다\", turn은 \"양보받은 쪽\" 입니다.",
  show: () => choose([["번갈아 실행하면", "rr"], ["혼자 들어가면", "alone"], ["turn 없이", "flag"]], (k) => play(petersonFrames(k))),
  items: [
    ["왜 turn이 필요할까", `<p>flag만 쓰면 둘이 동시에 flag를 세웠을 때 서로 기다리다 아무도 못 들어갑니다. turn을 상대에게 넘기면, 둘이 겹쳐도 마지막에 넘긴 쪽이 양보하게 되어 한쪽은 꼭 들어갑니다.</p>`],
    ["데커와 제과점 알고리즘", `<p>데커 알고리즘은 피터슨보다 먼저 나온, flag와 turn을 쓰는 두 스레드용 방법입니다. 제과점 알고리즘은 번호표를 받아 가장 작은 번호부터 들어가는 방식으로 N개 스레드에 쓸 수 있습니다.</p>`],
    ["요즘 CPU에서는 그대로 안 된다", `<p>요즘 CPU와 컴파일러는 빠르게 하려고 메모리 읽기 · 쓰기 순서를 바꿀 수 있어서, 피터슨 알고리즘을 그냥 옮겨 쓰면 깨질 수 있습니다. 그래서 실제로는 CPU의 원자적 명령으로 만든 락을 씁니다. 자바라면 volatile로 순서를 지켜야 합니다.</p>`],
  ],
  sum: "피터슨 알고리즘은 flag와 turn으로 두 스레드를 비켜 주게 하지만, 실제로는 원자적 명령으로 만든 락을 쓴다" },
];
