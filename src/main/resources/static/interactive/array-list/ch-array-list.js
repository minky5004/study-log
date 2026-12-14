// 노드는 주소가 흩어져 있다. 배열은 1000번지부터 4바이트씩 붙어 있다
const VALUES = [10, 20, 30, 40, 50];
const ADDR = [1200, 1064, 1500, 1320, 1008];
const BASE = 1000, SIZE = 4;

// 1. i번째 값 읽기
function readFrames(kind) {
  const want = 3;
  if (kind === "array") {
    const at = BASE + want * SIZE;
    const draw = (on) => cells(VALUES.map((v, i) => cell(v, on && i === want ? "good" : "", BASE + i * SIZE + "번지")));
    return [
      { html: draw(false) + score("본 칸 <b>0</b>"), text: `값 5개가 ${BASE}번지부터 ${SIZE}바이트씩 빈틈없이 붙어 있습니다. ${want}번 칸(네 번째)을 읽어 보겠습니다.` },
      { label: "주소 계산하기", html: draw(false) + `<b class="mono">${BASE} + ${want} × ${SIZE} = ${at}</b>` + score("본 칸 <b>0</b>"), text: "칸 크기가 모두 같으니 곱셈 한 번으로 주소가 나옵니다." },
      { label: `${at}번지 읽기`, html: draw(true) + score("본 칸 <b>1</b>"), text: `바로 찾아가 ${VALUES[want]}을 읽었습니다. 칸이 100만 개여도 계산은 한 번입니다.` },
    ];
  }
  return Array.from({ length: want + 2 }, (_, n) => ({
    label: n === 1 ? "첫 노드로 가기" : "다음 노드로 가기",
    html: cells(VALUES.map((v, i) => cell(n > i ? v : "?", n - 1 === i ? (i === want ? "good" : "on") : n > i ? "done" : "empty", n >= i ? ADDR[i] + "번지" : "모름"))) + score(`본 노드 <b>${n}</b>`),
    text: !n ? `노드가 메모리 여기저기에 흩어져 있습니다. 아는 것은 첫 노드의 주소 ${ADDR[0]}번지뿐입니다.`
      : n - 1 === want ? `네 번째 노드에 도착해 ${VALUES[want]}을 읽었습니다. 앞의 노드를 모두 거쳐야 했습니다.`
      : `값 ${VALUES[n - 1]}을 지나며 다음 노드의 주소 ${ADDR[n]}번지를 알아냈습니다.`,
  }));
}

// 2. 10 과 20 사이에 15 넣기
function insertArray() {
  const a = [10, 20, 30, 40, null];
  const draw = (on, cls) => cells(a.map((v, i) => (v === null ? cell("빔", "empty") : cell(v, i === on ? cls : ""))));
  const frames = [{ html: draw(-1) + score("옮긴 값 <b>0</b>"), text: "10과 20 사이에 15를 넣겠습니다. 붙어 있어서 끼워 넣을 틈이 없습니다." }];
  let moved = 0;
  for (let i = 3; i >= 1; i--) {
    a[i + 1] = a[i]; a[i] = null; moved++;
    frames.push({ label: `${a[i + 1]} 뒤로 밀기`, html: draw(i + 1, "bad") + score(`옮긴 값 <b>${moved}</b>`), text: "뒤에 있는 값부터 한 칸씩 밀어야 덮어쓰지 않습니다." });
  }
  a[1] = 15;
  frames.push({ label: "15 넣기", html: draw(1, "good") + score(`옮긴 값 <b>${moved}</b>`), text: `자리를 만들려고 값을 ${moved}개나 옮겼습니다. 앞쪽에 넣을수록 더 많이 옮깁니다.` });
  return frames;
}
function insertList(right) {
  const next = { 10: 20, 20: 30, 30: 40, 40: null, 15: null };
  // 머리부터 따라가서 닿는 노드만 모은다. 같은 노드를 또 만나면 멈춘다
  const reach = () => { const seen = []; for (let v = 10; v !== null && !seen.includes(v); v = next[v]) seen.push(v); return seen; };
  const draw = (on) => {
    const ok = reach();
    return cells([10, 15, 20, 30, 40].map((v) => cell(v, on === v ? "on" : ok.includes(v) ? "" : "bad", next[v] === null ? "다음 없음" : `→ ${next[v]}`)))
      + score(`첫 노드부터 따라가면 <b>${ok.join(" → ")}${ok.some((v) => v === next[v]) ? " → 15 → 15 …" : ""}</b>`);
  };
  const frames = [{ html: draw(15), text: "새 노드 15를 만들었습니다. 아직 아무와도 이어지지 않았습니다. 10의 자리는 이미 알고 있다고 하겠습니다." }];
  const a = () => { next[15] = next[10]; }, b = () => { next[10] = 15; };
  (right ? [a, b] : [b, a]).forEach((f, i) => {
    f();
    frames.push({ label: f === a ? "15의 다음 = 10의 다음" : "10의 다음 = 15", html: draw(f === a ? 15 : 10),
      text: right ? (i ? "10의 다음을 15로 바꿨습니다. 값은 하나도 옮기지 않았습니다." : "먼저 15가 뒤쪽을 붙잡습니다. 이제 앞을 끊어도 뒤를 잃지 않습니다.")
        : i ? "10의 다음은 이미 15입니다. 그래서 15가 자기 자신을 가리킵니다. 따라가면 끝나지 않습니다." : "10의 다음을 먼저 바꿨더니 20부터 뒤쪽 전체를 찾아갈 길이 사라졌습니다.",
    });
  });
  return frames;
}

// 3. 꽉 차면 늘리기. 복사한 횟수를 실제로 센다
function grow(total, bigger) {
  const steps = [];
  let cap = 1, copied = 0;
  for (let size = 0; size < total; size++) {
    const full = size === cap;
    if (full) { cap = bigger(cap); copied += size; }
    steps.push({ size: size + 1, cap, copied, full });
  }
  return steps;
}
const DOUBLE = (c) => c * 2, PLUS = (c) => c + 1;
function growFrames(bigger) {
  return [{ size: 0, cap: 1, copied: 0 }, ...grow(9, bigger)].map((s, i) => ({
    label: `값 ${i} 넣기`,
    html: cells(Array.from({ length: s.cap }, (_, k) => (k < s.size ? cell(k + 1, k === s.size - 1 ? "good" : s.full ? "bad" : "") : cell("·", "empty")))) + score(`칸 <b>${s.cap}</b> · 지금까지 복사한 값 <b>${s.copied}</b>`),
    text: !i ? "칸이 하나뿐인 배열에서 시작합니다." : s.full ? `꽉 차서 ${s.cap}칸짜리 새 배열을 만들고 ${s.size - 1}개를 복사한 뒤 넣었습니다.` : "빈칸이 있어 바로 넣었습니다.",
  }));
}

// 4. 일마다 비교. 배열은 본 칸 + 옮긴 값, 리스트는 따라간 노드 + 고친 연결
const OPS = {
  read: { name: "가운데 값 읽기", array: () => 1, list: (n) => n / 2 + 1, text: "배열은 계산해서 바로 가고, 연결 리스트는 절반을 따라갑니다." },
  front: { name: "맨 앞에 넣기", array: (n) => n + 1, list: () => 2, text: "배열은 전부 한 칸씩 밀고, 연결 리스트는 연결 두 군데만 고칩니다." },
  middle: { name: "가운데에 넣기", array: (n) => n / 2 + 1, list: (n) => n / 2 + 2, text: "연결 리스트도 가운데까지 찾아가야 합니다. 그래서 둘이 비슷합니다." },
  scan: { name: "전부 훑기", array: (n) => n, list: (n) => n, text: "횟수는 같습니다. 그런데 실제로는 배열이 더 빠릅니다. 아래에서 이유를 보세요." },
};
function opFrames(key) {
  const op = OPS[key], sizes = [10, 100, 1000, 10000], f = (n) => n.toLocaleString("ko-KR");
  return sizes.map((_, i) => ({
    label: `값을 ${f(sizes[i])}개로`,
    html: `<div class="scroll"><table class="mx"><tr><th>값의 수</th><th>배열</th><th>연결 리스트</th></tr>${sizes.slice(0, i + 1).map((n) => {
      const a = op.array(n), l = op.list(n);
      return `<tr><td>${f(n)}</td><td class="${a < l / 2 ? "on" : ""}">${f(a)}</td><td class="${l < a / 2 ? "on" : ""}">${f(l)}</td></tr>`;
    }).join("")}</table></div>`,
    text: i ? op.text : "값이 많아질수록 일의 수가 어떻게 달라지는지 보세요. 훨씬 적은 쪽을 칠해 두었습니다.",
  }));
}

// 5. 연결 리스트의 종류
const KINDS = {
  single: { next: [1, 2, 3, null], walk: ["next", "next", "next", "next"], start: "각 노드가 다음 노드만 압니다." },
  double: { next: [1, 2, 3, null], prev: [null, 0, 1, 2], walk: ["next", "next", "prev", "prev"], start: "각 노드가 앞 노드와 다음 노드를 모두 압니다." },
  circle: { next: [1, 2, 3, 0], walk: ["next", "next", "next", "next", "next"], start: "마지막 노드가 다시 첫 노드를 가리킵니다." },
};
function kindFrames(key) {
  const k = KINDS[key], name = (i) => (i === null ? "없음" : "ABCD"[i]);
  let at = 0;
  const draw = () => cells(k.next.map((n, i) => cell("ABCD"[i], i === at ? "good" : "", (k.prev ? `← ${name(k.prev[i])}<br>` : "") + `→ ${name(n)}`)));
  return [{ html: draw(), text: `${k.start} 지금은 A에 있습니다.` }, ...k.walk.map((w) => {
    const from = at;
    at = k[w][at];
    return { label: w === "next" ? "다음으로" : "앞으로 돌아가기", html: draw(),
      text: at === null ? "다음이 없습니다. 리스트의 끝입니다. 뒤로 돌아갈 방법도 없습니다."
        : w === "prev" ? `${name(from)}에서 ${name(at)}로 되돌아왔습니다. 단일 연결 리스트라면 처음부터 다시 가야 합니다.`
        : from > at ? "D 다음이 다시 A입니다. 끝이 없으니 멈출 조건을 따로 정해야 합니다." : `${name(at)}로 갔습니다.` };
  })];
}

const ARRAY_LIST = [
{ name: "값 하나 읽기",
  head: "붙어 있으면 계산하고, 흩어져 있으면 따라간다",
  sub: "배열은 번호가 붙은 사물함이고, 연결 리스트는 다음 장소가 적힌 쪽지를 따라가는 보물찾기입니다. 네 번째 값을 읽어 보세요.",
  show: () => choose([["배열", "array"], ["연결 리스트", "list"]], (k) => play(readFrames(k))),
  items: [
    ["배열 — 주소를 계산한다", `<p>칸의 크기가 모두 같고 빈틈없이 붙어 있어서 이 식 하나로 주소가 나옵니다.</p><pre>주소 = 시작 주소 + 번호 × 칸 크기</pre><p>칸이 몇 개든 계산은 한 번이라 <b>O(1)</b>입니다. 번호가 0부터 시작하면 첫 칸이 '시작 주소 + 0'이 되어 식이 깔끔합니다.</p>`],
    ["연결 리스트 — 따라간다", `<p>값과 <b>다음 노드의 주소</b>를 묶은 것을 <b>노드</b>라고 합니다. 흩어져 있어도 되니 큰 빈 공간이 필요 없습니다.</p><p>대신 중간의 주소를 계산할 방법이 없어, 첫 노드부터 따라가야 합니다. <b>O(n)</b>입니다.</p>`],
  ],
  sum: "배열은 번호로 바로 가고 O(1), 연결 리스트는 처음부터 따라간다 O(n)" },

{ name: "가운데에 넣기",
  head: "배열은 밀고, 연결 리스트는 다시 잇는다",
  sub: "10과 20 사이에 15를 넣습니다. 연결 리스트는 잇는 순서가 중요합니다. 순서를 틀리면 어떻게 되는지도 확인해 보세요.",
  show: () => choose([["배열", "array"], ["연결 리스트", "right"], ["순서를 틀리면", "wrong"]], (k) => play(k === "array" ? insertArray() : insertList(k === "right"))),
  items: [
    ["'삽입은 O(1)'에는 조건이 있다", `<p>연결 리스트의 삽입이 O(1)이라는 말은 <b>넣을 자리의 노드를 이미 알고 있을 때</b>만 맞습니다. 자리를 찾아가야 한다면 그 비용 O(n)이 따로 듭니다.</p>`],
    ["뒤쪽을 먼저 붙잡는다", `<pre>새 노드의 다음 = 앞 노드의 다음   ← 먼저
앞 노드의 다음 = 새 노드</pre><p>줄을 바꿔 쓰면 뒤쪽 노드를 찾아갈 길이 없어집니다. 등산할 때 새 고리를 먼저 걸고 옛 고리를 푸는 것과 같습니다.</p>`],
    ["빼는 것도 같다", `<p>배열은 빈자리를 메우려고 뒤의 값을 모두 당깁니다. 연결 리스트는 앞 노드의 '다음'을 하나 건너뛰게 바꾸면 됩니다.</p>`],
  ],
  sum: "배열은 값을 옮기고, 연결 리스트는 연결만 바꾼다. 단, 자리를 이미 알 때의 이야기다" },

{ name: "꽉 차면",
  head: "늘어나는 배열은 이사를 다닌다",
  sub: "배열은 바로 뒤 공간을 다른 데이터가 쓰고 있을 수 있어 제자리에서 늘리기 어렵습니다. 그래서 더 큰 새 배열로 옮깁니다. 얼마나 크게 옮겨야 할까요?",
  show: () => choose([["2배씩 늘리기", 1], ["1칸씩 늘리기", 0]], (d) => play(growFrames(d ? DOUBLE : PLUS))),
  items: [
    ["동적 배열", `<p>이렇게 알아서 커지는 배열을 <b>동적 배열</b>이라고 합니다. 자바의 ArrayList, 파이썬의 list, C++의 vector가 모두 이 방식입니다. 이름에 List가 들어가도 안쪽은 배열입니다.</p>`],
    ["조금씩 늘리면 안 되는 이유", `<table><tr><th>값 1,000개를 넣을 때</th><th>복사한 값</th></tr><tr><td>2배씩</td><td>${grow(1000, DOUBLE).at(-1).copied.toLocaleString("ko-KR")}</td></tr><tr><td>1칸씩</td><td>${grow(1000, PLUS).at(-1).copied.toLocaleString("ko-KR")}</td></tr></table><p>10칸씩 늘려도 마찬가지로 복사 횟수가 n²에 비례해 늘어납니다. 정해진 칸 수가 아니라 <b>지금 크기의 몇 배</b>로 늘려야 합니다. 실제로는 1.5배나 2배를 많이 씁니다.</p>`],
    ["분할 상환 O(1)", `<p>이사하는 순간의 넣기는 O(n)입니다. 하지만 2배씩 늘리면 이사가 점점 드물어져, 전체 복사 횟수가 넣은 개수의 2배를 넘지 않습니다.</p><p>비싼 한 번을 여러 번에 나눠 내는 셈이라 <b>분할 상환 O(1)</b>이라고 합니다.</p>`],
  ],
  sum: "동적 배열은 몇 배씩 늘려 이사를 드물게 한다. 끝에 넣기는 분할 상환 O(1)이다" },

{ name: "무엇을 고를까",
  head: "자주 하는 일이 무엇인지 먼저 본다",
  sub: "하려는 일을 고르고, 값이 많아질 때 일의 수가 어떻게 달라지는지 비교해 보세요.",
  show: () => choose(Object.entries(OPS).map(([k, v]) => [v.name, k]), (k) => play(opFrames(k))),
  items: [
    ["한눈에 보기", `<div class="scroll"><table><tr><th>하는 일</th><th>배열</th><th>연결 리스트</th></tr><tr><td>번호로 읽기</td><td><b>O(1)</b></td><td>O(n)</td></tr><tr><td>맨 앞에 넣고 빼기</td><td>O(n)</td><td><b>O(1)</b></td></tr><tr><td>맨 뒤에 넣기</td><td>O(1) (동적 배열은 분할 상환)</td><td>O(1) (끝 노드를 기억할 때)</td></tr><tr><td>가운데에 넣기 (자리를 모를 때)</td><td>O(n)</td><td>O(n)</td></tr></table></div>`],
    ["횟수가 같아도 배열이 빠른 이유", `<p>CPU는 값 하나를 읽을 때 옆의 값까지 한꺼번에 가져옵니다(캐시). 배열은 다음 값이 바로 옆에 있어 그 덕을 보지만, 연결 리스트는 노드가 흩어져 있어 매번 새로 가져오기 쉽습니다.</p>`],
    ["직접 재 보았습니다", `<p>2026년 11월에 제 PC에서 값 10만 개로 잰 결과입니다(자바 25).</p><div class="scroll"><table><tr><th>한 일</th><th>동적 배열</th><th>연결 리스트</th></tr><tr><td>번호로 전부 읽기</td><td>1ms 미만</td><td>약 2,400ms</td></tr><tr><td>맨 앞에 10만 번 넣기</td><td>약 130ms</td><td>약 1ms</td></tr></table></div><p>연결 리스트를 번호로 읽으면 매번 처음부터 따라가므로 전체가 O(n²)이 됩니다. 차례로 따라가며 읽으면 1ms 미만이었습니다.</p>`],
  ],
  sum: "특별한 이유가 없으면 배열(동적 배열)로 시작한다" },

{ name: "연결의 종류",
  head: "한쪽으로만, 양쪽으로, 둥글게",
  sub: "노드가 무엇을 기억하느냐에 따라 갈 수 있는 방향이 달라집니다. 직접 걸어 보세요.",
  show: () => choose([["단일", "single"], ["이중", "double"], ["원형", "circle"]], (k) => play(kindFrames(k))),
  items: [
    ["세 가지 비교", `<table><tr><th>종류</th><th>기억하는 것</th><th>어울리는 곳</th></tr><tr><td>단일</td><td>다음</td><td>앞에서만 넣고 빼기</td></tr><tr><td>이중</td><td>앞과 다음</td><td>앞뒤로 오가기, 양쪽 끝에서 넣고 빼기</td></tr><tr><td>원형</td><td>다음 (끝이 처음으로)</td><td>차례를 돌아가며 맡기기</td></tr></table>`],
    ["이중 연결이 더 좋기만 할까", `<p>노드마다 주소를 하나 더 저장하니 메모리를 더 씁니다. 고칠 연결도 넣을 때는 2개에서 4개로, 뺄 때는 1개에서 2개로 늘어납니다. 대신 <b>노드 하나만 알면 그 노드를 바로 뺄 수 있습니다.</b> 단일 연결은 앞 노드를 찾으러 처음부터 가야 합니다.</p>`],
  ],
  sum: "기억하는 연결이 많을수록 자유롭지만 자리와 손이 더 든다" },
];
