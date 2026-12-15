// 스케줄러 흉내. 시간 단위는 ms. 작업: { id, at 도착, len 실행 시간, pri 우선순위(숫자가 작을수록 먼저) }
// how: fcfs 온 순서 · sjf 짧은 것 먼저 · srtf 남은 시간이 더 짧으면 끼어들기 · rr 돌아가며 q 씩 · pri 우선순위(age ms 기다릴 때마다 1 올림)
function simulate(jobs, how, { q = Infinity, age = 0 } = {}) {
  const left = {}, first = {}, end = {}, since = {}, cur = {}, queue = [], segs = [], events = [];
  jobs.forEach((j) => { left[j.id] = j.len; cur[j.id] = j.pri; });
  let run = null, used = 0, t = 0;
  // 실행 중에는 받을 때의 우선순위를 지키고, 기다리는 동안에만 가장 높은 1까지 오른다
  const pri = (j) => (j === run || !age ? cur[j.id] : Math.max(1, cur[j.id] - Math.floor((t - since[j.id]) / age)));
  const key = { sjf: (j) => j.len, srtf: (j) => left[j.id], pri }[how];
  const best = () => (key ? queue.reduce((a, b) => (key(b) < key(a) ? b : a)) : queue[0]);
  const wait = (j) => { queue.push(j); since[j.id] = t; };
  for (;;) {
    const came = jobs.filter((j) => j.at === t);
    came.forEach(wait);
    const prev = run;
    let why = null, info = null;
    if (run && !left[run.id]) { end[run.id] = t; why = "done"; run = null; }
    else if (run && used === q) { if (queue.length) { wait(run); why = "quantum"; run = null; } else used = 0; }
    else if (run && queue.length && (how === "srtf" || how === "pri") && key(best()) < key(run)) {
      info = { by: best().id, a: key(best()), r: key(run) };
      wait(run); why = "preempt"; run = null;
    }
    if (!run && queue.length) {
      const next = best();
      cur[next.id] = pri(next);
      run = next;
      queue.splice(queue.indexOf(run), 1);
      used = 0;
      if (!(run.id in first)) first[run.id] = t;
    }
    const over = jobs.every((j) => !left[j.id]);
    if (why || came.length || run !== prev) events.push({ t, why, info, came: came.map((j) => j.id), prev: prev && prev.id, run: run && run.id,
      runLeft: run && left[run.id], runPri: run && cur[run.id],
      queue: queue.map((j) => ({ id: j.id, left: left[j.id], pri: pri(j) })), segs: segs.map((s) => ({ ...s })) });
    if (over) break;
    const id = run ? run.id : "쉼", last = segs.at(-1);
    if (last && last.id === id && last.e === t) last.e++; else segs.push({ id, s: t, e: t + 1 });
    if (run) { left[run.id]--; used++; }
    t++;
  }
  const stats = jobs.map((j) => ({ id: j.id, at: j.at, len: j.len, end: end[j.id], wait: end[j.id] - j.at - j.len, resp: first[j.id] - j.at }));
  return { events, stats, segs, switches: segs.filter((s) => s.id !== "쉼").length - 1 };
}

const avg = (list, f) => +(list.reduce((s, x) => s + f(x), 0) / list.length).toFixed(2);
const gantt = (segs, t) => group(`CPU를 쓴 기록 — 지금 ${t}ms`, segs.length ? cells(segs.map((s) => cell(s.id, s.id === "쉼" ? "empty" : "done", `${s.s}–${s.e}`))) : `<span class="label">아직 아무도 실행하지 않았습니다</span>`);
const table = (rows, cols) => `<div class="scroll"><table class="mx"><tr>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${cols.map(([, f]) => `<td>${f(r)}</td>`).join("")}</tr>`).join("")}</table></div>`;
const PICK = { fcfs: "먼저 줄 선", sjf: "실행 시간이 가장 짧은", srtf: "남은 시간이 가장 짧은", rr: "줄 맨 앞의", pri: "우선순위가 가장 높은" };

function schedFrames(jobs, how, opt = {}) {
  const r = simulate(jobs, how, opt), byPri = how === "pri", base = Object.fromEntries(jobs.map((j) => [j.id, j.pri]));
  const note = (left, p) => (byPri ? `우선순위 ${p}` : `남은 ${left}ms`);
  const view = (e) => groups([
    group("기다리는 줄", cells(e.queue.length ? e.queue.map((x) => cell(x.id, "", note(x.left, x.pri))) : [cell("빔", "empty")])),
    group("CPU", cells([e.run ? cell(e.run, "good", note(e.runLeft, e.runPri)) : cell("빔", "empty")])),
  ]) + gantt(e.segs, e.t);
  const cols = [["작업", (s) => s.id], ["도착", (s) => s.at], ["실행 시간", (s) => s.len], ...(byPri ? [["우선순위", (s) => base[s.id]]] : []), ["끝난 때", (s) => s.end], ["대기", (s) => s.wait], ["응답", (s) => s.resp]];
  const frames = [{ html: table(jobs, cols.slice(0, byPri ? 4 : 3)), text: `작업 ${jobs.length}개입니다. 버튼을 누르면 무언가 바뀌는 때로 건너뜁니다.` }];
  r.events.forEach((e, i) => {
    const say = [], end = i === r.events.length - 1;
    if (e.why === "done") say.push(`${e.t}ms, ${josa(e.prev, "이", "가")} 끝났습니다.`);
    if (e.why === "quantum") say.push(`${josa(e.prev, "이", "가")} ${opt.q}ms를 다 써서 줄 맨 뒤로 갑니다.`);
    if (e.came.length) say.push(`${josa(e.came.join(", "), "이", "가")} 도착했습니다.`);
    if (e.why === "preempt") say.push(byPri ? `${e.info.by}의 우선순위 ${josa(e.info.a, "이", "가")} ${e.prev}의 ${e.info.r}보다 높아 CPU를 넘겨받습니다.` : `${e.info.by}의 남은 시간 ${e.info.a}ms가 ${e.prev}의 ${e.info.r}ms보다 짧아 CPU를 넘겨받습니다.`);
    else if (e.run && e.run !== e.prev) {
      say.push(`${PICK[how]} ${josa(e.run, "이", "가")} 실행합니다.`);
      if (byPri && e.runPri < base[e.run]) say.push(`기다리는 동안 우선순위가 ${base[e.run]}에서 ${e.runPri}까지 올랐습니다.`);
      const tie = byPri ? e.queue.filter((x) => x.pri === e.runPri).map((x) => x.id) : [];
      if (tie.length) say.push(`${josa(tie.join(", "), "과", "와")} 같지만 먼저 줄 섰습니다.`);
    } else if (e.run && e.came.length) {
      const c = e.came.map((id) => jobs.find((j) => j.id === id)).reduce((a, b) => (b.len < a.len ? b : a));
      if (how === "sjf" && c.len < e.runLeft) say.push(`${josa(c.id, "은", "는")} 더 짧지만, 선점하지 않으니 ${josa(e.run, "이", "가")} 끝날 때까지 기다립니다.`);
      else if (how === "srtf") say.push(`남은 시간이 ${e.run}의 ${e.runLeft}ms보다 짧지 않아 ${josa(e.run, "이", "가")} 계속합니다.`);
      else if (byPri) say.push(`우선순위가 ${e.run}보다 높지 않아 ${josa(e.run, "이", "가")} 계속합니다.`);
      else say.push(`${josa(e.run, "이", "가")} 계속 실행합니다.`);
    }
    if (end) say.push(byPri ? `모두 끝났습니다. A는 ${r.stats[0].resp}ms를 기다린 뒤에야 처음 실행되었습니다.` : `모두 끝났습니다. 평균 대기 시간은 ${avg(r.stats, (s) => s.wait)}ms입니다.`);
    const label = e.t === 0 ? "시작" : e.why === "done" ? `${josa(e.prev, "이", "가")} 끝날 때까지` : e.why === "quantum" ? `${josa(e.prev, "이", "가")} ${opt.q}ms 쓰기` : e.came.length ? `${e.came.join(", ")} 도착` : `${e.t}ms까지`;
    frames.push({ label, text: say.join(" "), html: end
      ? gantt(e.segs, e.t) + table(r.stats, cols) + score(`평균 대기 <b>${avg(r.stats, (s) => s.wait)}ms</b> · 평균 응답 <b>${avg(r.stats, (s) => s.resp)}ms</b> · 바꾼 횟수 <b>${r.switches}</b>`)
      : view(e) });
  });
  return frames;
}

// 탭마다 쓰는 작업
const CONVOY = [{ id: "A", at: 0, len: 8 }, { id: "B", at: 0, len: 2 }, { id: "C", at: 0, len: 2 }];
const CUT = [{ id: "A", at: 0, len: 7 }, { id: "B", at: 2, len: 4 }, { id: "C", at: 4, len: 1 }, { id: "D", at: 5, len: 4 }];
const TURN = [{ id: "A", at: 0, len: 6 }, { id: "B", at: 0, len: 3 }, { id: "C", at: 0, len: 1 }];
const STARVE = [{ id: "A", at: 0, len: 3, pri: 5 }, ...[0, 3, 6, 9, 12].map((at, i) => ({ id: `B${i + 1}`, at, len: 3, pri: 1 }))];

// 다단계 피드백 큐. 줄 0 이 가장 위. A 는 계산만 12ms, B 는 1ms 일하고 2ms 입출력 기다리기를 세 번
const LEVELS = [2, 4, Infinity];
// 숫자 뒤 "로" · "으로". 1 · 7 · 8 은 ㄹ 받침이라 "로"
const ro = (n) => n + ("036".includes(String(n).at(-1)) ? "으로" : "로");
function mlfq() {
  const job = { A: { left: 12, burst: Infinity }, B: { left: 3, burst: 1, io: 2 } }, lv = { A: 0, B: 0 }, line = [["A", "B"], [], []], io = {}, segs = [], events = [];
  let run = null, used = 0, t = 0;
  const top = () => line.findIndex((l) => l.length);
  for (;;) {
    const back = Object.keys(io).filter((id) => io[id] === t);
    back.forEach((id) => { delete io[id]; line[lv[id]].push(id); });
    const prev = run;
    let why = null, from = null;
    if (run && !job[run].left) { why = "done"; run = null; }
    else if (run && used === job[run].burst) { io[run] = t + job[run].io; why = "io"; run = null; }
    else if (run && used === LEVELS[lv[run]]) { from = lv[run]; lv[run] = Math.min(lv[run] + 1, LEVELS.length - 1); line[lv[run]].push(run); why = "down"; run = null; }
    else if (run && top() !== -1 && top() < lv[run]) { line[lv[run]].push(run); why = "preempt"; run = null; }
    if (!run && top() !== -1) { run = line[top()].shift(); used = 0; }
    const over = !job.A.left && !job.B.left;
    if (why || back.length || run !== prev || t === 0) events.push({ t, why, from, back, prev, run, lv: { ...lv }, line: line.map((l) => [...l]), io: { ...io }, segs: segs.map((s) => ({ ...s })) });
    if (over) break;
    const id = run || "쉼", last = segs.at(-1);
    if (last && last.id === id && last.e === t) last.e++; else segs.push({ id, s: t, e: t + 1 });
    if (run) { job[run].left--; used++; }
    t++;
  }
  return events;
}
function mlfqFrames() {
  const name = (k) => `줄 ${k} — ${LEVELS[k] === Infinity ? "끝까지" : `한 번에 ${LEVELS[k]}ms`}`;
  return [{ html: groups(LEVELS.map((_, k) => group(name(k), cells(k ? [cell("빔", "empty")] : [cell("A"), cell("B")])))), text: "줄이 셋이고 새 작업은 맨 위 줄 0에서 시작합니다. A는 계산만 12ms 합니다. B는 1ms 일하고 2ms 입출력을 기다리기를 세 번 합니다." },
    ...mlfq().map((e, i, all) => {
      const say = [];
      if (e.back.length) say.push(`${e.back.join(", ")}의 입출력이 끝나 줄 ${ro(e.lv[e.back[0]])} 돌아왔습니다.`);
      if (e.why === "done") say.push(`${josa(e.prev, "이", "가")} 끝났습니다.`);
      if (e.why === "io") say.push(`${josa(e.prev, "이", "가")} 시간을 다 쓰기 전에 입출력을 기다리러 갑니다. 줄 ${e.lv[e.prev]}에 그대로 남습니다.`);
      if (e.why === "down") say.push(`${josa(e.prev, "이", "가")} 줄 ${e.from}에서 받은 ${LEVELS[e.from]}ms를 다 썼습니다. 오래 계산하는 작업으로 보고 줄 ${ro(e.lv[e.prev])} 내립니다.`);
      if (e.why === "preempt") say.push(`위 줄에 작업이 생겨 ${josa(e.prev, "을", "를")} 멈추고 줄 ${e.lv[e.prev]} 맨 뒤로 보냅니다.`);
      if (e.run && e.run === e.prev && e.why) say.push(`다른 작업이 없어 ${josa(e.run, "이", "가")} 줄 ${e.lv[e.run]}에서 이어서 실행합니다.`);
      if (e.run && e.run !== e.prev) say.push(`비어 있지 않은 가장 위 줄 ${e.lv[e.run]}의 ${josa(e.run, "이", "가")} 실행합니다.`);
      if (i === all.length - 1) say.push("B는 돌아올 때마다 곧바로 CPU를 받았습니다. A는 아래 줄로 내려가 남는 시간에 일했습니다.");
      const label = e.t === 0 ? "시작" : e.back.length ? `${e.t}ms, 입출력 끝` : e.why === "done" ? `${josa(e.prev, "이", "가")} 끝날 때까지`
        : e.why === "down" ? `${josa(e.prev, "이", "가")} ${LEVELS[e.from]}ms 쓰기` : `${josa(e.prev, "이", "가")} 입출력 요청`;
      const io = Object.keys(e.io);
      return { label, text: say.join(" "), html: groups([
        ...LEVELS.map((_, k) => group(name(k), cells(e.line[k].length ? e.line[k].map((id) => cell(id)) : [cell("빔", "empty")]))),
        group("입출력 기다림", cells(io.length ? io.map((id) => cell(id, "bad", `${e.io[id]}ms에 끝남`)) : [cell("빔", "empty")])),
        group("CPU", cells([e.run ? cell(e.run, "good", `줄 ${e.lv[e.run]}`) : cell("빔", "empty")])),
      ]) + gantt(e.segs, e.t) };
    })];
}

const CPU_SCHEDULING = [
{ name: "줄 서는 순서",
  head: "순서만 바꿔도 평균 기다림이 세 배 차이 난다",
  sub: "마트 계산대에서 카트를 가득 채운 사람 뒤에 우유 하나 든 사람들이 줄을 섰다고 생각해 보세요. A는 8ms, B와 C는 2ms 걸립니다.",
  show: () => choose([["온 순서대로 (FCFS)", "fcfs"], ["짧은 것 먼저 (SJF)", "sjf"]], (k) => play(schedFrames(CONVOY, k))),
  items: [
    ["CPU 스케줄링이란", `<p>준비 상태로 줄 선 프로세스 가운데 <b>다음에 CPU를 줄 하나를 고르는 일</b>입니다. 고르는 때는 실행 중인 것이 끝나거나 입출력을 기다리러 갈 때입니다. 선점하는 방식이라면 새 작업이 오거나 시간이 다 됐을 때도 고릅니다.</p>`],
    ["무엇을 보고 잘했다고 할까", `<table><tr><th>기준</th><th>뜻</th></tr><tr><td><b>대기 시간</b></td><td>줄에서 기다린 시간의 합. 끝난 때 − 도착 − 실행 시간</td></tr><tr><td><b>반환 시간</b></td><td>도착부터 끝날 때까지. 끝난 때 − 도착</td></tr><tr><td><b>응답 시간</b></td><td>도착부터 처음 실행될 때까지</td></tr><tr><td><b>처리량</b></td><td>정해진 시간 안에 끝낸 작업 수</td></tr></table><p>모두를 한꺼번에 좋게 만드는 방법은 없습니다. 무엇을 중요하게 보느냐에 따라 고르는 방식이 달라집니다.</p>`],
    ["호위 효과", `<p>긴 작업 하나 뒤에 짧은 작업들이 줄줄이 묶여 기다리는 것을 <b>호위 효과</b>(convoy effect)라고 합니다. 온 순서대로 하는 FCFS의 가장 큰 약점입니다.</p>`],
    ["SJF의 함정", `<p>모든 작업이 와 있을 때 짧은 것부터 하면 평균 대기 시간이 가장 짧아집니다. 문제는 <b>실행 시간을 미리 알 수 없다</b>는 것입니다. 그래서 지난번에 쓴 시간으로 이번 시간을 짐작합니다. 짧은 작업이 계속 오면 긴 작업은 한없이 밀리기도 합니다.</p>`],
  ],
  sum: "짧은 작업을 먼저 하면 평균 대기 시간이 줄어든다. 다만 실행 시간을 미리 알기 어렵다" },

{ name: "끼어들기",
  head: "더 짧은 일이 오면 하던 일을 멈출까",
  sub: "선점(preemption)은 운영체제가 실행 중인 프로세스에게서 CPU를 빼앗을 수 있다는 뜻입니다. 도착 시각이 다른 네 작업을 두 방식으로 돌려 보세요.",
  show: () => choose([["끝까지 두기 (SJF)", "sjf"], ["짧으면 끼어들기 (SRTF)", "srtf"]], (k) => play(schedFrames(CUT, k))),
  items: [
    ["선점과 비선점", `<table><tr><th></th><th>언제 바뀌나</th><th>예</th></tr><tr><td><b>비선점</b></td><td>실행 중인 것이 끝나거나 스스로 기다리러 갈 때만</td><td>FCFS, SJF, HRN</td></tr><tr><td><b>선점</b></td><td>운영체제가 중간에 빼앗을 수도 있다</td><td>SRTF, 라운드 로빈</td></tr></table>`],
    ["SJF에도 선점하는 쪽이 있다", `<p>SJF는 비선점으로 소개될 때가 많지만, 같은 생각을 선점으로 바꾼 것이 <b>SRTF</b>(Shortest Remaining Time First)입니다. 새로 온 작업의 실행 시간이 지금 작업의 <b>남은</b> 시간보다 짧으면 바꿉니다.</p>`],
    ["HRN — 오래 기다리면 앞으로", `<p>SJF는 긴 작업이 계속 밀릴 수 있습니다. <b>HRN</b>(Highest Response-ratio Next)은 (기다린 시간 + 실행 시간) ÷ 실행 시간이 큰 것부터 합니다. 오래 기다릴수록 이 값이 커져서 긴 작업도 언젠가는 차례가 옵니다. 비선점 방식입니다.</p>`],
    ["끼어들기의 값", `<p>바꿀 때마다 문맥 교환이 일어납니다. 그림은 그 비용을 0으로 두었지만, 실제로는 저장하고 꺼내는 시간과 식은 캐시 때문에 손해가 납니다.</p>`],
  ],
  sum: "선점하면 짧은 작업이 빨리 끝나지만, 바꿀 때마다 문맥 교환 비용이 든다" },

{ name: "돌아가며",
  head: "조금씩 나눠 주면 모두가 빨리 대답을 듣는다",
  sub: "라운드 로빈은 줄 맨 앞의 프로세스에게 정해진 시간(time quantum)만 주고, 다 쓰면 맨 뒤로 보냅니다. 한 번에 주는 시간을 바꿔 보세요.",
  show: () => choose([["1ms씩", 1], ["2ms씩", 2], ["10ms씩", 10]], (q) => play(schedFrames(TURN, "rr", { q }))),
  items: [
    ["시간을 얼마나 줄까", `<p>너무 크면 한 번에 끝까지 하게 되어 <b>FCFS와 같아집니다</b>. 10ms씩을 골라 확인해 보세요. 너무 작으면 문맥 교환이 잦아져, 일하는 시간보다 바꾸는 시간이 커집니다.</p>`],
    ["응답은 빨라지고 반환은 늦어질 수 있다", `<p>1ms씩 주면 모두가 금방 처음 실행됩니다. 대신 긴 A는 계속 줄 뒤로 밀려 늦게 끝납니다. 사람이 쓰는 프로그램은 처음 반응이 빠른 것이 중요해서 이 방식을 많이 씁니다.</p>`],
    ["줄 맨 뒤에 서는 차례", `<p>시간을 다 쓴 작업과 그 순간 새로 온 작업이 겹치면, 그림은 새로 온 작업을 먼저 줄에 세웁니다. 운영체제마다 정하기 나름입니다.</p>`],
  ],
  sum: "한 번에 주는 시간이 작을수록 대답은 빨라지지만 바꾸는 비용이 커진다" },

{ name: "계속 밀리면",
  head: "우선순위가 낮으면 영영 차례가 오지 않을 수 있다",
  sub: "숫자가 작을수록 먼저 합니다. 우선순위 5인 A 뒤로, 우선순위 1인 작업이 3ms마다 하나씩 들어옵니다.",
  show: () => choose([["그대로 두기", 0], ["기다리면 올려 주기", 2]], (age) => play(schedFrames(STARVE, "pri", { age }))),
  items: [
    ["기아 상태", `<p>우선순위가 높은 작업이 끊이지 않으면 낮은 작업은 준비 상태로 끝없이 기다립니다. 이것을 <b>기아 상태</b>(starvation)라고 합니다. 그림은 높은 작업이 다섯 개뿐이라 결국 끝나지만, 계속 들어온다면 A는 끝나지 않습니다.</p>`],
    ["에이징", `<p>기다린 시간에 따라 우선순위를 조금씩 올려 주는 방법이 <b>에이징</b>(aging)입니다. 그림은 2ms 기다릴 때마다 1씩, 가장 높은 1까지 올립니다. 우선순위가 같으면 먼저 줄 선 쪽을 먼저 실행합니다.</p>`],
    ["우선순위 방식도 둘 다 있다", `<p>새로 온 작업의 우선순위가 더 높을 때 바로 빼앗으면 선점, 지금 것이 끝날 때까지 기다리게 하면 비선점입니다. 그림은 선점 방식입니다.</p>`],
  ],
  sum: "우선순위만 보면 낮은 작업이 굶는다. 기다린 만큼 올려 주면 언젠가는 차례가 온다" },

{ name: "줄을 여러 개",
  head: "성격을 모르니 행동을 보고 줄을 옮긴다",
  sub: "운영체제는 어떤 작업이 오래 걸릴지 미리 모릅니다. 다단계 피드백 큐는 받은 시간을 다 쓰는 작업을 아래 줄로 내리고, 금방 기다리러 가는 작업은 위에 남깁니다.",
  show: () => play(mlfqFrames()),
  items: [
    ["규칙 네 가지", `<ol><li>새 작업은 맨 위 줄에서 시작한다</li><li>위 줄이 비어야 아래 줄을 실행한다</li><li>받은 시간을 다 쓰면 한 줄 내려간다</li><li>다 쓰기 전에 입출력을 기다리러 가면 그 줄에 남는다</li></ol><p>아래 줄일수록 한 번에 받는 시간이 깁니다. 자주 바뀌지 않게 해서 문맥 교환을 줄입니다.</p>`],
    ["다단계 큐와 다른 점", `<p>그냥 <b>다단계 큐</b>는 작업을 처음에 종류별 줄(예: 시스템, 대화형, 일괄 처리)에 넣고 옮기지 않습니다. <b>피드백</b>이 붙으면 실행해 본 결과를 보고 줄을 옮깁니다.</p>`],
    ["약점과 보완", `<ul><li><b>굶는 아래 줄</b>: 위 줄 작업이 계속 오면 아래 줄은 실행되지 못합니다. 일정 시간마다 모든 작업을 맨 위 줄로 올려서 막습니다.</li><li><b>꼼수</b>: 시간을 다 쓰기 직전에 일부러 입출력을 하면 위 줄에 계속 남을 수 있습니다. 한 줄에서 쓴 시간을 합쳐 세면 막을 수 있습니다.</li></ul>`],
  ],
  sum: "짧게 일하고 자주 기다리는 작업은 위에서 빨리, 오래 계산하는 작업은 아래에서 남는 시간에 실행한다" },
];
