const clone = (x) => JSON.parse(JSON.stringify(x));
// 1. 컴퓨터의 부품. 값이 부품 사이를 옮겨 다닌다. [할 일, 어디서, 어디로, 값들]
const CALC = [["move", "disk", "mem", ["계산기"]], ["move", "key", "mem", ["5", "3"]], ["move", "mem", "cpu", ["5", "3"]], ["add"], ["move", "cpu", "mem", ["8"]], ["move", "mem", "screen", ["8"]]];
// [미리 해 둔 일, 하나씩 보여 줄 일]
const JOBS = { calc: [[], CALC], off: [CALC, [["off"], ["on"]]], save: [CALC, [["move", "mem", "disk", ["8"]], ["off"], ["on"]]] };
const PART = { key: "키보드 · 입력", mem: "주기억장치 · 메모리", cpu: "CPU", screen: "화면 · 출력", disk: "보조기억장치 · SSD" };
function work(ops) {
  const s = { key: [], mem: [], cpu: [], screen: [], disk: ["계산기"] }, out = [clone(s)];
  for (const [op, from, to, vs] of ops) {
    if (op === "move") { s[to].push(...vs); if (from === "key") s.key.push(...vs); }
    if (op === "add") s.cpu = [String(s.cpu.reduce((a, b) => a + Number(b), 0))];
    if (op === "off") for (const p of ["key", "mem", "cpu", "screen"]) s[p] = [];
    out.push(clone(s));
  }
  return out;
}
function partFrames(key) {
  const [before, ops] = JOBS[key], st = work([...before, ...ops]).slice(before.length);
  const view = (s, op = []) => groups(Object.keys(PART).map((p) => group(PART[p], cells(s[p].length
    ? s[p].map((v) => cell(v, op[0] === "move" && op[2] === p && op[3].includes(v) ? "on" : op[0] === "add" && p === "cpu" ? "good" : "")) : [cell("빔", "empty")]))));
  const say = (op, s) => {
    if (op[0] === "add") return `CPU가 두 수를 더해 ${josa(s.cpu[0], "을", "를")} 만듭니다. 계산은 CPU 안에서만 합니다.`;
    if (op[0] === "off") return "전원을 끕니다. 메모리와 CPU에 있던 것은 사라지고, SSD에 있던 것만 남습니다.";
    if (op[0] === "on") return s.disk.includes("8") ? "다시 켜도 SSD에 저장한 결과 8이 있습니다." : "다시 켜면 결과 8은 어디에도 없습니다. SSD에 저장하지 않았기 때문입니다.";
    return { "disk mem": "SSD에 있던 계산기 프로그램을 메모리로 올립니다. 실행하려면 먼저 메모리에 있어야 합니다.", "key mem": "키보드로 5와 3을 누릅니다. 입력한 값도 메모리에 들어갑니다.", "mem cpu": "CPU가 메모리에서 5와 3을 읽어 옵니다.", "cpu mem": "결과 8을 메모리에 씁니다.", "mem screen": "메모리의 결과 8을 화면으로 보냅니다.", "mem disk": "결과 8을 SSD에도 저장합니다." }[`${op[1]} ${op[2]}`];
  };
  const label = (op) => ({ add: "계산하기", off: "전원 끄기", on: "다시 켜기" })[op[0]] || { "disk mem": "프로그램 실행", "key mem": "숫자 입력", "mem cpu": "읽기", "cpu mem": "쓰기", "mem screen": "화면에 보이기", "mem disk": "저장하기" }[`${op[1]} ${op[2]}`];
  const fr = [{ html: view(st[0]), text: before.length ? "5 + 3을 계산해 화면에 8이 보이는 상태입니다. 결과 8은 아직 SSD에 없습니다." : "전원을 켠 컴퓨터입니다. 계산기 프로그램은 아직 SSD에만 있습니다." }];
  ops.forEach((op, i) => {
    const s = st[i + 1], end = i === ops.length - 1;
    fr.push({ label: label(op), html: view(s, op) + (end ? score(key === "calc" ? `화면에 보인 값 <b>${s.screen.join()}</b>` : `SSD에 남은 것 <b>${s.disk.join(" · ")}</b>`) : ""), text: say(op, s) });
  });
  return fr;
}

// 2. 버스. 0~5번은 메모리, 6번은 키보드, 7번은 화면
const PLACES = [12, 7, 30, 4, 9, 1, 65, 0];
const placeName = (a) => (a === 6 ? "키보드" : a === 7 ? "화면" : "메모리");
const TRIPS = { read: { ctrl: "읽기", addr: 2 }, write: { ctrl: "쓰기", addr: 3, value: 8 }, key: { ctrl: "읽기", addr: 6 }, screen: { ctrl: "쓰기", addr: 7, value: 65 } };
function trip({ ctrl, addr, value }, places = PLACES) {
  const m = [...places];
  if (ctrl === "읽기") return { places: m, data: m[addr], dir: `${placeName(addr)} → CPU` };
  m[addr] = value;
  return { places: m, data: value, dir: `CPU → ${placeName(addr)}` };
}
function busFrames(key) {
  const t = TRIPS[key], r = trip(t), read = t.ctrl === "읽기", who = placeName(t.addr);
  const bus = (name, v) => group(name, cells([v === null ? cell("·", "empty") : cell(v, "on")]));
  const view = (n) => groups([bus("주소 버스", n > 0 ? t.addr : null), bus("제어 버스", n > 1 ? t.ctrl : null), bus("데이터 버스", n > 2 ? r.data : null)])
    + group("번호가 붙은 자리", cells((n > 2 ? r.places : PLACES).map((v, a) => cell(v, n > 0 && a === t.addr ? (n > 2 ? "good" : "on") : "", a < 6 ? a : `${a} ${placeName(a)}`))));
  const goal = { read: "메모리 2번의 값을 읽으려고 합니다.", write: "메모리 3번에 8을 쓰려고 합니다.", key: "키보드에서 누른 글자를 읽으려고 합니다. 이 컴퓨터에서는 키보드도 6번이라는 주소로 부릅니다.", screen: "화면에 글자 A(65)를 보내려고 합니다. 이 컴퓨터에서는 화면도 7번이라는 주소로 부릅니다." }[key];
  return [
    { html: view(0), text: goal },
    { label: "주소 보내기", html: view(1), text: `CPU가 주소 버스에 ${josa(t.addr, "을", "를")} 싣습니다. 모든 장치가 보지만 ${t.addr}번을 맡은 ${who}만 반응합니다.` },
    { label: "신호 보내기", html: view(2), text: `제어 버스로 ${t.ctrl} 신호를 보냅니다. 주소만으로는 읽을지 쓸지 알 수 없습니다.` },
    { label: "데이터 옮기기", html: view(3) + score(`데이터가 간 방향 <b>${r.dir}</b>`), text: read ? `${who}가 데이터 버스에 ${josa(r.data, "을", "를")} 싣고 CPU가 가져갑니다.` : `CPU가 데이터 버스에 ${josa(r.data, "을", "를")} 싣고 ${josa(who, "이", "가")} 받습니다.` },
  ];
}

// 3. 프로그램 내장. 두 자리 수의 앞자리는 할 일, 뒷자리는 주소
const OP = { 1: "읽기", 2: "더하기", 3: "쓰기", 4: "빼기" };
const PROGS = { add: [17, 28, 39, 0, 0, 0, 0, 9, 4, 0], sub: [17, 48, 39, 0, 0, 0, 0, 9, 4, 0], over: [17, 32, 28, 39, 0, 0, 0, 48, 8, 0] };
function runProgram(prog) {
  const m = [...prog], out = [];
  let pc = 0, acc = 0;
  for (;;) {
    const at = pc++, word = m[at], op = Math.floor(word / 10), addr = word % 10;
    if (op === 1) acc = m[addr];
    if (op === 2) acc += m[addr];
    if (op === 3) m[addr] = acc;
    if (op === 4) acc -= m[addr];
    out.push({ at, word, op, addr, acc, m: [...m] });
    if (!op) return out;
  }
}
function storeFrames(key) {
  const r = runProgram(PROGS[key]), n = PROGS[key].indexOf(0) + 1;
  const view = (m, acc, e) => group("메모리 · 칸마다 숫자 하나", cells(m.map((v, i) => cell(v, e && i === e.at ? "on" : e && e.op && i === e.addr ? "good" : "", i)))) + group("CPU", cells([cell(acc, "", "계산 칸")]));
  const intro = { add: `0번부터 ${n - 1}번까지는 명령, 7번부터는 데이터입니다. 둘 다 그냥 숫자입니다. 28은 "8번 칸을 더하라"는 뜻입니다.`, sub: "1번 칸의 28을 48로 바꿨습니다. 4로 시작하면 빼기입니다. 부품과 배선은 그대로입니다.", over: "2번 칸에는 28(8번 칸을 더하라)이 있습니다. 그런데 1번 명령이 바로 그 2번 칸에 값을 씁니다." }[key];
  const fr = [{ html: view(PROGS[key], 0), text: intro }];
  r.forEach((e) => {
    const changed = e.op && e.op !== 3 && e.word !== PROGS[key][e.at];
    const did = { 1: `${e.addr}번 칸의 ${josa(e.acc, "을", "를")} 읽어 옵니다.`, 2: `${e.addr}번 칸의 ${josa(e.m[e.addr], "을", "를")} 더해 ${josa(e.acc, "이", "가")} 됩니다.`, 3: `계산 칸의 ${josa(e.acc, "을", "를")} ${e.addr}번 칸에 씁니다.`, 4: `${e.addr}번 칸의 ${josa(e.m[e.addr], "을", "를")} 빼 ${josa(e.acc, "이", "가")} 됩니다.` }[e.op];
    const text = !e.op ? "0은 멈추라는 명령입니다. 프로그램이 끝났습니다."
      : `${e.at}번 칸의 ${e.word}: ${did}${changed ? ` 원래 ${PROGS[key][e.at]}이던 칸이 데이터로 덮여 다른 명령이 됐습니다.` : e.op === 3 && e.addr < n ? " 명령이 있던 칸이 바뀌었습니다." : ""}`;
    fr.push({ label: "명령 하나 실행", html: view(e.m, e.acc, e) + (e.op ? "" : score(`9번 칸의 결과 <b>${e.m[9]}</b>`)), text });
  });
  return fr;
}

// 4. 병목. 명령 넷짜리 반복문을 두 바퀴 돈다. 한 칸에 버스마다 한 번씩만 옮길 수 있다
const LOOP4 = [{ name: "읽기 a", data: "a" }, { name: "읽기 b", data: "b" }, { name: "더하기" }, { name: "쓰기 c", data: "c" }];
const TURNS = 2;
function schedule(kind, loop = LOOP4, turns = TURNS) {
  const list = Array.from({ length: turns }, () => loop.map((x, i) => ({ ...x, i }))).flat(), cache = new Set(), out = [];
  let next = 0, ready = null;
  while (next < list.length || ready !== null) {
    const busy = { code: false, data: false }, tick = { fetch: null, run: null, trips: 0, wait: false };
    // 버스가 하나면 어느 쪽이 쓰든 둘 다 바쁘다
    const use = (side, key) => {
      if (kind === "split" && cache.has(key)) return true;
      if (busy[side]) return false;
      busy[side] = true;
      if (kind !== "two") busy.code = busy.data = true;
      cache.add(key);
      tick.trips++;
      return true;
    };
    if (ready !== null) { tick.run = ready; if (list[ready].data) use("data", "d" + list[ready].data); ready = null; }
    if (next < list.length) { if (use("code", "i" + list[next].i)) { tick.fetch = next; ready = next++; } else tick.wait = true; }
    out.push(tick);
  }
  return { list, out };
}
function jamFrames(kind) {
  const { list, out } = schedule(kind), per = LOOP4.length;
  const num = (k) => (k % per) + 1;
  const parts = (t) => [t.run === null ? "" : list[t.run].data ? `데이터 ${list[t.run].data}` : "계산", t.fetch === null ? "" : `명령 ${num(t.fetch)}`].filter(Boolean);
  const view = (n) => group("시간 → · 한 칸에 한 일", cells(out.slice(0, n).map((t, i) => cell(parts(t).join(" + "), i === n - 1 ? "on" : parts(t).length > 1 ? "good" : "", i + 1)).concat(n ? [] : [cell("·", "empty")])));
  const trips = (n) => out.slice(0, n).reduce((a, t) => a + t.trips, 0);
  const turn = out.findIndex((t) => t.run === per - 1) + 1;
  const intro = { one: "명령도 데이터도 같은 버스 하나로 오갑니다. 명령 넷(읽기 a · 읽기 b · 더하기 · 쓰기 c)을 두 바퀴 돕니다.", two: "명령이 오가는 버스와 데이터가 오가는 버스를 따로 뒀습니다. 같은 명령 넷을 두 바퀴 돕니다.", split: "메모리로 가는 버스는 하나지만, CPU 안에 명령 캐시와 데이터 캐시를 따로 뒀습니다. 같은 명령 넷을 두 바퀴 돕니다." }[kind];
  const fr = [{ html: view(0), text: intro }];
  [1, 2, 3, 4, turn, out.length].forEach((n) => {
    const t = out[n - 1], end = n === out.length;
    let text = `${n}번 칸: ${parts(t).map((p) => (p === "계산" ? "더하기를 계산하고" : p.startsWith("명령") ? `${p}번을 꺼냅니다` : `${josa(p, "을", "를")} 옮기고`)).join(", ")}`.replace(/옮기고$/, "옮깁니다").replace(/계산하고$/, "계산합니다") + ".";
    if (t.wait) text += " 버스가 바빠서 다음 명령은 꺼내지 못합니다.";
    if (n === turn) text = `첫 바퀴가 ${turn}칸 만에 끝났습니다.` + (kind === "split" ? " 처음 보는 것은 메모리에서 가져와야 하니 버스 하나일 때와 같은 시간이 걸렸고, 이제 캐시에 다 있습니다." : "");
    if (end) text = { one: "명령을 꺼내는 일과 데이터를 옮기는 일이 버스 하나를 번갈아 씁니다. CPU가 더 빨라져도 이 줄은 줄지 않습니다.", two: "앞 명령의 데이터를 옮기는 동안 다음 명령을 꺼내, 거의 매 칸 두 가지 일을 합니다.", split: "둘째 바퀴는 메모리에 가지 않고 두 캐시에서 동시에 꺼냈습니다. 메모리는 하나인데 버스가 둘인 것처럼 움직입니다." }[kind];
    fr.push({ label: end ? "둘째 바퀴" : n === turn ? "첫 바퀴 끝까지" : "한 칸 지나기", html: view(n) + (end ? score(`걸린 시간 <b>${n}칸</b> · 메모리에 다녀온 횟수 ${trips(n)}번`) : ""), text });
  });
  return fr;
}

// 5. 장치의 데이터를 메모리로 옮기기. CPU 가 직접 나르거나 DMA 에 맡긴다
const WORDS = 4, NTH = ["", "첫", "두", "세", "네"];
function haul(kind, n = WORDS) {
  if (kind === "cpu") return Array.from({ length: n }, (_, i) => [{ cpu: "나르기", bus: `장치 → CPU`, got: i }, { cpu: "나르기", bus: `CPU → 메모리`, got: i + 1 }]).flat();
  return [{ cpu: "맡기기", bus: "CPU → DMA", got: 0 }, ...Array.from({ length: n }, (_, i) => ({ cpu: "자기 일", bus: "장치 → 메모리", got: i + 1 })), { cpu: "마무리", bus: null, got: n }];
}
function haulFrames(kind) {
  const r = haul(kind), stops = kind === "cpu" ? [1, 2, 4, 6, 8] : [1, 2, 3, 5, 6];
  const view = (n) => group("장치에서 메모리로 온 데이터", cells(Array.from({ length: WORDS }, (_, i) => cell(n && i < r[n - 1].got ? i + 1 : "·", n && i < r[n - 1].got ? "good" : "empty"))))
    + group("CPU가 한 일", cells(n ? r.slice(0, n).map((x, i) => cell(x.cpu, x.cpu === "자기 일" ? "good" : "bad", i + 1)) : [cell("·", "empty")]))
    + group("버스로 오간 것", cells(n ? r.slice(0, n).map((x, i) => (x.bus ? cell(x.bus, "", i + 1) : cell("쉼", "empty", i + 1))) : [cell("·", "empty")]));
  const count = (f) => r.filter(f).length;
  const fr = [{ html: view(0), text: `장치에 온 데이터 ${WORDS}개를 메모리로 옮겨야 합니다. ${kind === "cpu" ? "CPU가 직접 하나씩 나릅니다." : "옮기는 일만 하는 부품인 DMA 컨트롤러에 맡깁니다."}` }];
  stops.forEach((n, k) => {
    const x = r[n - 1], end = k === stops.length - 1;
    const text = kind === "cpu"
      ? n === 1 ? "CPU가 장치에서 첫 데이터를 읽어 옵니다." : n === 2 ? "그 값을 다시 메모리에 씁니다. 데이터 하나에 버스를 두 번 썼습니다." : end ? "네 개를 다 옮기는 동안 CPU는 다른 일을 하나도 못 했습니다." : `${NTH[x.got]} 번째 데이터도 같은 방법으로 옮겼습니다.`
      : n === 1 ? "CPU가 DMA에게 어디에서 어디로 몇 개를 옮길지 알려 줍니다." : end ? "DMA가 인터럽트로 다 옮겼다고 알리고, CPU가 마무리합니다." : n === 2 ? "DMA가 첫 데이터를 장치에서 메모리로 바로 옮깁니다. 그동안 CPU는 자기 일을 합니다." : `${NTH[x.got]} 번째 데이터까지 왔습니다. 데이터 하나에 버스를 한 번만 씁니다.`;
    fr.push({ label: kind === "dma" && n === 1 ? "DMA에 맡기기" : end && kind === "dma" ? "인터럽트 받기" : "이어서", html: view(n) + (end ? score(`CPU가 옮기는 데 쓴 칸 <b>${count((y) => y.cpu !== "자기 일")}</b> · 자기 일을 한 칸 <b>${count((y) => y.cpu === "자기 일")}</b> · 버스를 쓴 횟수 ${count((y) => y.bus)}번`) : ""), text });
  });
  return fr;
}

const VON_NEUMANN = [
{ name: "컴퓨터의 부품",
  head: "읽고, 계산하고, 쓴다",
  sub: "부엌에 비유하면 CPU는 요리사, 메모리는 조리대, SSD는 창고입니다. 재료는 창고에서 조리대로 꺼내 놓아야 요리할 수 있습니다.",
  show: () => choose([["5 + 3 계산하기", "calc"], ["저장하지 않고 끄면", "off"], ["저장하고 끄면", "save"]], (k) => play(partFrames(k))),
  items: [
    ["하드웨어 네 가지", `<ul><li><b>CPU</b> — 명령을 해석하는 제어장치, 계산하는 ALU, 값을 잠깐 두는 레지스터로 이루어집니다.</li><li><b>주기억장치</b> — 실행 중인 프로그램과 데이터가 있는 메모리(RAM)입니다.</li><li><b>보조기억장치</b> — SSD나 하드디스크. 느리지만 전원을 꺼도 남습니다.</li><li><b>입출력장치</b> — 키보드, 화면, 네트워크 카드처럼 바깥과 주고받는 장치입니다.</li></ul>`],
    ["소프트웨어 두 가지", `<p><b>시스템 소프트웨어</b>는 운영체제나 컴파일러처럼 다른 프로그램이 돌아가게 해 주는 것이고, <b>응용 소프트웨어</b>는 브라우저나 계산기처럼 사용자가 직접 쓰는 것입니다.</p>`],
    ["RAM과 ROM", `<p>RAM은 전원이 꺼지면 내용이 사라집니다. 그래서 켜자마자 실행할 첫 프로그램은 전원이 없어도 남는 메모리(ROM이나 플래시)에 넣어 둡니다. 이 프로그램이 운영체제를 메모리로 올립니다.</p>`],
  ],
  sum: "프로그램과 데이터는 메모리에 올라와야 CPU가 쓸 수 있고, 전원을 꺼도 남기려면 보조기억장치에 저장해야 한다" },

{ name: "버스 세 가닥",
  head: "어디를, 어떻게, 무엇을",
  sub: "부품들은 버스라는 공용 통로로 이어져 있습니다. 택배에 주소와 요청 사항과 물건이 따로 있듯이, 버스도 세 가지로 나뉩니다.",
  show: () => choose([["메모리 읽기", "read"], ["메모리 쓰기", "write"], ["키보드 읽기", "key"], ["화면에 쓰기", "screen"]], (k) => play(busFrames(k))),
  items: [
    ["세 가지 버스", `<table><tr><th>버스</th><th>싣는 것</th><th>방향</th></tr><tr><td>주소</td><td>몇 번 자리인지</td><td>CPU에서 나감</td></tr><tr><td>제어</td><td>읽기 · 쓰기 · 인터럽트 같은 신호</td><td>양쪽</td></tr><tr><td>데이터</td><td>오가는 값</td><td>양쪽</td></tr></table>`],
    ["주소 버스의 폭", `<p>주소를 싣는 선이 n개면 2ⁿ개의 자리를 가리킬 수 있습니다. 자리 하나가 1바이트일 때 32개면 4GiB가 한계입니다. 데이터 버스의 폭은 한 번에 옮기는 양을 정합니다.</p>`],
    ["장치도 주소로", `<p>키보드나 네트워크 카드의 칸에 메모리처럼 주소를 붙여 두고, 메모리를 읽고 쓰는 명령으로 다루는 방식을 메모리 맵 입출력이라고 합니다. 입출력 전용 명령을 따로 두는 방식도 있습니다.</p>`],
    ["요즘 컴퓨터는", `<p>모든 부품이 선 한 묶음을 나눠 쓰는 구조는 부품이 늘수록 느려집니다. 그래서 지금은 메모리 전용 통로와 PCIe처럼 장치마다 따로 이어진 통로를 씁니다. 주소 · 데이터 · 제어 신호를 주고받는다는 생각은 같습니다.</p>`],
  ],
  sum: "주소 버스는 어디를, 제어 버스는 읽을지 쓸지를, 데이터 버스는 값을 나른다" },

{ name: "프로그램도 숫자",
  head: "숫자를 바꾸면 다른 기계가 된다",
  sub: "초기의 컴퓨터는 다른 일을 시키려면 전선을 다시 꽂아야 했습니다. 폰 노이만 구조는 할 일도 숫자로 적어 데이터와 같은 메모리에 넣습니다.",
  show: () => choose([["더하기 프로그램", "add"], ["숫자 하나만 바꾸면", "sub"], ["명령을 덮어쓰면", "over"]], (k) => play(storeFrames(k))),
  items: [
    ["프로그램 내장 방식", `<p>할 일을 적은 명령을 데이터 옆에 나란히 저장해 두고, 차례로 꺼내 실행하는 구조입니다. 1945년 존 폰 노이만의 보고서로 널리 알려져 그의 이름이 붙었습니다. 프로그램만 바꾸면 같은 기계로 다른 일을 할 수 있습니다.</p>`],
    ["명령과 데이터의 구분", `<p>메모리의 칸에는 명령인지 데이터인지 적혀 있지 않습니다. CPU가 명령으로 꺼내면 명령이고, 값으로 읽으면 데이터입니다. 컴파일러가 프로그램을 데이터처럼 만들어 낼 수 있는 것도 이 덕분입니다.</p>`],
    ["덮어쓰기를 막는 방법", `<p>공격자가 데이터 자리에 명령을 넣고 실행시키는 공격이 가능해집니다. 그래서 지금의 운영체제는 코드가 있는 페이지는 쓰지 못하게, 데이터가 있는 페이지는 실행하지 못하게(NX) 표시해 둡니다.</p>`],
    ["자바의 JIT", `<p>JVM은 자주 실행되는 메서드를 기계어로 번역해 메모리에 쓴 다음, 그 자리를 실행합니다. 실행 중에 만든 데이터가 명령이 되는 예입니다.</p>`],
  ],
  sum: "명령도 데이터도 같은 메모리에 있는 숫자라서, 숫자만 바꾸면 같은 기계가 다른 일을 한다" },

{ name: "하나뿐인 길",
  head: "CPU가 빨라져도 길이 하나면 막힌다",
  sub: "명령도 데이터도 같은 메모리에 있으니 같은 길로 오가야 합니다. 이 길이 막히는 것을 폰 노이만 병목이라고 합니다.",
  show: () => choose([["버스 하나", "one"], ["버스 둘 · 하버드", "two"], ["캐시만 둘로", "split"]], (k) => play(jamFrames(k))),
  items: [
    ["폰 노이만 병목", `<p>CPU와 메모리 사이의 통로가 좁고 느려서, CPU가 계산할 수 있는데도 명령이나 데이터가 오기를 기다리는 현상입니다. CPU가 메모리보다 훨씬 빨라지면서 더 두드러졌습니다.</p>`],
    ["하버드 구조", `<p>명령 메모리와 데이터 메모리를 나누고 통로도 따로 둡니다. 동시에 꺼낼 수 있지만 메모리를 나눠 써야 해서 한쪽이 남아도 다른 쪽이 쓰지 못합니다. 작은 마이크로컨트롤러에서 많이 씁니다.</p>`],
    ["지금의 CPU", `<p>바깥에서 보면 메모리가 하나인 폰 노이만 구조이고, 안에서는 L1 캐시를 명령용과 데이터용으로 나눕니다. 두 구조의 장점을 섞은 것이라 수정된 하버드 구조라고도 합니다.</p>`],
    ["이 그림의 약속", `<p>메모리에 한 번 다녀오는 데 한 칸이 걸린다고 단순하게 셌습니다. 실제로는 메모리에 다녀오는 시간이 캐시보다 수십 배 이상 길어서 차이가 더 큽니다.</p>`],
  ],
  sum: "명령과 데이터가 길 하나를 나눠 써서 생기는 기다림이 병목이고, 지금은 캐시를 나눠 줄인다" },

{ name: "CPU를 안 거치고",
  head: "짐 나르기는 다른 부품에 맡긴다",
  sub: "네트워크나 디스크에서 온 데이터도 메모리에 들어가야 쓸 수 있습니다. 이 많은 데이터를 CPU가 하나씩 나르면 계산할 시간이 없습니다.",
  show: () => choose([["CPU가 직접", "cpu"], ["DMA에 맡기기", "dma"]], (k) => play(haulFrames(k))),
  items: [
    ["DMA", `<p>Direct Memory Access. 장치가 CPU를 거치지 않고 메모리에 직접 읽고 쓰는 방식입니다. CPU는 처음에 맡기고 끝났다는 인터럽트만 받습니다. SSD와 네트워크 카드가 이렇게 움직입니다.</p>`],
    ["버스는 여전히 나눠 쓴다", `<p>DMA가 메모리를 쓰는 동안 CPU도 메모리에 가려면 차례를 기다려야 합니다. CPU는 캐시에 있는 것으로 일하면서 이 시간을 줄입니다. 이때는 주소를 CPU가 아니라 장치 쪽이 싣습니다.</p>`],
    ["복사를 줄이는 서버", `<p>파일을 네트워크로 보낼 때 프로그램의 메모리를 거치지 않고 보내는 <code>sendfile</code>이 DMA를 활용합니다. 자바에서는 <code>FileChannel.transferTo</code>가 이 기능을 쓰고, 카프카도 암호화(TLS)를 쓰지 않을 때 이 방법으로 메시지를 보냅니다.</p>`],
  ],
  sum: "DMA는 장치와 메모리 사이의 짐을 대신 날라, CPU가 시작과 끝만 챙기게 해 준다" },
];
