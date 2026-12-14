// 작은 캐시를 실제로 흉내 낸다. 화면의 히트 · 미스는 적어 둔 값이 아니라 전부 여기서 나온 결과다
// sets 자리 수 · ways 한 자리에 들어가는 개수 · block 한 번에 가져오는 개수. 자리가 차면 가장 오래 안 쓴 것을 내보낸다(LRU)
function simulate(seq, { sets, ways, block = 1 }) {
  const table = Array.from({ length: sets }, () => []);
  const full = [], seen = new Set(); // full 은 자리 규칙이 없는 같은 크기 캐시. 미스의 이유를 가르는 기준이다
  const touch = (list, line, max) => {
    const at = list.indexOf(line), hit = at >= 0;
    if (hit) list.splice(at, 1);
    const out = !hit && list.length === max ? list.shift() : null;
    list.push(line);
    return { hit, out };
  };
  return seq.map((addr) => {
    const line = Math.floor(addr / block), set = line % sets;
    const fits = touch(full, line, sets * ways).hit;
    const { hit, out } = touch(table[set], line, ways);
    const why = hit ? "" : !seen.has(line) ? "cold" : fits ? "conflict" : "capacity";
    seen.add(line);
    return { addr, line, set, hit, out, why, table: table.map((x) => [...x]) };
  });
}

const bin = (n, w) => n.toString(2).padStart(w, "0");
const hits = (steps) => steps.filter((x) => x.hit).length;
const WHY = { cold: "처음 읽어서", conflict: "자리가 겹쳐서", capacity: "공간이 모자라서" };

// 읽는 순서. 지나온 칸은 찾았는지 못 찾았는지를 색으로 남긴다
const order = (seq, steps, n, name = (x) => x) => `<div class="cells" aria-label="읽는 순서">${seq.map((x, i) =>
  `<span class="cell ${i >= n ? "" : steps[i].hit ? "good" : "bad"}">${name(x)}<small>${i >= n ? "·" : steps[i].hit ? "히트" : "미스"}</small></span>`).join("")}</div>`;

// 캐시 안. 새로 들어온 칸은 주황, 찾은 칸은 초록
function boxes(step, sets, ways, label, name) {
  return `<div class="groups">${Array.from({ length: sets }, (_, s) => {
    const list = step ? step.table[s] : [];
    return `<div class="group"><span class="label">${label(s)}</span><div class="cells">${Array.from({ length: ways }, (_, w) => {
      if (list[w] === undefined) return `<span class="cell empty">빔</span>`;
      const now = step.set === s && list[w] === step.line;
      return `<span class="cell ${now ? (step.hit ? "good" : "bad") : ""}">${name(list[w])}</span>`;
    }).join("")}</div></div>`;
  }).join("")}</div>`;
}

// 1. 왜 필요할까 — 히트 1ns, 미스는 1ns 로 찾아본 뒤 램에서 100ns
const BOOKS = ["A", "B", "A", "A", "B", "A"];
const HIT = 1, RAM = 100;
function whyFrames(use) {
  const ids = BOOKS.map((x) => BOOKS.indexOf(x)), steps = simulate(ids, { sets: 1, ways: 2 });
  const cost = (i) => (use ? HIT + (steps[i].hit ? 0 : RAM) : RAM);
  let sum = 0;
  return [-1, ...BOOKS.keys()].map((i) => {
    if (i >= 0) sum += cost(i);
    const seq = `<div class="cells">${BOOKS.map((x, k) => `<span class="cell ${k > i ? "" : use && steps[k].hit ? "good" : "bad"}">${x}<small>${k > i ? "·" : cost(k) + "ns"}</small></span>`).join("")}</div>`;
    const box = use ? boxes(steps[i], 1, 2, () => "캐시", (x) => BOOKS[x]) : "";
    return {
      label: i >= 0 ? `${BOOKS[i]} 읽기` : "",
      html: `${seq}${box}<div class="score">지금까지 걸린 시간 <b>${sum}ns</b></div>`,
      text: i < 0 ? "CPU가 A, B, A, A, B, A 순서로 값을 읽습니다. 검은 버튼을 눌러 보세요."
        : !use ? "캐시가 없으면 방금 읽은 값도 매번 멀리 있는 램까지 다시 가서 가져옵니다."
        : steps[i].hit ? `${BOOKS[i]}는 조금 전에 가져와 캐시에 있습니다. 램까지 가지 않았습니다. 이것이 히트입니다.`
        : `${BOOKS[i]}는 캐시에 없습니다. 램에서 가져오면서 복사본을 캐시에 남깁니다. 이것이 미스입니다.`,
    };
  });
}

// 2. 옆 데이터도 같이 — 4×4 표, 한 번에 4칸, 캐시에는 두 덩어리만 들어간다
const ROWS = Array.from({ length: 16 }, (_, i) => i);
const COLS = ROWS.map((i) => (i % 4) * 4 + Math.floor(i / 4));
function lineFrames(seq) {
  const steps = simulate(seq, { sets: 1, ways: 2, block: 4 });
  return [-1, ...seq.keys()].map((i) => {
    const now = steps[i], have = now ? now.table[0] : [];
    const grid = `<div class="four">${ROWS.map((a) => `<span class="cell ${now && a === now.addr ? (now.hit ? "good" : "bad") : have.includes(a >> 2) ? "on" : ""}">${a}</span>`).join("")}</div>`;
    const done = steps.slice(0, i + 1);
    return {
      label: i >= 0 ? `${seq[i]}번 칸 읽기` : "",
      html: `${grid}<div class="score">파란 칸 = 지금 캐시에 있는 칸 · 히트 <b>${hits(done)}</b> · 미스 <b>${done.length - hits(done)}</b></div>`,
      text: !now ? "0번부터 15번까지 메모리에 한 줄로 붙어 있는 값입니다. 캐시는 4칸짜리 덩어리 두 개만 담을 수 있습니다."
        : now.hit ? `${now.addr}번은 아까 옆 칸과 함께 들어와 있었습니다. 히트입니다.`
        : `${now.addr}번이 없어서 ${now.line * 4}~${now.line * 4 + 3}번을 한꺼번에 가져왔습니다.${now.out === null ? "" : `\n자리가 없어 가장 오래 안 쓴 ${now.out * 4}~${now.out * 4 + 3}번을 내보냈습니다.`}`,
    };
  });
}

// 3. 정해진 자리 — 메모리 32칸, 캐시 8칸. 사람이 직접 주소를 고른다
function directPlay() {
  let seq = [];
  stage.innerHTML = `<div id="scene"></div>`;
  button("처음부터", () => { seq = []; draw(); });
  function draw() {
    const steps = simulate(seq, { sets: 8, ways: 1 }), now = steps[steps.length - 1];
    const addr = (a) => `<span><span class="tag">${bin(a >> 3, 2)}</span><span class="idx">${bin(a & 7, 3)}</span></span>`;
    $("#scene").innerHTML = `<span class="label">메모리 32칸 — 눌러서 읽기</span>
      <div class="eight">${Array.from({ length: 32 }, (_, a) => `<button class="cell ${now && now.addr === a ? "on" : ""}" data-a="${a}" aria-label="메모리 ${a}번 읽기">${addr(a)}</button>`).join("")}</div>
      <span class="label">캐시 8칸 — 같은 세로줄이 같은 자리</span>
      <div class="eight">${Array.from({ length: 8 }, (_, s) => {
        const a = now && now.table[s][0], cls = now && now.set === s ? (now.hit ? "good" : "bad") : "";
        return a === undefined || !now ? `<span class="cell empty"><span class="idx">${bin(s, 3)}</span><small>빔</small></span>`
          : `<span class="cell ${cls}"><span class="idx">${bin(s, 3)}</span><small class="tag">${bin(a >> 3, 2)}</small></span>`;
      }).join("")}</div>
      <div class="score">히트 <b>${hits(steps)}</b> · 미스 <b>${steps.length - hits(steps)}</b></div>`;
    document.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => {
      seq.push(Number(b.dataset.a));
      draw();
      $(`[data-a="${b.dataset.a}"]`).focus({ preventScroll: true });
    }));
    say(!now ? "메모리 칸을 하나 눌러 보세요. 그다음 같은 세로줄의 다른 칸을 눌러 보세요."
      : now.hit ? `${bin(now.set, 3)} 자리의 이름표가 ${bin(now.addr >> 3, 2)}로 같습니다. 찾던 값이 맞습니다. 히트!`
      : now.out === null ? `${bin(now.set, 3)} 자리가 비어 있습니다. 값을 가져와 이름표 ${bin(now.addr >> 3, 2)}를 붙여 둡니다.`
      : `${bin(now.set, 3)} 자리에는 이름표 ${bin(now.out >> 3, 2)}가 있었습니다. 찾던 값이 아니라서 내보내고 새로 넣습니다.\n다른 자리가 비어 있어도 쓸 수 없습니다.`);
  }
  draw();
}

// 4. 자리 넓히기 — 캐시 크기는 8칸으로 같고 자리 규칙만 다르다
const CLASH = [0, 8, 0, 8, 16, 0, 8, 16];
const KINDS = { direct: { sets: 8, ways: 1 }, two: { sets: 4, ways: 2 }, full: { sets: 1, ways: 8 } };
function wayFrames(kind) {
  const { sets, ways } = KINDS[kind], steps = simulate(CLASH, KINDS[kind]);
  return [-1, ...CLASH.keys()].map((i) => {
    const now = steps[i];
    return {
      label: i >= 0 ? `${CLASH[i]}번 읽기` : "",
      html: order(CLASH, steps, i + 1) + boxes(now, sets, ways, (s) => (sets === 1 ? "아무 데나" : `${s}번 자리`), (x) => x)
        + `<div class="score">히트 <b>${hits(steps.slice(0, i + 1))}</b> · 찾을 때 비교하는 칸 <b>${ways}</b>개</div>`,
      text: !now ? "세 방식 모두 8칸짜리 캐시입니다. 0번, 8번, 16번을 같은 순서로 읽어 히트 수를 비교해 보세요."
        : now.hit ? `${now.addr}번이 아직 남아 있습니다. 히트입니다.`
        : now.out === null ? `${now.addr}번을 빈칸에 넣었습니다.`
        : `들어갈 칸이 없어 ${now.out}번을 내보내고 ${now.addr}번을 넣었습니다.`,
    };
  });
}

// 5. 놓치는 이유 3가지
const MISS = {
  cold: { seq: [0, 1, 2, 3, 0, 1], sets: 4, ways: 1, start: "처음 읽는 값은 캐시에 있을 수가 없습니다." },
  conflict: { seq: [0, 4, 0, 4, 0, 4], sets: 4, ways: 1, start: "캐시는 4칸이고 쓰는 값은 0번과 4번 둘뿐입니다. 그런데 둘의 자리가 같습니다." },
  capacity: { seq: [0, 1, 2, 3, 4, 0, 1, 2], sets: 1, ways: 4, start: "아무 자리에나 넣을 수 있지만 캐시는 4칸이고, 돌아가며 쓰는 값은 5개입니다." },
};
function missFrames(key) {
  const m = MISS[key], steps = simulate(m.seq, m);
  return [-1, ...m.seq.keys()].map((i) => {
    const now = steps[i];
    return {
      label: i >= 0 ? `${m.seq[i]}번 읽기` : "",
      html: order(m.seq, steps, i + 1) + boxes(now, m.sets, m.ways, (s) => (m.sets === 1 ? "아무 데나" : `${s}번 자리`), (x) => x),
      text: !now ? m.start
        : now.hit ? `${now.addr}번은 캐시에 있습니다. 히트입니다.`
        : `미스 — ${WHY[now.why]}. ${now.why === "cold" ? "한 번도 읽은 적이 없습니다."
          : now.why === "conflict" ? "빈칸이 있는데도 같은 자리의 값에 밀려나 있었습니다."
          : "캐시가 꽉 차서 밀려나 있었습니다."}`,
    };
  });
}

// 6. 코어가 둘이면 — 각 코어의 캐시에 그 덩어리가 유효하게 있는지만 따진다
function coreFrames(far) {
  const names = ["[0]", far ? "[8]" : "[1]"], ok = [false, false];
  const draw = (who, hit) => `<div class="groups">${[0, 1].map((c) => `<div class="group"><span class="label">코어 ${c + 1}의 캐시 — ${names[c]}만 씀</span><div class="cells">
    ${!ok[c] ? `<span class="cell empty">${who === null ? "빔" : "못 쓰는 복사본"}</span>`
      : (far ? [names[c], "옆 7개"] : ["[0]", "[1]"]).map((x) => `<span class="cell ${c === who ? (hit ? "good" : "bad") : ""}">${x}</span>`).join("")}</div></div>`).join("")}</div>`;
  let wait = 0;
  const frames = [{ html: draw(null) + `<div class="score">덩어리를 새로 가져온 횟수 <b>0</b></div>`,
    text: far ? "이번에는 [0]과 [8]입니다. 8바이트짜리 값 8개, 즉 64바이트 떨어져 있어 서로 다른 덩어리입니다." : "코어 1은 [0]만, 코어 2는 [1]만 늘립니다. 서로 다른 값인데 같은 64바이트 덩어리 안에 있습니다." }];
  for (let i = 0; i < 6; i++) {
    const me = i % 2, hit = ok[me];
    if (!hit) wait++;
    ok[me] = true;
    if (!far) ok[1 - me] = false;
    frames.push({ label: `코어 ${me + 1}이 ${names[me]} 늘리기`,
      html: draw(me, hit) + `<div class="score">덩어리를 새로 가져온 횟수 <b>${wait}</b></div>`,
      text: hit ? `덩어리가 그대로 남아 있어 바로 고쳤습니다.`
        : far ? "처음이라 한 번 가져왔습니다. 상대 코어의 덩어리는 건드리지 않습니다."
        : `덩어리를 가져와 고쳤습니다. 그 순간 상대 코어의 복사본은 '못 씀' 표시가 됩니다.${i > 1 ? "\n내 값은 아무도 안 건드렸는데 또 가져와야 했습니다." : ""}` });
  }
  return frames;
}

// 7. 면접 질문
const QUIZ = [
  ["캐시 메모리가 무엇이고 왜 필요한가요?", "CPU와 램의 속도 차이를 줄이려고 둘 사이에 두는 작고 빠른 메모리입니다. 곧 다시 쓸 것 같은 데이터의 복사본을 담아 두어, 느린 램까지 가는 횟수를 줄입니다."],
  ["캐시는 곧 쓸 데이터를 어떻게 맞히나요?", "참조 지역성에 기댑니다. 방금 쓴 것을 곧 다시 쓰는 시간 지역성, 방금 쓴 것의 옆을 곧 쓰는 공간 지역성이 있습니다. 공간 지역성을 살리려고 값 하나가 아니라 덩어리째 가져옵니다."],
  ["캐시 미스의 종류를 설명해 주세요.", "처음 읽어서 나는 cold miss, 자리가 겹쳐서 나는 conflict miss, 공간이 모자라서 나는 capacity miss가 있습니다."],
  ["Direct mapped와 set associative는 무엇이 다른가요?", "Direct mapped는 주소마다 들어갈 칸이 하나로 정해져 있어 빠르고 단순하지만 겹치면 서로 밀어냅니다. Set associative는 정해진 자리 안에 칸을 여러 개 두어 충돌을 줄이는 대신, 찾을 때 여러 칸을 비교합니다."],
  ["둘 다 O(n)인데 배열 순회가 연결 리스트보다 빠른 이유는요?", "배열은 값이 붙어 있어 덩어리 하나를 가져오면 다음 값까지 들어옵니다. 연결 리스트는 노드가 흩어져 있어 다음 노드로 갈 때마다 미스가 나기 쉽습니다. Big-O는 횟수만 세고 메모리를 읽는 시간 차이는 보지 않습니다."],
  ["거짓 공유(false sharing)가 무엇인가요?", "서로 다른 변수를 쓰는 두 코어가, 그 변수들이 우연히 같은 덩어리에 있어 서로의 복사본을 계속 못 쓰게 만드는 현상입니다. 변수 사이를 덩어리 크기만큼 벌리면 사라집니다."],
];

const CACHE = [
{ name: "왜 필요할까",
  head: "자주 쓰는 것은 가까이에 둔다",
  sub: "도서관에서 책을 읽을 때, 볼 때마다 서가에 다녀오지 않고 책상 위에 올려 둡니다. 캐시 메모리는 CPU의 책상입니다.",
  show: () => choose([["캐시 없음", 0], ["캐시 있음", 1]], (use) => play(whyFrames(use))),
  items: [
    ["CPU는 기다리는 게 일이다", `<p>CPU가 간단한 계산 하나를 하는 데는 1ns(10억분의 1초)도 걸리지 않습니다. 그런데 램에서 값 하나를 가져오는 데는 그 <b>수십 배에서 백 배</b>가 걸립니다.</p><p>빠른 메모리를 크게 만들면 좋겠지만, 빠른 메모리(SRAM)는 비싸고 커질수록 느려집니다. 그래서 작고 빠른 것부터 크고 느린 것까지 <b>층</b>으로 쌓습니다. 이것을 <b>메모리 계층</b>이라고 합니다.</p>`],
    ["실제로 재 본 층마다의 속도", `<table><tr><th>층</th><th>크기</th><th>한 번 읽는 시간</th></tr><tr><td>L1 캐시</td><td>코어마다 48KB (데이터용)</td><td>약 1ns</td></tr><tr><td>L2 캐시</td><td>코어마다 1MB</td><td>약 3ns</td></tr><tr><td>L3 캐시</td><td>코어 6개가 함께 32MB</td><td>약 11ns부터</td></tr><tr><td>램</td><td>약 47GB</td><td>약 75~88ns</td></tr></table><p>2026년 11월에 제 PC(AMD Ryzen 5 9600X)에서 배열을 무작위 순서로 읽으며 잰 값입니다. 그림에서는 계산하기 쉽게 캐시 1ns, 램 100ns로 두었습니다.</p>`],
    ["L1은 왜 둘로 나뉘어 있을까", `<p>L1 캐시는 보통 <b>명령어용(I-Cache)</b>과 <b>데이터용(D-Cache)</b>으로 나뉩니다. CPU가 다음 명령어를 읽는 일과 데이터를 읽는 일을 동시에 할 수 있게 하려는 것입니다.</p><p>L3가 메인보드에 있다고 설명하는 자료도 있는데 아주 예전 이야기입니다. 요즘은 L1, L2, L3 모두 CPU 안에 있습니다.</p>`],
    ["히트율 몇 %가 속도를 가른다", `<p>캐시에서 찾은 비율을 <b>히트율</b>이라고 합니다.</p><pre>평균 시간 = 히트 시간 + 미스 비율 × 미스 때 더 드는 시간

히트율 90% → 1 + 0.10 × 100 = 11ns
히트율 99% → 1 + 0.01 × 100 =  2ns</pre><p>히트율은 9%p 차이인데 평균 시간은 5.5배 차이가 납니다. 미스가 워낙 비싸기 때문입니다.</p>`],
  ],
  sum: "캐시는 느린 메모리의 데이터 중 곧 다시 쓸 것 같은 것을 가까이에 복사해 둔 작고 빠른 메모리다" },

{ name: "옆 데이터도 같이",
  head: "하나를 달라고 하면 옆집까지 가져온다",
  sub: "캐시는 값 하나가 아니라 이웃까지 한 덩어리로 가져옵니다. 같은 16칸을 읽어도 읽는 순서에 따라 결과가 크게 달라집니다.",
  show: () => choose([["가로로 읽기", "row"], ["세로로 읽기", "col"]], (k) => play(lineFrames(k === "row" ? ROWS : COLS))),
  items: [
    ["캐시는 어떻게 곧 쓸 것을 맞힐까", `<p>캐시는 미래를 알 수 없습니다. 대신 프로그램이 대체로 이렇게 움직인다는 경향에 기댑니다. 이것을 <b>참조 지역성</b>이라고 합니다.</p><table><tr><th></th><th>뜻</th><th>예</th></tr><tr><td><b>시간 지역성</b></td><td>방금 쓴 것을 곧 다시 쓴다</td><td>반복문의 <code>i</code>, <code>sum</code></td></tr><tr><td><b>공간 지역성</b></td><td>방금 쓴 것의 옆을 곧 쓴다</td><td>배열을 앞에서부터 읽기</td></tr></table>`],
    ["덩어리의 이름은 캐시 라인", `<p>한 번에 가져오는 덩어리를 <b>캐시 라인</b>(또는 블록)이라고 하고, 요즘 PC의 CPU는 대개 <b>64바이트</b>입니다. 4바이트짜리 정수라면 16개가 한꺼번에 들어옵니다.</p><p>그래서 정수 1,024개를 앞에서부터 읽으면 미스는 1,024번이 아니라 1,024 ÷ 16 = <b>64번</b>쯤입니다. CPU가 다음 덩어리를 미리 가져오기도 해서 실제로는 더 적을 수 있습니다.</p>`],
    ["같은 덧셈인데 속도가 다르다", `<p>정수를 가로 4,096칸, 세로 4,096칸으로 늘어놓고 모두 더해 보았습니다. 덧셈 횟수는 똑같습니다.</p><table><tr><th>읽는 순서</th><th>걸린 시간</th></tr><tr><td>가로로 (붙어 있는 칸부터)</td><td>약 1~3ms</td></tr><tr><td>세로로 (한 줄씩 건너뛰며)</td><td>약 21ms</td></tr></table><p>세로로 읽으면 64바이트를 가져와 4바이트만 쓰고 다음 덩어리로 넘어갑니다. 위와 같은 PC에서 잰 값입니다.</p>`],
    ["Big-O가 같아도 속도는 다를 수 있다", `<p>Big-O는 <b>횟수</b>가 어떻게 늘어나는지만 봅니다. 한 번 읽는 데 1ns가 걸리는지 80ns가 걸리는지는 보지 않습니다.</p><p>배열과 연결 리스트를 처음부터 끝까지 읽는 것은 둘 다 O(n)이지만 보통 배열이 훨씬 빠릅니다. 배열은 값이 붙어 있고, 연결 리스트는 여기저기 흩어져 있기 때문입니다.</p>`],
  ],
  sum: "캐시는 덩어리째 가져온다. 붙어 있는 데이터를 차례로 읽으면 그 덕을 본다" },

{ name: "정해진 자리",
  head: "주소의 끝자리가 들어갈 자리를 정한다",
  sub: "메모리는 32칸인데 캐시는 8칸뿐입니다. 어디에 넣을지 정하는 가장 간단한 방법은 주소마다 자리를 못 박아 두는 것입니다. 메모리 칸을 직접 눌러 보세요.",
  show: directPlay,
  items: [
    ["주소를 둘로 나눠 읽는다", `<p>주소 5자리 중 뒤의 3자리가 <b class="idx">자리 번호(인덱스)</b>, 앞의 2자리가 <b class="tag">이름표(태그)</b>입니다.</p><pre>01010  →  태그 01 · 인덱스 010</pre><p>00010, 01010, 10010, 11010은 모두 010 자리로 갑니다. 지금 들어 있는 것이 넷 중 누구인지 알려고 이름표를 함께 적어 둡니다.</p>`],
    ["찾는 순서", `<ol><li>인덱스로 자리를 바로 찾아간다</li><li>그 자리의 이름표를 비교한다</li><li>같으면 히트, 다르거나 비어 있으면 미스</li></ol><p>비교를 한 번만 하면 되니 단순하고 빠릅니다. 이 방식을 <b>Direct Mapped</b>(직접 사상)라고 합니다.</p>`],
    ["약점 — 빈자리가 있어도 밀려난다", `<p>00000과 01000을 번갈아 눌러 보세요. 나머지 7칸이 텅 비어 있는데도 둘이 서로를 계속 밀어냅니다.</p><p>늘 오른쪽 주머니에만 휴대폰과 열쇠를 넣는 것과 같습니다. 왼쪽 주머니가 비어 있어도 하나를 넣으려면 다른 하나를 빼야 합니다.</p>`],
    ["실제 주소에는 한 조각이 더 있다", `<p>그림은 한 칸씩 가져온다고 단순하게 그렸습니다. 실제로는 덩어리(64바이트)로 가져오므로 주소의 맨 끝 6자리가 <b>덩어리 안에서 몇 번째 바이트인지(오프셋)</b>를 나타냅니다.</p><pre>태그 | 인덱스 | 오프셋</pre>`],
  ],
  sum: "인덱스로 자리를 찾고 태그로 맞는지 확인한다. 자리가 하나뿐이라 겹치면 밀려난다" },

{ name: "자리 넓히기",
  head: "한 자리에 여러 개를 넣게 하면 덜 밀려난다",
  sub: "캐시 크기는 똑같이 8칸입니다. 자리를 정하는 규칙만 바꿔서 같은 순서로 읽어 보세요.",
  show: () => choose([["자리마다 1칸", "direct"], ["자리마다 2칸", "two"], ["아무 데나", "full"]], (k) => play(wayFrames(k))),
  items: [
    ["세 가지 방식 비교", `<table><tr><th>방식</th><th>들어갈 수 있는 곳</th><th>그림의 히트</th><th>비교하는 칸</th></tr><tr><td><b>Direct Mapped</b></td><td>정해진 한 칸</td><td>8번 중 ${hits(simulate(CLASH, KINDS.direct))}번</td><td>1개</td></tr><tr><td><b>Set Associative</b></td><td>정해진 자리 안의 몇 칸</td><td>8번 중 ${hits(simulate(CLASH, KINDS.two))}번</td><td>자리마다 든 칸 수</td></tr><tr><td><b>Fully Associative</b></td><td>아무 데나</td><td>8번 중 ${hits(simulate(CLASH, KINDS.full))}번</td><td>전부</td></tr></table>`],
    ["그럼 늘 '아무 데나'가 좋지 않을까", `<p>찾을 때가 문제입니다. 어디에 있을지 모르니 <b>모든 칸의 이름표를 한꺼번에 비교</b>해야 합니다. 칸마다 비교 회로가 필요해서 비싸고 전기도 많이 씁니다.</p><p>그래서 CPU 캐시는 대부분 가운데인 <b>Set Associative</b>를 씁니다. 자리마다 8칸이면 8-way라고 부릅니다.</p>`],
    ["꽉 차면 누구를 내보낼까", `<p>그림은 <b>가장 오래 안 쓴 것</b>을 내보냅니다. 이것을 <b>LRU</b>(Least Recently Used)라고 합니다. 최근에 쓴 것을 곧 다시 쓴다는 시간 지역성을 믿는 방법입니다.</p><p>정확한 순서를 모두 기억하려면 회로가 복잡해져서, 실제 CPU는 LRU를 단순하게 흉내 낸 방법을 많이 씁니다.</p>`],
  ],
  sum: "자리를 넓히면 충돌은 줄고 비교는 늘어난다. 실제 CPU는 그 중간을 고른다" },

{ name: "놓치는 이유 3가지",
  head: "미스에도 종류가 있다",
  sub: "못 찾았다는 결과는 같아도 이유가 다르면 고치는 방법도 다릅니다. 상황을 하나씩 골라 보세요.",
  show: () => choose([["처음 읽어서", "cold"], ["자리가 겹쳐서", "conflict"], ["공간이 모자라서", "capacity"]], (k) => play(missFrames(k))),
  items: [
    ["이유마다 줄이는 방법", `<table><tr><th>종류</th><th>이유</th><th>줄이려면</th></tr><tr><td><b>Cold miss</b></td><td>처음 읽는 데이터</td><td>덩어리를 크게, 또는 미리 가져오기</td></tr><tr><td><b>Conflict miss</b></td><td>자리가 겹침</td><td>자리마다 칸을 늘리기</td></tr><tr><td><b>Capacity miss</b></td><td>공간이 모자람</td><td>캐시를 키우거나, 한 번에 쓰는 데이터를 줄이기</td></tr></table>`],
    ["겹친 것인지 모자란 것인지 구별하는 법", `<p>크기는 같고 <b>아무 데나 넣을 수 있는 캐시</b>였다면 어땠을지 생각해 봅니다.</p><ul><li>그래도 미스였다 → 공간이 모자란 것 (capacity)</li><li>그랬다면 히트였다 → 자리 규칙 때문에 밀려난 것 (conflict)</li></ul><p>이 페이지도 같은 방법으로 이유를 계산합니다.</p>`],
    ["캐시를 무작정 키우면 안 될까", `<p>캐시가 커지면 찾는 데 시간이 더 걸리고 전기도 더 씁니다. 가장 자주 쓰는 L1이 느려지면 모든 것이 느려집니다.</p><p>그래서 L1 하나를 키우는 대신 L2, L3를 뒤에 두어 나눠 맡깁니다.</p>`],
  ],
  sum: "처음이라서, 자리가 겹쳐서, 공간이 모자라서. 이유를 알아야 줄일 수 있다" },

{ name: "코어가 둘이면",
  head: "서로 다른 값을 쓰는데 왜 느려질까",
  sub: "요즘 CPU는 코어마다 자기 캐시가 있습니다. 두 코어가 각자 다른 값을 고치는데도 서로 방해하는 일이 생깁니다. 두 경우를 비교해 보세요.",
  show: () => choose([["붙어 있는 두 값", 0], ["떨어져 있는 두 값", 1]], (far) => play(coreFrames(far))),
  items: [
    ["복사본이 여러 개면 맞춰야 한다", `<p>같은 데이터가 코어 1의 캐시와 코어 2의 캐시에 함께 있을 수 있습니다. 한쪽이 값을 바꾸면 다른 쪽 복사본은 옛날 값이 됩니다. 이것을 맞추는 일을 <b>캐시 일관성</b>(cache coherence)이라고 합니다.</p><p>대개 상대의 복사본을 고쳐 주는 것이 아니라 <b>못 쓰게 표시(무효화)</b>합니다. 상대는 다음에 쓸 때 다시 가져와야 합니다.</p>`],
    ["거짓 공유 — 같이 쓰지 않는데 같이 쓰는 것처럼", `<p>무효화는 값 하나가 아니라 <b>덩어리(캐시 라인) 단위</b>로 일어납니다. 그래서 서로 다른 값이라도 같은 덩어리에 있으면 계속 방해합니다. 이것을 <b>거짓 공유</b>(false sharing)라고 합니다.</p>`],
    ["직접 재 보았습니다", `<p>8바이트 정수 배열에서 두 스레드가 각자 자기 칸을 1억 번씩 늘리게 했습니다.</p><table><tr><th>상황</th><th>걸린 시간</th></tr><tr><td>혼자 [0]만</td><td>약 78ms</td></tr><tr><td>둘이 [0]과 [1] (같은 덩어리)</td><td>약 280ms</td></tr><tr><td>둘이 [0]과 [8] (다른 덩어리)</td><td>약 80ms</td></tr></table><p>8칸 떨어지면 8 × 8바이트 = 64바이트라 다른 덩어리가 됩니다. 일을 나눴더니 오히려 3.6배 느려진 것이 거짓 공유입니다.</p>`],
  ],
  sum: "코어끼리는 덩어리 단위로 서로의 복사본을 무효로 만든다. 값이 달라도 덩어리가 같으면 방해한다" },

{ name: "면접 질문",
  head: "보지 않고 답해 보기",
  sub: "질문을 읽고 먼저 소리 내어 답해 본 뒤에 답을 열어 보세요.",
  show() {
    play(QUIZ.flatMap(([q, a], i) => [
      { label: "다음 질문", html: `<span class="label">${i + 1} / ${QUIZ.length}</span><b style="font-size:20px;color:var(--ink)">${q}</b>`, text: "" },
      { label: "답 보기", html: `<span class="label">${i + 1} / ${QUIZ.length}</span><b style="font-size:20px;color:var(--ink)">${q}</b>`, text: a },
    ]));
  },
  items: [
    ["이 순서로 이야기하면 됩니다", `<ol><li><b>왜</b> — CPU와 램의 속도 차이</li><li><b>어떻게 맞히나</b> — 시간 지역성과 공간 지역성, 덩어리째 가져오기</li><li><b>어디에 넣나</b> — Direct, Set Associative, Fully Associative</li><li><b>왜 놓치나</b> — cold, conflict, capacity</li><li><b>코드에서는</b> — 붙어 있는 데이터를 차례로 읽기</li></ol>`],
    ["참고한 자료", `<ul><li><a target="_blank" rel="noopener" href="https://github.com/gyoogle/tech-interview-for-developer">gyoogle/tech-interview-for-developer</a> — 「캐시 메모리」 글을 뼈대로 삼아 새로 쓰고, L1이 나뉘는 이유와 L3의 위치를 고쳤습니다 (MIT License, Copyright (c) 2020 Gyuseok Kim)</li><li><a target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/CPU_cache">Wikipedia — CPU cache</a> — 자리 규칙과 미스의 종류</li><li><a target="_blank" rel="noopener" href="https://people.freebsd.org/~lstewart/articles/cpumemory.pdf">Ulrich Drepper — What Every Programmer Should Know About Memory</a></li></ul>`],
  ],
  sum: "작고 빠른 메모리에 곧 쓸 것을 덩어리째 담아 두고, 정해진 자리에서 이름표로 찾는다" },
];
