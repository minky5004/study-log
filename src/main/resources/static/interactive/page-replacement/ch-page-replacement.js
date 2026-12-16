// 페이지 교체 흉내. refs 참조열, n 프레임 수
// how: fifo 먼저 들어온 것 · opt 가장 늦게 다시 쓸 것 · lru 가장 오래 안 쓴 것 · lfu 가장 적게 쓴 것(같으면 먼저 들어온 것) · clock 참조 비트로 한 바퀴
function replace(refs, n, how) {
  const slot = Array(n).fill(null), into = {}, used = {}, count = {}, bit = {}, steps = [];
  let hand = 0;
  const next = (q, t) => { const i = refs.indexOf(q, t + 1); return i === -1 ? Infinity : i; };
  // 내보낼 것은 이 값이 가장 작은 페이지. 앞 칸이 같으면 뒤 칸을 본다
  const key = { fifo: (q) => [into[q]], lru: (q) => [used[q]], opt: (q, t) => [-next(q, t), into[q]], lfu: (q) => [count[q], into[q]] }[how];
  const less = (a, b) => (a[0] !== b[0] ? a[0] < b[0] : a[1] < b[1]);
  refs.forEach((p, t) => {
    let at = slot.indexOf(p), victim = null, tie = false;
    const hit = at !== -1, skipped = [];
    if (hit) { used[p] = t; count[p]++; bit[p] = 1; }
    else {
      if (how === "clock") {
        while (slot[hand] !== null && bit[slot[hand]]) { bit[slot[hand]] = 0; skipped.push(slot[hand]); hand = (hand + 1) % n; }
        at = hand; hand = (hand + 1) % n;
      } else if (slot.includes(null)) at = slot.indexOf(null);
      else at = slot.reduce((a, q, i) => (less(key(q, t), key(slot[a], t)) ? i : a), 0);
      victim = slot[at];
      tie = how === "lfu" && victim !== null && slot.some((q, i) => i !== at && count[q] === count[victim]);
      slot[at] = p; into[p] = t; used[p] = t; count[p] = 1; bit[p] = 1;
    }
    const meta = (q, i) => ({ fifo: `들어옴 ${into[q] + 1}`, lru: `최근 ${used[q] + 1}`, lfu: `${count[q]}번 씀`,
      opt: next(q, t) === Infinity ? "다시 안 씀" : `다음 ${next(q, t) + 1}`, clock: `비트 ${bit[q]}${i === hand ? " · 바늘" : ""}` }[how]);
    steps.push({ t, p, hit, at, victim, skipped, slot: [...slot], meta: slot.map((q, i) => (q === null ? "" : meta(q, i))),
      vNext: victim === null ? null : next(victim, t), vCount: victim === null ? null : count[victim], tie });
    if (victim !== null) delete count[victim];
  });
  return steps;
}

const faults = (steps) => steps.filter((s) => !s.hit).length;
const WHY = {
  fifo: (s) => `가장 먼저 들어온 ${josa(s.victim, "을", "를")} 내보냅니다.`,
  lru: (s) => `가장 오래 쓰지 않은 ${josa(s.victim, "을", "를")} 내보냅니다.`,
  opt: (s) => (s.vNext === Infinity ? `${josa(s.victim, "은", "는")} 앞으로 다시 쓰지 않으므로 내보냅니다.` : `${josa(s.victim, "이", "가")} 가장 늦은 ${s.vNext + 1}번째에야 다시 쓰이므로 내보냅니다.`),
  lfu: (s) => `가장 적게(${s.vCount}번) 쓴 ${josa(s.victim, "을", "를")} 내보냅니다.${s.tie ? " 횟수가 같으면 먼저 들어온 것을 고릅니다." : ""}`,
  clock: (s) => `${s.skipped.length ? `${josa(s.skipped.join(", "), "은", "는")} 참조 비트가 1이라 0으로 끄고 한 번 봐줍니다. ` : ""}바늘이 가리킨 ${josa(s.victim, "은", "는")} 비트가 0이라 내보냅니다.`,
};
const NAME = { fifo: "FIFO", opt: "OPT", lru: "LRU", lfu: "LFU", clock: "시계" };

function pageFrames(refs, n, how) {
  const steps = replace(refs, n, how);
  const line = (k) => group("참조열", cells(refs.map((p, i) => (i < k ? cell(p, steps[i].hit ? "good" : "bad", steps[i].hit ? "적중" : "부재") : i === k ? cell(p, "on", "지금") : cell(p)))));
  const frames = [{ html: line(-1) + group(`프레임 ${n}개`, cells(Array(n).fill(cell("빔", "empty")))), text: `페이지를 ${refs.length}번 차례로 씁니다. 프레임은 ${n}개이고 처음에는 비어 있습니다.` }];
  steps.forEach((s, i) => {
    const say = [];
    if (s.hit) {
      say.push(`${josa(s.p, "은", "는")} 이미 프레임에 있습니다. 적중입니다.`);
      if (how === "lru") say.push("가장 최근에 쓴 것이 됩니다.");
      if (how === "lfu") say.push(`쓴 횟수가 ${s.meta[s.at].replace(" 씀", "")}이 됩니다.`);
      if (how === "clock") say.push("참조 비트를 1로 켭니다.");
    } else if (s.victim === null) say.push(`${josa(s.p, "이", "가")} 없어 페이지 부재입니다. 빈 프레임에 올립니다.`);
    else say.push(`${josa(s.p, "이", "가")} 없어 페이지 부재입니다. 빈 프레임이 없습니다. ${WHY[how](s)}`);
    const end = i === steps.length - 1, f = faults(steps);
    if (end) say.push(`모두 끝났습니다. ${refs.length}번 중 부재는 ${f}번입니다.`);
    frames.push({ label: `${s.p} 쓰기`, text: say.join(" "),
      html: line(end ? refs.length : i) + group(`프레임 ${n}개`, cells(s.slot.map((q, k) => (q === null ? cell("빔", "empty") : cell(q, k === s.at ? (s.hit ? "good" : "bad") : "", s.meta[k])))))
        + (end ? score(`${NAME[how]} · 부재 <b>${f}번</b> · 적중 <b>${refs.length - f}번</b>`) : "") });
  });
  return frames;
}

// 페이지 부재를 처리하는 순서. 프레임에 A(고침) · B · C 가 있고 D 를 쓰려 한다
function faultFrames(victim) {
  const dirty = { A: true, B: false, C: false };
  let disk = 0, mem = ["A", "B", "C"];
  const draw = (on, note) => groups([
    group("메모리 프레임", cells(mem.map((p) => (p === null ? cell("빔", "empty") : cell(p, p === on ? (p === "D" ? "good" : "bad") : "", p === "D" ? "새로 옴" : dirty[p] ? "변경 비트 1" : "변경 비트 0"))))),
    group("디스크", cells(["A", "B", "C", "D"].map((p) => cell(p, p === "D" && note === "read" ? "on" : p === victim && note === "write" ? "on" : "done")))),
  ]) + score(`디스크 접근 <b>${disk}번</b>`);
  const f = [{ html: draw(), text: "프레임 셋이 A · B · C로 꽉 찼습니다. A는 올라온 뒤 내용을 고쳐서 변경 비트가 1입니다." }];
  f.push({ label: "D 읽기", html: draw(), text: "CPU가 D를 읽으려는데 페이지 테이블을 보니 D는 메모리에 없습니다. 페이지 부재가 나서 운영체제가 넘겨받습니다." });
  f.push({ label: "빈 프레임 찾기", html: draw(victim), text: `빈 프레임이 없습니다. 교체 알고리즘이 내보낼 페이지로 ${josa(victim, "을", "를")} 골랐습니다.` });
  if (dirty[victim]) { disk++; f.push({ label: `${victim} 디스크에 쓰기`, html: draw(victim, "write"), text: `${josa(victim, "은", "는")} 고친 적이 있어 디스크의 내용과 다릅니다. 내보내기 전에 디스크에 먼저 씁니다.` }); }
  else f.push({ label: `${victim} 비우기`, html: draw(victim), text: `${josa(victim, "은", "는")} 고친 적이 없어 디스크의 내용과 같습니다. 쓰지 않고 그냥 비웁니다.` });
  mem = mem.map((p) => (p === victim ? "D" : p)); disk++;
  f.push({ label: "D 읽어 오기", html: draw("D", "read"), text: `디스크에서 D를 읽어 ${victim}의 자리에 올리고 페이지 테이블을 고칩니다.` });
  f.push({ label: "다시 실행", html: draw("D"), text: `멈췄던 명령을 처음부터 다시 실행합니다. 이번에는 D가 있습니다. 디스크 접근은 ${disk}번이었습니다.` });
  return f;
}

// 탭마다 쓰는 참조열
const R20 = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
const BELADY = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
const OLD_HIT = [1, 1, 1, 1, 2, 3, 4, 2, 3, 4, 2, 3, 4];

const PAGE_REPLACEMENT = [
{ name: "자리가 꽉 차면",
  head: "없는 페이지를 쓰려면 누군가 나가야 한다",
  sub: "가상 메모리는 프로그램을 페이지라는 같은 크기 조각으로 나누고, 지금 쓰는 페이지만 메모리의 프레임에 올립니다. 쓰려는 페이지가 없는데 프레임까지 꽉 찼다면 하나를 내보내야 합니다.",
  show: () => choose([["B를 내보내면 (안 고침)", "B"], ["A를 내보내면 (고침)", "A"]], (v) => play(faultFrames(v))),
  items: [
    ["페이지 부재", `<p>쓰려는 페이지가 메모리에 없는 것을 <b>페이지 부재</b>(page fault)라고 합니다. 오류가 아니라 정상적인 일입니다. 운영체제가 디스크에서 가져온 뒤 멈췄던 명령을 다시 실행합니다.</p>`],
    ["필요할 때만 올린다", `<p>처음부터 전부 올리지 않고 쓸 때 올리는 방식을 <b>요구 페이징</b>(demand paging)이라고 합니다. 메모리보다 큰 프로그램도 돌릴 수 있지만, 언젠가는 프레임이 꽉 차서 교체가 필요해집니다.</p>`],
    ["변경 비트", `<p>페이지마다 내용을 고쳤는지 적는 <b>변경 비트</b>(dirty bit)가 있습니다. 고친 페이지는 내보낼 때 디스크에 써야 해서 디스크 접근이 두 번 일어납니다. 그래서 되도록 고치지 않은 페이지를 내보내는 것이 좋습니다.</p>`],
    ["왜 부재를 줄여야 할까", `<p>메모리를 읽는 데는 100ns 안팎이 걸리지만, 하드 디스크에서 페이지를 가져오는 데는 몇 ms가 걸려 수만 배 느립니다. SSD도 수백 배 이상 느립니다. 부재가 아주 드물게만 나도 평균 접근 시간이 크게 늘어납니다.</p>`],
  ],
  sum: "프레임이 꽉 찬 상태에서 페이지 부재가 나면 하나를 내보내야 하고, 고친 페이지를 내보내면 디스크를 한 번 더 쓴다" },

{ name: "누구를 내보낼까",
  head: "같은 순서로 써도 방식마다 부재 횟수가 다르다",
  sub: "프레임 3개로 페이지를 20번 씁니다. 세 방식을 바꿔 가며 부재가 몇 번 나는지 세어 보세요.",
  show: () => choose([["먼저 온 것 (FIFO)", "fifo"], ["미래를 안다면 (OPT)", "opt"], ["오래 안 쓴 것 (LRU)", "lru"]], (k) => play(pageFrames(R20, 3, k))),
  items: [
    ["FIFO", `<p>가장 먼저 들어온 페이지를 내보냅니다. 줄 하나로 만들 수 있어 가장 쉽습니다. 하지만 일찍 들어왔어도 계속 쓰이는 페이지까지 내보냅니다.</p>`],
    ["OPT", `<p>앞으로 가장 늦게 다시 쓸 페이지를 내보냅니다. 부재가 가장 적은 방식이라는 것이 증명되어 있습니다. 하지만 앞으로 무엇을 쓸지 미리 알 수 없으니 실제로는 쓸 수 없고, 다른 방식이 얼마나 좋은지 견주는 기준으로 씁니다.</p>`],
    ["LRU", `<p>가장 오래 쓰지 않은 페이지를 내보냅니다. 최근에 쓴 것은 곧 다시 쓸 가능성이 높다는 <b>시간 지역성</b>에 기대어, 지나간 기록으로 미래를 짐작합니다.</p>`],
    ["참조열", `<p>위 숫자 줄처럼 CPU가 쓴 페이지 번호만 차례로 적은 것을 <b>참조열</b>(reference string)이라고 합니다. 같은 페이지를 연달아 쓰면 부재가 날 수 없으므로 한 번만 적습니다.</p>`],
  ],
  sum: "미래를 아는 OPT가 가장 적고, 실제로 쓸 수 있는 방식 가운데서는 LRU가 OPT에 가깝다" },

{ name: "프레임을 늘렸는데",
  head: "FIFO는 프레임을 늘려도 부재가 늘 수 있다",
  sub: "메모리를 더 주면 부재가 줄어야 할 것 같습니다. 같은 참조열로 프레임을 3개와 4개로 바꿔 보세요.",
  show: () => choose([["FIFO · 3개", "fifo3"], ["FIFO · 4개", "fifo4"], ["LRU · 3개", "lru3"], ["LRU · 4개", "lru4"]], (k) => play(pageFrames(BELADY, +k.at(-1), k.slice(0, -1)))),
  items: [
    ["벨레이디의 모순", `<p>프레임을 늘렸는데 부재가 오히려 늘어나는 일을 <b>벨레이디의 모순</b>(Belady's anomaly)이라고 합니다. FIFO에서 일어납니다. 위 그림에서 FIFO는 3개일 때보다 4개일 때 부재가 더 많습니다.</p>`],
    ["LRU · OPT에는 없는 이유", `<p>LRU와 OPT는 프레임이 n개일 때 들고 있는 페이지가 n+1개일 때 들고 있는 페이지에 항상 포함됩니다. 그래서 프레임을 늘려서 부재가 늘 수 없습니다. 이런 방식을 <b>스택 알고리즘</b>이라고 합니다.</p>`],
    ["스래싱", `<p>프레임이 너무 모자라면 페이지를 가져오자마자 다시 내보내기를 되풀이합니다. CPU는 디스크를 기다리느라 놀고, 운영체제가 이를 보고 프로세스를 더 올리면 더 나빠집니다. 이것을 <b>스래싱</b>(thrashing)이라고 합니다. 프로세스가 요즘 쓰는 페이지 묶음(<b>작업 집합</b>)만큼 프레임을 보장하거나, 부재가 잦은 프로세스에 프레임을 더 주어 막습니다.</p>`],
    ["전역 교체와 지역 교체", `<p>내보낼 페이지를 모든 프로세스의 프레임에서 고르면 전역 교체, 자기 프레임에서만 고르면 지역 교체입니다. 전역은 남는 프레임을 잘 나눠 써서 전체 처리량이 좋아 많이 씁니다. 대신 한 프로세스의 부재 횟수가 다른 프로세스에 따라 달라집니다. 지역은 서로 영향을 덜 받지만, 다른 곳에 남는 프레임이 있어도 쓰지 못합니다.</p>`],
  ],
  sum: "FIFO는 프레임을 늘려도 부재가 늘 수 있고, 프레임이 너무 모자라면 교체만 하다 멈추는 스래싱이 온다" },

{ name: "LRU를 싸게",
  head: "참조 비트 하나로 LRU를 흉내 낸다",
  sub: "정확한 LRU는 쓸 때마다 시각을 적고, 내보낼 때마다 가장 오래된 것을 찾아야 합니다. 시계 알고리즘은 페이지마다 비트 하나만 두고 바늘을 돌려 비슷하게 해냅니다.",
  show: () => choose([["LRU", "lru"], ["시계", "clock"], ["FIFO", "fifo"]], (k) => play(pageFrames(R20, 3, k))),
  items: [
    ["정확한 LRU가 비싼 이유", `<p>메모리를 읽고 쓸 때마다 시각을 기록하거나 목록 순서를 바꿔야 합니다. 이 일은 초에 수억 번 일어나므로 소프트웨어로 하기에는 너무 느립니다.</p>`],
    ["참조 비트", `<p>하드웨어는 페이지를 쓸 때마다 그 페이지의 <b>참조 비트</b>를 1로 켜 줍니다. 언제 썼는지는 모르지만 최근에 썼는지는 압니다.</p>`],
    ["시계 알고리즘", `<p>프레임을 원으로 놓고 바늘이 돕니다. 바늘이 가리킨 페이지의 비트가 1이면 0으로 끄고 한 번 봐준 뒤 다음으로 넘어갑니다. 0이면 그 페이지를 내보냅니다. <b>2차 기회</b>(second chance) 알고리즘이라고도 합니다. 모든 비트가 1이면 한 바퀴 돌아 FIFO와 같아집니다.</p>`],
    ["그림의 결과", `<p>같은 참조열에서 FIFO는 ${faults(replace(R20, 3, "fifo"))}번, 시계는 ${faults(replace(R20, 3, "clock"))}번, LRU는 ${faults(replace(R20, 3, "lru"))}번 부재가 납니다. 시계는 최근에 쓴 페이지를 한 번 봐주는 만큼 FIFO보다 낫지만, 언제 썼는지까지는 몰라 LRU만큼 정확하지는 않습니다.</p>`],
    ["변경 비트까지 보면", `<p>참조 비트와 변경 비트를 함께 보고, 최근에 쓰지 않았고 고치지도 않은 페이지를 먼저 내보내는 방식도 있습니다. 디스크에 쓰는 일을 줄일 수 있습니다.</p>`],
  ],
  sum: "시계 알고리즘은 비트 하나와 바늘로 최근에 쓴 페이지를 봐줘서, 싼 비용으로 FIFO보다 LRU 쪽에 다가간다" },

{ name: "자주 쓴 것",
  head: "옛날에 많이 쓴 페이지가 앞으로도 쓰인다는 보장은 없다",
  sub: "1을 처음에 네 번 쓰고, 그 뒤로는 2 · 3 · 4만 돌아가며 씁니다. 쓴 횟수를 보는 LFU와 최근을 보는 LRU를 견주어 보세요.",
  show: () => choose([["오래 안 쓴 것 (LRU)", "lru"], ["적게 쓴 것 (LFU)", "lfu"]], (k) => play(pageFrames(OLD_HIT, 3, k))),
  items: [
    ["LFU", `<p>쓴 횟수가 가장 적은 페이지를 내보냅니다. 많이 쓴 페이지는 중요하다고 봅니다. 그림은 횟수가 같으면 먼저 들어온 것을 내보내고, 내보낸 페이지의 횟수는 지웁니다.</p>`],
    ["LFU의 약점", `<p>예전에 많이 쓰고 이제는 안 쓰는 페이지가 높은 횟수 때문에 계속 남습니다. 그림에서 1이 자리를 지키는 동안 2 · 3 · 4는 두 칸을 번갈아 쓰며 계속 부재가 납니다. 그래서 횟수를 일정 시간마다 반으로 줄이는 식으로 보완합니다.</p>`],
    ["MFU", `<p>반대로 가장 많이 쓴 페이지를 내보내는 방식도 있습니다. 많이 쓴 것은 이미 할 일을 다 했다고 보는 것입니다. 둘 다 결과가 들쑥날쑥하고 비용도 커서 잘 쓰지 않습니다.</p>`],
  ],
  sum: "횟수만 보면 지나간 인기에 묶인다. 실제 운영체제는 최근 사용을 보는 LRU 계열을 주로 쓴다" },
];
