// 스레드 여럿이 자원을 잡고 놓는 흉내. 명령: take 잡기 · all 한꺼번에 · try 못 잡으면 다 내려놓기 · free 놓기 · leave 다 놓고 나가기 · work 일하기
const NAMES = "ABCDE";
const sum = (list) => list.reduce((a, b) => a + b, 0);
function init(progs, caps) {
  return { th: progs.map(() => ({ pc: 0, hold: [], want: null, done: false })), free: { ...caps }, queue: [] };
}
function step(st, progs, t) {
  const th = st.th[t], at = th.pc, [op, arg] = progs[t][at], n = NAMES[t], events = [];
  const next = (x, who) => { x.pc++; x.done = x.pc >= progs[who].length; };
  const give = (who, list) => { list.forEach((r) => { st.free[r]--; st.th[who].hold.push(r); }); st.th[who].want = null; next(st.th[who], who); };
  // 놓은 자원은 먼저 줄을 선 스레드부터 넘겨준다
  const release = (r) => {
    th.hold.splice(th.hold.indexOf(r), 1);
    st.free[r]++;
    for (const w of [...st.queue]) if (st.th[w].want.every((x) => st.free[x] > 0)) {
      const got = st.th[w].want;
      st.queue.splice(st.queue.indexOf(w), 1);
      give(w, got);
      events.push({ t: w, kind: "woken", list: got });
    }
  };
  let kind = op;
  if (op === "take" || op === "all" || op === "try") {
    const list = [arg].flat();
    if (list.every((r) => st.free[r] > 0)) { give(t, list); kind = "got"; }
    else if (op === "try") { kind = "back"; th.pc = 0; [...th.hold].forEach(release); }
    else { th.want = list; st.queue.push(t); kind = "wait"; }
    return { t, at, kind, list, events };
  }
  if (op === "free") release(arg);
  if (op === "leave") [...th.hold].forEach(release);
  next(th, t);
  return { t, at, kind, list: op === "free" ? [arg] : [], events };
}
const ready = (st, t) => !st.th[t].done && !st.th[t].want;
// 순서표대로 먼저 실행하고, 남은 것은 움직일 수 있는 스레드를 돌아가며 실행한다
function run(progs, caps, schedule = [], max = 99) {
  const st = init(progs, caps), out = [], plan = [...schedule];
  let last = -1;
  while (out.length < max) {
    let t = plan.length ? plan.shift() : progs.map((_, i) => (last + 1 + i) % progs.length).find((i) => ready(st, i));
    if (t === undefined) break;
    if (!ready(st, t)) continue;
    last = t;
    const r = step(st, progs, t);
    out.push({ ...r, st: JSON.parse(JSON.stringify(st)) });
  }
  return { out, st, stuck: st.th.some((x) => !x.done) };
}

// 끝낼 수 있는 스레드를 하나씩 지워 본다. 끝까지 남는 스레드가 데드락이다
function detect(list, free) {
  const work = { ...free }, left = list.map((_, i) => i), order = [];
  for (;;) {
    const i = left.find((x) => list[x].want.every((r) => work[r] > 0));
    if (i === undefined) return { order, left };
    list[i].hold.forEach((r) => work[r]++);
    left.splice(left.indexOf(i), 1);
    order.push({ i, work: { ...work } });
  }
}

const lineOf = ([op, arg]) => ({ take: `lock(${arg});`, all: `lock(${[arg].flat().join(", ")});`, try: `if (!tryLock(${arg})) 처음으로`, free: `unlock(${arg});`, work: "// 일하기" })[op];
const holders = (st, r) => st.th.map((x, i) => (x.hold.includes(r) ? NAMES[i] : "")).filter(Boolean).join(", ");
function lanes(progs, st, now) {
  const state = (x) => (x.done ? " · 끝" : x.want ? ` · ${x.want.join(", ")} 기다림` : "");
  return groups(progs.map((p, t) => group(NAMES[t] + state(st.th[t]), code(p.map(lineOf), now && now.t === t ? now.at : []))))
    + group("락을 쥔 스레드", cells(Object.keys(st.free).map((r) => { const h = holders(st, r); return cell(h || "없음", h ? "on" : "empty", `락 ${r}`); })));
}
const list = (x) => x.join("와 ");
const tell = (s) => {
  const n = NAMES[s.t], r = list(s.list);
  const main = { got: `${n}가 락 ${r}를 잡습니다.`, wait: `${n}가 락 ${r}를 잡으려 했지만 남이 쥐고 있어 기다립니다.`, back: `${n}가 락 ${r}를 잡지 못해, 쥐고 있던 락을 내려놓고 처음부터 다시 합니다.`, free: `${n}가 락 ${r}를 놓습니다.`, work: `${n}가 락 두 개를 쥐고 일합니다.` }[s.kind];
  return [main, ...s.events.map((e) => `기다리던 ${NAMES[e.t]}가 락 ${list(e.list)}를 넘겨받습니다.`)].join(" ");
};
function lockFrames(progs, caps, schedule, intro, good) {
  const r = run(progs, caps, schedule), waits = r.st.th.map((x, i) => x.want && `${NAMES[i]}는 ${holders(r.st, x.want[0])}가 쥔 ${x.want[0]}를`).filter(Boolean);
  const fr = [{ html: lanes(progs, init(progs, caps)), text: intro }];
  r.out.forEach((s, i) => {
    const end = i === r.out.length - 1;
    fr.push({ label: `${NAMES[s.t]} 한 걸음`, html: lanes(progs, s.st, s) + (end ? score(r.stuck ? "<b>데드락</b> — 아무도 움직일 수 없음" : "<b>둘 다 끝남</b>") : ""),
      text: tell(s) + (end ? " " + (r.stuck ? `${waits.join(", ")} 기다립니다. 둘 다 기다리느라 자기 락을 놓지 못하므로 영원히 풀리지 않습니다.` : good) : "") });
  });
  return fr;
}

// 1. 서로 기다리면
const both = (a, b, first = "take", second = "take") => [[first, a], [second, b], ["work"], ["free", b], ["free", a]];
const CROSS = [both("X", "Y"), both("Y", "X")], ONE = { X: 1, Y: 1 };
const meetFrames = (key) => lockFrames(CROSS, ONE, key === "cross" ? [0, 1] : [0, 0, 0, 0, 0],
  "A는 락 X → Y 순서로, B는 Y → X 순서로 잡습니다. 둘 다 락 두 개가 모두 있어야 일할 수 있습니다.",
  "같은 코드인데 이번에는 A가 다 끝난 뒤에 B가 시작해서 문제가 없었습니다. 그래서 데드락은 시험할 때 안 보이다가 가끔 나타납니다.");

// 2. 조건 하나만 깨면. 모두 엇갈리는 순서(A, B 번갈아)로 실행한다
const BREAK = {
  share: { progs: CROSS, caps: { X: 2, Y: 2 }, intro: "상호 배제를 깹니다. 둘 다 읽기만 한다면 락 하나를 함께 쥐게 해도 됩니다(읽기 락).", good: "기다릴 일이 없어서 데드락도 없습니다. 다만 값을 고치는 일에는 쓸 수 없습니다." },
  all: { progs: [[["all", ["X", "Y"]], ["work"], ["free", "Y"], ["free", "X"]], [["all", ["Y", "X"]], ["work"], ["free", "X"], ["free", "Y"]]], caps: ONE, intro: "점유하며 대기를 깹니다. 필요한 락을 한꺼번에 잡고, 하나라도 없으면 아무것도 쥐지 않고 기다립니다.", good: "기다리는 쪽이 쥔 락이 없어서 남을 막지 않았습니다. 대신 당장 안 쓰는 락까지 오래 쥐게 됩니다." },
  back: { progs: [both("X", "Y", "take", "try"), both("Y", "X", "take", "try")], caps: ONE, intro: "비선점을 깹니다. 둘째 락을 바로 잡지 못하면 쥐고 있던 락을 내려놓고 처음부터 다시 합니다(tryLock).", good: "한쪽이 물러나서 다른 쪽이 끝날 수 있었습니다. 대신 했던 일을 다시 합니다." },
  order: { progs: [both("X", "Y"), both("X", "Y")], caps: ONE, intro: "순환 대기를 깹니다. 누구나 X를 먼저, Y를 나중에 잡기로 순서를 정합니다.", good: "X를 못 잡은 쪽은 Y도 쥐지 않아서 고리가 생기지 않았습니다. 실무에서 흔히 쓰는 방법입니다." },
};
const breakFrames = (key) => lockFrames(BREAK[key].progs, BREAK[key].caps, [0, 1], BREAK[key].intro, BREAK[key].good);

// 3. 고리 찾기. hold 쥔 자원 · want 기다리는 자원
const GRAPH = {
  ring: { free: { R1: 0, R2: 0, R3: 0 }, list: [{ hold: ["R1"], want: ["R2"] }, { hold: ["R2"], want: ["R3"] }, { hold: ["R3"], want: ["R1"] }], text: "A는 B가 쥔 R2를, B는 C가 쥔 R3을, C는 A가 쥔 R1을 기다립니다. 기다림을 따라가면 제자리로 돌아오는 고리입니다." },
  line: { free: { R1: 0, R2: 0, R3: 0 }, list: [{ hold: ["R1"], want: ["R2"] }, { hold: ["R2"], want: ["R3"] }, { hold: ["R3"], want: [] }], text: "A는 B를, B는 C를 기다리지만 C는 기다리는 것이 없습니다. 고리가 없습니다." },
  spare: { free: { R1: 0, R2: 0 }, list: [{ hold: ["R1"], want: ["R2"] }, { hold: ["R2"], want: ["R1"] }, { hold: ["R2"], want: [] }], text: "R2는 두 개이고 B와 C가 하나씩 쥐고 있습니다. A와 B는 서로 기다려서 고리가 있습니다." },
};
function graphView(list, free, gone, stuck = []) {
  return groups(list.map((x, i) => group(NAMES[i], cells(gone.includes(i) ? [cell("끝", "done")] : [
    cell(x.hold.join(", ") || "없음", "on", "쥔 것"), cell(x.want.join(", ") || "없음", stuck.includes(i) ? "bad" : x.want.length ? "" : "empty", "기다리는 것")]))))
    + group("남은 자원", cells(Object.entries(free).map(([r, n]) => cell(n, n ? "good" : "empty", r))));
}
function graphFrames(key) {
  const { list: th, free, text } = GRAPH[key], d = detect(th, free), gone = [];
  const fr = [{ html: graphView(th, free, gone), text: text + " 끝낼 수 있는 스레드를 하나씩 지워 봅니다." }];
  const erase = ({ i, work }, note = "") => {
    gone.push(i);
    fr.push({ label: "하나 지우기", html: graphView(th, work, [...gone]),
      text: `${NAMES[i]}는 ${th[i].want.length ? `기다리던 ${josa(th[i].want.join(", "), "이", "가")} 남아 있어` : "기다리는 것이 없어"} 끝낼 수 있습니다. 쥐고 있던 ${josa(th[i].hold.join(", "), "을", "를")} 돌려줍니다.${note}` });
  };
  d.order.forEach((o, k) => erase(o, k === d.order.length - 1 && !d.left.length ? ` 모두 지워졌으니 데드락이 아닙니다.${key === "spare" ? " 같은 자원이 여러 개면 고리가 있어도 데드락이 아닐 수 있습니다." : ""}` : ""));
  const at = fr.at(-1);
  if (!d.left.length) { at.html += score("<b>데드락 아님</b>"); return fr; }
  fr.push({ label: "하나 지우기", html: graphView(th, free, gone, d.left) + score(`<b>데드락</b> — ${d.left.map((i) => NAMES[i]).join(", ")}`), text: "끝낼 수 있는 스레드가 하나도 없습니다. 남은 셋이 데드락입니다. 이제 하나를 골라 강제로 끝내는 것이 회복입니다." });
  // 회복: 남은 것 중 첫째를 끝내고 그 자원을 돌려받는다
  const victim = d.left[0], after = { ...free };
  th[victim].hold.forEach((r) => after[r]++);
  gone.push(victim);
  fr.push({ label: `${NAMES[victim]}를 강제로 끝내기`, html: graphView(th, after, [...gone]), text: `${NAMES[victim]}를 끝내고 ${josa(th[victim].hold.join(", "), "을", "를")} 돌려받았습니다. ${NAMES[victim]}가 하던 일은 처음부터 다시 해야 합니다.` });
  const rest = d.left.slice(1), d2 = detect(rest.map((i) => th[i]), after);
  d2.order.forEach((o, k) => erase({ i: rest[o.i], work: o.work }, k === d2.order.length - 1 ? " 하나를 희생해서 나머지가 모두 끝났습니다." : ""));
  fr.at(-1).html += score("<b>회복</b> — 하나를 끝내고 나머지를 살림");
  return fr;
}

// 4. 은행원 알고리즘. 자원 한 종류
const BANK = { total: 10, max: [8, 4, 9], held: [4, 1, 2] };
function safe(max, held, total) {
  const left = max.map((_, i) => i), order = [];
  let free = total - sum(held);
  for (;;) {
    const i = left.find((x) => max[x] - held[x] <= free);
    if (i === undefined) return { ok: !left.length, order, left, free };
    const before = free;
    free += held[i];
    left.splice(left.indexOf(i), 1);
    order.push({ i, before, free });
  }
}
function bankView(held, free, gone, bad = []) {
  return groups(BANK.max.map((m, i) => group(NAMES[i], cells(gone.includes(i) ? [cell("끝", "done")] : [cell(held[i], "on", "쥔 수"), cell(m - held[i], bad.includes(i) ? "bad" : "", "더 필요할 수"), cell(m, "", "최대")]))))
    + group(`남은 자원 · 모두 ${BANK.total}개`, cells([cell(free, free ? "good" : "empty")]));
}
function bankFrames(who) {
  const held = [...BANK.held], start = BANK.total - sum(held);
  const fr = [{ html: bankView(held, start, []), text: `스레드마다 최대 몇 개까지 쓸지 미리 알려 두었습니다. 지금 ${start}개가 남았습니다. ${who === null ? "모두를 끝까지 마칠 순서가 있는지 찾아봅니다." : `${NAMES[who]}가 하나 더 달라고 합니다. 줘도 되는지 먼저 따져 봅니다.`}` }];
  if (who !== null) {
    held[who]++;
    fr.push({ label: "줬다고 쳐 보기", html: bankView(held, start - 1, []), text: `${NAMES[who]}에게 하나를 줬다고 치면 남은 자원은 ${start - 1}개입니다. 이 상태에서 모두 마칠 순서가 있는지 찾습니다.` });
  }
  const r = safe(BANK.max, held, BANK.total), gone = [];
  r.order.forEach(({ i, before, free }) => {
    gone.push(i);
    fr.push({ label: "마칠 수 있는 스레드 찾기", html: bankView(held, free, [...gone]), text: `${NAMES[i]}는 최대 ${BANK.max[i] - held[i]}개가 더 필요한데 ${before}개가 남아 있어 마칠 수 있습니다. 쥐고 있던 ${held[i]}개를 돌려받아 ${free}개가 됩니다.` });
  });
  const line = r.order.map((o) => NAMES[o.i]).join(" → ");
  if (r.ok) {
    fr.at(-1).text += ` ${line} 순서로 모두 마칠 수 있으니 안전 상태입니다.${who === null ? "" : " 그래서 줍니다."}`;
    fr.at(-1).html += score(`<b>안전 상태</b> · ${line}${who === null ? "" : " · 요청을 들어줌"}`);
  } else fr.push({ label: "마칠 수 있는 스레드 찾기", html: bankView(held, r.free, [...gone], r.left) + score("<b>불안전 상태</b> · 요청을 미룸"),
    text: `남은 ${r.free}개로는 최대로 달라고 할 때 마칠 수 있는 스레드가 없습니다. 꼭 데드락이 되는 것은 아니지만 될 수 있으므로, ${NAMES[who]}를 기다리게 합니다.` });
  return fr;
}

// 5. 식사하는 철학자 다섯. 젓가락 i 는 철학자 i 의 왼쪽, i+1 은 오른쪽
const SEATS = 5, FORKS = Object.fromEntries([...Array(SEATS)].map((_, i) => [i + 1, 1]));
const meal = (a, b) => [["take", a], ["take", b], ["leave"]];
const TABLE = {
  left: { progs: [...Array(SEATS)].map((_, i) => meal(i + 1, ((i + 1) % SEATS) + 1)), caps: FORKS, intro: "철학자 다섯이 둥글게 앉아 있고, 사이마다 젓가락이 한 짝씩 있습니다. 두 짝이 있어야 먹습니다. 모두 왼쪽부터 집습니다." },
  flip: { progs: [...Array(SEATS)].map((_, i) => (i === SEATS - 1 ? meal(1, SEATS) : meal(i + 1, i + 2))), caps: FORKS, intro: "E만 오른쪽부터 집습니다. 번호로 보면 누구나 작은 번호의 젓가락부터 집는 셈입니다." },
  four: { progs: [...Array(SEATS)].map((_, i) => [["take", "자리"], ...meal(i + 1, ((i + 1) % SEATS) + 1)]), caps: { ...FORKS, 자리: SEATS - 1 }, intro: "젓가락을 집기 전에 자리에 앉아야 하는데, 자리는 네 개뿐입니다. 값이 4인 세마포어와 같습니다." },
};
// 한 장면에 움직일 수 있는 철학자가 모두 한 걸음씩
function rounds(progs, caps) {
  const st = init(progs, caps), out = [];
  for (;;) {
    const go = progs.map((_, t) => t).filter((t) => ready(st, t));
    if (!go.length) return { out, st, stuck: st.th.some((x) => !x.done) };
    const had = st.th.map((x) => x.hold.length), ate = go.filter((t) => step(st, progs, t).kind === "leave");
    out.push({ ate, got: st.th.map((_, i) => i).filter((i) => st.th[i].hold.length > had[i]), st: JSON.parse(JSON.stringify(st)) });
  }
}
const forks = (x) => x.hold.filter((r) => r !== "자리");
function tableView(st) {
  return groups(st.th.map((x, i) => group(NAMES[i], cells([
    cell(forks(x).join(", ") || "없음", forks(x).length ? "on" : "empty", "쥔 젓가락"),
    x.done ? cell("먹음", "done") : forks(x).length === 2 ? cell("먹는 중", "good") : x.want ? cell(x.want[0], "bad", "기다림") : cell("·", "empty")]))))
    + ("자리" in st.free ? group("빈자리", cells([cell(st.free.자리, st.free.자리 ? "good" : "empty")])) : "");
}
function tableFrames(key) {
  const { progs, caps, intro } = TABLE[key], r = rounds(progs, caps), fr = [{ html: tableView(init(progs, caps)), text: intro }];
  const names = (x) => x.map((i) => NAMES[i]).join(", ");
  r.out.forEach((s, k) => {
    const end = k === r.out.length - 1, waiting = s.st.th.map((x, i) => (x.want ? i : -1)).filter((i) => i >= 0), done = s.st.th.filter((x) => x.done).length;
    const by = (n) => s.got.filter((i) => forks(s.st.th[i]).length === n);
    const now = [s.ate.length && `${names(s.ate)}가 다 먹고 젓가락을 내려놓았습니다.`, by(2).length && `${names(by(2))}가 두 짝을 쥐고 먹습니다.`, by(1).length && `${names(by(1))}가 첫 짝을 집었습니다.`, by(0).length && `${names(by(0))}가 자리에 앉았습니다.`].filter(Boolean).join(" ");
    const text = end ? (r.stuck ? "다섯 명 모두 한 짝씩 쥐고 오른쪽 사람이 놓기를 기다립니다. 아무도 놓지 않으니 데드락입니다." : `모두 먹었습니다. ${key === "flip" ? "순서가 하나 뒤집혀 고리가 끊겼기 때문입니다." : "넷만 앉으면 적어도 한 명은 두 짝을 쥘 수 있기 때문입니다."}`)
      : `${now}${waiting.length ? ` ${names(waiting)}는 기다립니다.` : " 기다리는 사람은 없습니다."}`;
    fr.push({ label: "모두 한 걸음", html: tableView(s.st) + (end ? score(r.stuck ? "<b>데드락</b> · 먹은 사람 0명" : `<b>데드락 없음</b> · 먹은 사람 ${done}명`) : ""), text });
  });
  return fr;
}

const DEADLOCK = [
{ name: "서로 기다리면",
  head: "서로 상대가 쥔 것을 기다리면 아무도 못 움직인다",
  sub: "좁은 다리 한가운데서 마주친 두 차가 서로 비켜 주기만 기다리는 상황입니다. 스레드 둘이 락 두 개를 반대 순서로 잡을 때 이런 일이 생깁니다.",
  show: () => choose([["엇갈리면", "cross"], ["차례로 되면", "seq"]], (k) => play(meetFrames(k))),
  items: [
    ["데드락", `<p>둘 이상의 스레드가 서로 상대가 쥔 자원을 기다리느라 아무도 나아가지 못하는 상태입니다. <b>교착 상태</b>라고도 합니다. 시간이 지나도 저절로 풀리지 않습니다.</p>`],
    ["기아 상태와 다르다", `<p>기아 상태는 다른 스레드는 계속 일하는데 나만 차례가 오지 않는 것입니다. 데드락은 얽힌 스레드가 모두 멈춥니다.</p>`],
    ["라이브락과도 다르다", `<p>라이브락은 멈추지는 않는데 서로 양보만 되풀이해서 일이 나아가지 않는 상태입니다. 복도에서 마주친 두 사람이 같은 쪽으로 계속 비켜서는 것과 같습니다.</p>`],
    ["찾기 어려운 이유", `<p>실행 순서가 딱 맞게 엇갈려야 생겨서, 시험할 때는 멀쩡하다가 사용자가 몰릴 때 나타납니다. 그래서 생긴 뒤에 고치기보다 처음부터 생기지 않게 짜는 편이 낫습니다.</p>`],
  ],
  sum: "락 두 개를 서로 반대 순서로 잡으면, 하나씩 쥔 채 상대 것을 기다리며 함께 멈출 수 있다" },

{ name: "하나만 깨면",
  head: "네 조건 중 하나만 깨도 데드락은 생기지 않는다",
  sub: "데드락은 네 조건이 모두 맞아야 생깁니다. 앞 탭과 똑같이 엇갈리게 실행하면서 조건을 하나씩 깨 봅니다.",
  show: () => choose([["상호 배제 깨기", "share"], ["점유하며 대기 깨기", "all"], ["비선점 깨기", "back"], ["순환 대기 깨기", "order"]], (k) => play(breakFrames(k))),
  items: [
    ["네 조건", `<p><b>상호 배제</b> — 자원을 한 번에 하나만 쓴다. <b>점유하며 대기</b> — 하나를 쥔 채 다른 것을 기다린다. <b>비선점</b> — 남이 쥔 것을 빼앗지 못한다. <b>순환 대기</b> — 기다림이 돌고 돌아 고리가 된다.</p>`],
    ["예방", `<p>조건 하나를 아예 성립하지 않게 짜 두는 것을 예방이라고 합니다. 확실하지만 자원을 오래 쥐거나 일을 다시 하는 비용이 듭니다.</p>`],
    ["순서 정하기가 흔한 까닭", `<p>락을 잡는 순서만 맞추면 되어 비용이 적습니다. 계좌 이체라면 보내는 쪽 · 받는 쪽 순서가 아니라 <b>계좌 번호가 작은 쪽부터</b> 잠급니다.</p>`],
    ["자바에서는", `<p><code>synchronized</code>는 잡을 때까지 기다리기만 해서 물러날 수 없습니다. <code>ReentrantLock</code>의 <code>tryLock</code>은 시간을 정해 두고, 못 잡으면 쥔 락을 놓고 다시 시도하게 짤 수 있습니다.</p>`],
  ],
  sum: "상호 배제 · 점유하며 대기 · 비선점 · 순환 대기가 모두 맞아야 생기고, 실무에서는 락 순서를 정해 순환을 막는다" },

{ name: "고리 찾기",
  head: "끝낼 수 있는 스레드를 지우고 남은 것이 데드락",
  sub: "막지 않고 두었다가, 생겼는지 살펴보고 푸는 방법도 있습니다. 누가 무엇을 쥐고 무엇을 기다리는지 적은 뒤 끝낼 수 있는 스레드부터 지웁니다.",
  show: () => choose([["고리가 있으면", "ring"], ["고리가 없으면", "line"], ["자원이 두 개면", "spare"]], (k) => play(graphFrames(k))),
  items: [
    ["자원 할당 그래프", `<p>스레드와 자원을 점으로, 쥔 것과 기다리는 것을 화살표로 그린 그림입니다. 자원이 종류마다 하나뿐이면 고리가 곧 데드락입니다. 여러 개면 고리가 있어도 데드락이 아닐 수 있습니다.</p>`],
    ["회복", `<p>얽힌 스레드를 하나씩, 또는 모두 끝내거나 자원을 빼앗습니다. 누구를 희생할지는 한 일이 적은 쪽, 우선순위가 낮은 쪽처럼 기준을 정합니다. 늘 같은 쪽만 고르면 그쪽이 기아 상태가 됩니다.</p>`],
    ["데이터베이스가 하는 일", `<p>MySQL(InnoDB)과 PostgreSQL은 트랜잭션끼리 생긴 데드락을 스스로 찾아 하나를 되돌립니다. 되돌려진 쪽은 오류를 받으므로, 애플리케이션이 그 트랜잭션을 다시 시도하게 짜 둡니다.</p>`],
    ["자바에서 찾기", `<p>멈춘 서버에 <code>jstack</code>으로 스레드 덤프를 뜨면, 서로 기다리는 스레드와 락을 찾아 알려 줍니다. JVM이 대신 풀어 주지는 않습니다.</p>`],
  ],
  sum: "끝낼 수 있는 스레드를 지우고도 남으면 데드락이고, 하나를 희생해 자원을 돌려받아 푼다" },

{ name: "은행원 알고리즘",
  head: "모두 마칠 순서가 남을 때만 빌려준다",
  sub: "은행이 모든 손님의 한도를 감당할 수 있을 때만 돈을 빌려주는 것과 같습니다. 자원을 주기 전에, 주고 나서도 모두 마칠 수 있는지 따져 봅니다.",
  show: () => choose([["지금 상태", null], ["B가 하나 더", 1], ["C가 하나 더", 2]], (k) => play(bankFrames(k))),
  items: [
    ["회피", `<p>조건을 미리 없애는 예방과 달리, 요청이 올 때마다 따져서 위험한 쪽으로 가지 않는 것을 회피라고 합니다. 자원은 더 알뜰하게 쓰지만 요청마다 계산이 듭니다.</p>`],
    ["안전 상태와 불안전 상태", `<p>모두 마칠 순서가 하나라도 있으면 안전 상태이고, 이때는 데드락이 생기지 않게 이끌 수 있습니다. 불안전 상태는 데드락이 <b>될 수 있는</b> 상태이지 이미 데드락인 것은 아닙니다.</p>`],
    ["실제로 잘 안 쓰는 이유", `<p>스레드마다 자원을 최대 몇 개 쓸지 미리 알아야 하고, 스레드와 자원의 수가 정해져 있어야 합니다. 리눅스나 윈도우 같은 범용 운영체제는 이런 값을 알 수 없습니다.</p>`],
    ["그냥 두기", `<p>범용 운영체제는 프로그램끼리 만든 데드락을 대개 막거나 풀어 주지 않습니다. 드물게 생기는 일에 늘 비용을 치르는 것보다, 프로그램이 알아서 하도록 두는 편이 싸다고 보는 것입니다.</p>`],
  ],
  sum: "은행원 알고리즘은 주고 나서도 모두 마칠 순서가 있을 때만 자원을 주지만, 최대 사용량을 미리 알아야 한다" },

{ name: "식사하는 철학자",
  head: "젓가락 다섯 짝으로 다섯 명이 먹으려면",
  sub: "데드락을 설명할 때 늘 나오는 문제입니다. 양옆의 젓가락 두 짝이 있어야 먹을 수 있는데, 젓가락은 사람 수만큼뿐입니다. 모두가 한꺼번에 움직입니다.",
  show: () => choose([["모두 왼쪽부터", "left"], ["한 명만 반대로", "flip"], ["네 명만 앉기", "four"]], (k) => play(tableFrames(k))),
  items: [
    ["무엇을 빗댄 걸까", `<p>철학자는 스레드, 젓가락은 락입니다. 모두가 똑같은 규칙(왼쪽부터)을 따라도 고리가 생길 수 있다는 것을 보여 줍니다.</p>`],
    ["푸는 방법 셋", `<p>한 명만 집는 순서를 바꾸거나, 네 명까지만 앉히거나, 두 짝을 모두 집을 수 있을 때만 집게 합니다. 차례로 순환 대기를 깨고, 고리가 다 이어지지 못하게 하고, 점유하며 대기를 깨는 방법입니다.</p>`],
    ["데드락이 없어도 남는 문제", `<p>데드락을 막아도 양옆이 번갈아 먹으면 한 사람이 오래 굶을 수 있습니다. 기아 상태까지 막으려면 먼저 기다린 쪽부터 주는 식의 공평한 순서가 더 필요합니다.</p>`],
  ],
  sum: "모두 왼쪽부터 집으면 고리가 생기고, 한 명만 순서를 바꾸거나 한 자리를 비우면 풀린다" },
];
