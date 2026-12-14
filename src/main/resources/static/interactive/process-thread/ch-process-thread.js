// 1. 프로그램과 프로세스
function launchFrames() {
  const frames = [];
  let list = [];
  const draw = (hit) => group("디스크", cells([cell("메모장", "done", "프로그램 1개")])) + (list.length ? groups(list.map((p) => group(`프로세스 ${p.pid}`, cells([cell("명령어", "", "코드"), cell(p.count, hit === p.pid ? "good" : "", "데이터"), cell("객체", "", "힙"), cell("호출", "", "스택")])))) : `<span class="label">메모리에는 아직 아무것도 없습니다</span>`);
  const add = (label, text, hit) => frames.push({ label, html: draw(hit), text });
  add("", "메모장 프로그램은 디스크에 있는 파일입니다. 실행하기 전에는 아무 일도 하지 않습니다.");
  list.push({ pid: 101, count: 0 }); add("메모장 실행하기", "운영체제가 파일을 메모리에 올리고 번호(PID) 101을 붙였습니다. 이제 프로세스입니다.", 101);
  list.push({ pid: 102, count: 0 }); add("한 번 더 실행하기", "프로그램은 하나지만 프로세스는 둘입니다. 메모리도 따로 받았습니다.", 102);
  list[0].count = 5; add("101의 값 바꾸기", "101의 데이터만 5가 되었습니다. 102의 값은 그대로 0입니다.", 101);
  list.shift(); add("101 끝내기", "101이 쓰던 메모리는 운영체제가 거둬 갑니다. 102는 아무 영향이 없습니다.");
  return frames;
}

// 2. 상태 오가기 — 코어 하나. 사건 목록대로 상태를 바꾼다
const STORIES = {
  time: [["cpu", "A"], ["time", "A"], ["cpu", "B"], ["time", "B"], ["cpu", "A"]],
  wait: [["cpu", "A"], ["ask", "A"], ["cpu", "B"], ["done", "A"], ["time", "B"], ["cpu", "A"]],
};
const EVENT = {
  cpu: { to: "run", label: (p) => `${p}에게 CPU 주기`, text: (p) => `준비 줄 맨 앞의 ${p}가 실행을 시작합니다.` },
  time: { to: "ready", label: () => "시간이 다 됨", text: (p) => `${p}가 쓸 수 있는 시간이 끝났습니다. 할 일이 남았으니 준비 줄 맨 뒤로 갑니다.` },
  ask: { to: "wait", label: (p) => `${p}가 파일 읽기`, text: (p) => `파일은 느립니다. ${p}는 CPU를 줘도 할 일이 없어 대기로 갑니다.` },
  done: { to: "ready", label: () => "파일 읽기가 끝남", text: (p) => `${p}의 기다림이 끝났습니다. 하지만 CPU는 B가 쓰고 있어, 실행이 아니라 준비 줄로 갑니다.` },
};
function stateFrames(key) {
  const at = { ready: ["A", "B"], run: [], wait: [] };
  const draw = (who) => groups([["준비", "ready"], ["실행 (CPU 1개)", "run"], ["대기", "wait"]].map(([n, k]) => group(n, cells(at[k].length ? at[k].map((p) => cell(p, p === who ? "good" : "")) : [cell("빔", "empty")]))));
  return [{ html: draw(), text: "코어가 하나라 한 번에 하나만 실행할 수 있습니다. A와 B가 준비 줄에 서 있습니다." }, ...STORIES[key].map(([e, p]) => {
    for (const k in at) at[k] = at[k].filter((x) => x !== p);
    at[EVENT[e].to].push(p);
    return { label: EVENT[e].label(p), html: draw(p), text: EVENT[e].text(p) };
  })];
}

// 3. 문맥 교환 — A 는 R1 을 1씩, B 는 10씩 늘린다
function switchFrames(save) {
  const pcb = { A: { PC: 3, R1: 7 }, B: { PC: 20, R1: 50 } };
  let cpu = { ...pcb.A }, who = "A";
  const frames = [];
  const box = (o, cls) => cells(Object.entries(o).map(([k, v]) => cell(v, cls, k)));
  const add = (label, text, hit = "") => frames.push({ label, text, html: group(`CPU — ${who} 실행 중`, box(cpu, hit === "cpu" ? "good" : "on")) + groups(["A", "B"].map((p) => group(`${p}의 PCB`, box(pcb[p], hit === p ? "good" : "")))) });
  const work = (n) => { cpu.PC++; cpu.R1 += n; };
  const swap = (to, text) => { cpu = { ...pcb[to] }; who = to; add(`${to}의 값 꺼내기`, text, "cpu"); };
  add("", "A가 실행 중입니다. PC는 어디까지 했는지, R1은 계산하던 값입니다.");
  work(1); add("A가 명령어 하나 실행", "A의 PC는 4, R1은 8이 되었습니다. PCB에는 아직 옛날 값이 있습니다.", "cpu");
  if (save) { pcb.A = { ...cpu }; add("A의 값 저장하기", "지금 PC와 레지스터를 A의 PCB에 적었습니다.", "A"); }
  swap("B", save ? "B의 PCB에서 값을 꺼내 CPU에 넣었습니다. B는 멈췄던 20번부터 이어서 합니다." : "A의 값을 저장하지 않은 채 B의 값으로 덮어썼습니다.");
  work(10); add("B가 명령어 하나 실행", "B가 일했습니다.", "cpu");
  if (save) { pcb.B = { ...cpu }; add("B의 값 저장하기", "B도 어디까지 했는지 적어 둡니다.", "B"); }
  swap("A", save ? "PC 4, R1 8. 멈췄던 바로 그 자리에서 이어집니다. A는 멈췄던 줄도 모릅니다." : "PC 3, R1 7. 방금 한 일이 사라지고 옛날로 돌아갔습니다. 같은 일을 또 하게 됩니다.");
  return frames;
}

// 4. 따로 쓰는 것, 같이 쓰는 것
function shareFrames(threads) {
  const name = threads ? ["스레드 1", "스레드 2"] : ["프로세스 1", "프로세스 2"];
  const heap = threads ? [{ v: 0 }] : [{ v: 0 }, { v: 0 }], of = (i) => heap[threads ? 0 : i];
  const local = [1, 2], alive = [true, true], frames = [];
  const own = (i, hit) => cells([cell(local[i], hit === "local" + i ? "good" : "", "스택의 값"), cell(i ? "20" : "10", "", "PC")]);
  const shared = (o, hit) => cells([cell(o.v, hit ? "good" : "", "데이터 · 힙의 값"), cell("명령어", "", "코드")]);
  const dead = `<span class="label">끝났음</span>`;
  const add = (label, text, hit = "") => frames.push({ label, text, html: threads
    ? group("프로세스 하나", (alive[0] ? shared(heap[0], hit === "heap") + `<div style="height:10px"></div>` + groups([0, 1].map((i) => group(name[i], own(i, hit)))) : dead))
    : groups([0, 1].map((i) => group(name[i], alive[i] ? shared(heap[i], hit === "heap" && !i) + `<div style="height:6px"></div>` + own(i, hit) : dead))) });
  add("", threads ? "프로세스 하나 안에 실행 흐름이 둘입니다. 데이터와 힙은 하나뿐입니다." : "프로세스가 둘이면 모든 메모리가 둘입니다.");
  of(0).v = 5; add(`${name[0]}이 힙의 값을 5로`, "값을 바꿨습니다.", "heap");
  add(`${name[1]}가 힙의 값 읽기`, threads ? `${of(1).v}가 보입니다. 같은 자리를 보고 있기 때문입니다. 따로 전해 줄 필요가 없습니다.` : `${of(1).v}입니다. 서로의 메모리를 볼 수 없습니다. 값을 전하려면 운영체제가 주는 통로를 써야 합니다.`);
  local[0] = 9; add(`${name[0]}이 스택의 값을 9로`, threads ? "스택은 스레드마다 따로라서 스레드 2의 값은 그대로입니다." : "당연히 상대의 값은 그대로입니다.", "local0");
  if (threads) alive.fill(false); else alive[0] = false;
  add(`${name[0]}에서 큰 오류`, threads ? "잘못된 메모리를 건드리는 것 같은 오류가 나면 프로세스 전체가 끝납니다. 스레드 2도 함께 사라집니다." : "프로세스 1만 끝났습니다. 프로세스 2는 계속 일합니다.");
  return frames;
}

// 5. 같은 값을 동시에 — 누르는 순서를 사람이 정한다
function racePlay() {
  const NAMES = ["읽기", "더하기", "쓰기"];
  let count, writes, t, btns;
  stage.innerHTML = `<div id="scene"></div>`;
  btns = [0, 1].map((i) => button("", () => step(i), true));
  button("처음부터", reset);
  function reset() { count = writes = 0; t = [0, 1].map(() => ({ n: 0, mine: null })); draw("두 스레드가 같은 값을 2번씩 늘립니다. 4가 되어야 맞습니다. 버튼을 누르는 순서를 마음대로 정해 보세요."); }
  function step(i) {
    const me = t[i], what = me.n % 3;
    if (what === 0) { me.mine = count; me.seen = writes; }
    if (what === 1) me.mine++;
    const lost = what === 2 && me.seen !== writes; // 읽은 뒤에 상대가 썼다면 그 값을 덮어쓴다
    if (what === 2) { count = me.mine; writes++; }
    me.n++;
    const end = t.every((x) => x.n === 6);
    draw(end ? (count === 4 ? "4가 나왔습니다. 이번에는 운이 좋았습니다. 처음부터 다시 해서, 둘 다 '읽기'를 먼저 눌러 보세요." : `네 번 더했는데 ${count}입니다. 같은 값을 읽고 각자 더해서 덮어썼기 때문입니다.`)
      : what === 0 ? `${josa("스레드 " + (i + 1), "이", "가")} 지금 값 ${josa(me.mine, "을", "를")} 읽어 갔습니다.`
      : what === 1 ? `스레드 ${i + 1}의 레지스터에서만 ${josa(me.mine, "이", "가")} 되었습니다. 메모리는 그대로입니다.`
      : lost ? `${josa(me.mine, "을", "를")} 덮어썼습니다. 상대가 더해 둔 것이 사라졌습니다.` : `메모리에 ${josa(me.mine, "을", "를")} 적었습니다.`);
  }
  function draw(text) {
    $("#scene").innerHTML = group("함께 쓰는 값 (메모리)", `<b style="font-size:30px">${count}</b>`) + groups(t.map((x, i) => group(`스레드 ${i + 1} — ${Math.floor(x.n / 3)}번 더함`, cells([cell(x.mine ?? "—", x.mine === null ? "empty" : "on", "레지스터")]))));
    btns.forEach((b, i) => { b.disabled = t[i].n === 6; b.textContent = `스레드 ${i + 1}: ${t[i].n === 6 ? "끝" : NAMES[t[i].n % 3]}`; });
    say(text);
  }
  reset();
}

const PROCESS_THREAD = [
{ name: "프로그램과 프로세스",
  head: "요리책과 요리하는 일은 다르다",
  sub: "프로그램은 책장에 꽂힌 요리책이고, 프로세스는 그 책을 펴고 실제로 요리하는 일입니다. 책 한 권으로 두 사람이 따로 요리할 수도 있습니다.",
  show: () => play(launchFrames()),
  items: [
    ["프로세스가 받는 메모리 네 영역", `<table><tr><th>영역</th><th>들어 있는 것</th></tr><tr><td><b>코드</b></td><td>실행할 명령어</td></tr><tr><td><b>데이터</b></td><td>프로그램이 끝날 때까지 있는 전역 값</td></tr><tr><td><b>힙</b></td><td>실행하다가 필요할 때 만드는 값</td></tr><tr><td><b>스택</b></td><td>함수를 부를 때마다 쌓이는 지역 변수와 돌아올 주소</td></tr></table>`],
    ["배열은 어느 영역에 있을까", `<p>배열이라서 정해지는 것이 아니라 <b>어떻게 만들었는지</b>에 따라 다릅니다. 전역으로 만들면 데이터, 함수 안에서 만들면 스택, 실행 중에 요청해서 만들면 힙입니다. 언어에 따라서도 달라서, 자바의 배열은 늘 힙에 있습니다.</p>`],
  ],
  sum: "프로그램은 파일, 프로세스는 실행 중인 프로그램이다. 프로세스마다 메모리가 따로다" },

{ name: "세 가지 상태",
  head: "CPU는 하나인데 여러 개가 도는 것처럼 보인다",
  sub: "운영체제가 아주 짧은 시간씩 번갈아 실행해 주기 때문입니다. A와 B가 어떤 상태를 오가는지 따라가 보세요.",
  show: () => choose([["시간이 다 되면", "time"], ["파일을 기다리면", "wait"]], (k) => play(stateFrames(k))),
  items: [
    ["준비 · 실행 · 대기", `<table><tr><th>상태</th><th>뜻</th></tr><tr><td><b>준비</b></td><td>CPU만 받으면 바로 할 수 있다</td></tr><tr><td><b>실행</b></td><td>지금 CPU에서 돌고 있다</td></tr><tr><td><b>대기</b></td><td>파일이나 네트워크를 기다린다. CPU를 줘도 할 일이 없다</td></tr></table>`],
    ["대기에서 실행으로 바로 가지 않는다", `<p>기다림이 끝나도 CPU는 이미 다른 프로세스가 쓰고 있을 수 있습니다. 그래서 <b>준비 줄에 다시 섭니다.</b> 대기 → 준비 → 실행 순서입니다.</p>`],
    ["누구에게 먼저 줄까", `<p>그림은 온 순서대로 줬지만, 실제 운영체제는 중요한 정도나 지금까지 쓴 시간도 봅니다. 이것을 정하는 일이 <b>CPU 스케줄링</b>입니다.</p>`],
  ],
  sum: "기다리는 동안에는 CPU를 양보하고, 기다림이 끝나면 다시 줄을 선다" },

{ name: "바꿔 치기",
  head: "책갈피를 꽂아야 이어서 읽을 수 있다",
  sub: "다른 책을 읽으려면 지금 책에 책갈피를 꽂아 둬야 합니다. 운영체제의 책갈피가 PCB입니다. 꽂지 않으면 어떻게 되는지도 확인해 보세요.",
  show: () => choose([["저장하고 바꾸기", 1], ["저장하지 않으면", 0]], (s) => play(switchFrames(s))),
  items: [
    ["PCB에 적힌 것", `<p><b>PCB</b>(Process Control Block)는 운영체제가 프로세스마다 하나씩 들고 있는 정보 카드입니다.</p><ul><li>프로세스 번호(PID)와 상태</li><li>PC와 레지스터 값 — 어디까지 했는지</li><li>메모리 네 영역이 어디에 있는지</li><li>열어 둔 파일 목록</li></ul>`],
    ["문맥 교환은 공짜가 아니다", `<p>실행 중인 것을 바꾸는 일을 <b>문맥 교환</b>(context switch)이라고 합니다. 저장하고 꺼내는 동안에는 A도 B도 일하지 못합니다.</p><p>바뀐 뒤에도 캐시에는 앞 프로세스의 데이터가 남아 있어 한동안 느립니다. 그래서 너무 자주 바꾸면 손해입니다.</p>`],
    ["힙은 저장하지 않아도 될까", `<p>힙과 스택은 메모리에 그대로 남아 있어 옮길 필요가 없습니다. CPU 안에 하나뿐인 <b>PC와 레지스터</b>만 저장하면 됩니다.</p>`],
  ],
  sum: "PC와 레지스터를 적어 두면 멈췄던 바로 그 자리에서 이어 갈 수 있다" },

{ name: "프로세스와 스레드",
  head: "집이 두 채인가, 한 집에 둘이 사는가",
  sub: "프로세스 둘은 따로 사는 두 집이고, 스레드 둘은 거실을 함께 쓰는 룸메이트입니다. 같은 일을 시켜 비교해 보세요.",
  show: () => choose([["프로세스 둘", 0], ["스레드 둘", 1]], (t) => play(shareFrames(t))),
  items: [
    ["무엇을 따로 쓰고 무엇을 같이 쓰나", `<table><tr><th>스레드마다 따로</th><th>같은 프로세스끼리 같이</th></tr><tr><td>PC와 레지스터</td><td>코드, 데이터, 힙</td></tr><tr><td>스택</td><td>열어 둔 파일</td></tr></table><p>'스택만 따로'라고 외우는 경우가 많은데, 실행하는 자리가 다르니 <b>PC와 레지스터도 따로</b>입니다.</p>`],
    ["스택은 왜 따로여야 할까", `<p>스레드마다 부르고 있는 함수가 다릅니다. 스택이 하나라면 돌아올 주소가 뒤섞여, 엉뚱한 함수로 돌아가게 됩니다.</p>`],
    ["무엇을 고를까", `<table><tr><th></th><th>프로세스 여러 개</th><th>스레드 여러 개</th></tr><tr><td>만들고 바꾸기</td><td>무겁다</td><td>가볍다</td></tr><tr><td>값 주고받기</td><td>통로가 필요하다</td><td>같은 메모리를 보면 된다</td></tr><tr><td>하나가 잘못되면</td><td>다른 것은 멀쩡하다</td><td>함께 끝날 수 있다</td></tr></table><p>크롬이 사이트를 여러 프로세스로 나누는 것은, 한 사이트의 문제가 다른 탭으로 번지지 않게 하려는 것입니다.</p>`],
  ],
  sum: "스레드는 코드, 데이터, 힙을 같이 쓰고 PC, 레지스터, 스택은 따로 쓴다" },

{ name: "동시에 건드리면",
  head: "분명히 네 번 더했는데 4가 아니다",
  sub: "'1 늘리기'는 한 줄이지만 CPU에게는 읽기, 더하기, 쓰기 세 단계입니다. 두 스레드의 단계를 번갈아 눌러 값이 사라지게 만들어 보세요.",
  show: racePlay,
  items: [
    ["경쟁 상태", `<p>실행되는 순서에 따라 결과가 달라지는 것을 <b>경쟁 상태</b>(race condition)라고 합니다. 값을 같이 쓰기 쉽다는 스레드의 장점이 그대로 위험이 된 것입니다.</p>`],
    ["직접 재 보았습니다", `<p>두 스레드가 같은 값을 100만 번씩 늘리게 하고 다섯 번 돌렸습니다(2026년 11월, 제 PC, 자바 25). 200만이 나와야 합니다.</p><table><tr><th>1회</th><th>2회</th><th>3회</th><th>4회</th><th>5회</th></tr><tr><td>1,623,657</td><td>1,912,572</td><td>2,000,000</td><td>2,000,000</td><td>2,000,000</td></tr></table><p><b>맞게 나올 때도 있다</b>는 것이 더 위험합니다. 테스트에서는 통과하고 나중에 가끔 틀립니다.</p>`],
    ["막는 방법", `<p>읽기, 더하기, 쓰기가 끝날 때까지 다른 스레드가 끼어들지 못하게 해야 합니다. 이렇게 한 번에 하나만 들어가야 하는 부분을 <b>임계 구역</b>이라 하고, 자물쇠(lock)로 지킵니다.</p>`],
  ],
  sum: "함께 쓰는 값을 고칠 때는 읽기부터 쓰기까지 한 덩어리로 지켜야 한다" },
];
