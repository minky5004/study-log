const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

// 1. 하나씩, 여러 개씩. 창 크기만큼 한꺼번에 보내고 확인을 기다린다
const TOTAL = 8, TRIP = 0.1;
function batches(total, size) {
  const out = [];
  for (let n = 1; n <= total; n += size) out.push(range(n, Math.min(total, n + size - 1)));
  return out;
}
const sec = (k) => `${(k * TRIP).toFixed(1)}초`;
function batchFrames(size) {
  const list = batches(TOTAL, size);
  const view = (k) => cells(range(1, TOTAL).map((n) => { const at = list.findIndex((b) => b.includes(n)); return cell(n, at < k - 1 ? "done" : at === k - 1 ? "good" : "", at < k ? "확인" : ""); })) + score(`지난 시간 <b>${sec(k)}</b>`);
  return [{ html: view(0), text: `여덟 조각을 ${size === 1 ? "하나씩 보내고 확인을 기다립니다." : `${size}개씩 한꺼번에 보냅니다.`} 보내고 확인받는 데 0.1초가 걸립니다.` },
    ...list.map((b, i) => ({ label: `${b.length > 1 ? `${b[0]}~${b.at(-1)}번` : `${b[0]}번`} 보내기`, html: view(i + 1), text: i < list.length - 1 ? (size === 1 ? "확인이 올 때까지 다음 것을 보내지 못하고 기다렸습니다." : "한 번 기다리는 동안 여러 개의 확인을 받았습니다.") : `모두 보내는 데 ${sec(list.length)} 걸렸습니다.${size === 1 ? " 거의 기다리는 데 썼습니다." : ""}` }))];
}

// 2. 창 밀기. 확인 번호는 다음에 받을 번호다
function slide(total, size, acks) {
  let base = 1, sent = Math.min(total, size);
  const log = [{ base, sent, fresh: range(1, sent) }];
  for (const ack of acks) {
    base = Math.max(base, ack);
    const upto = Math.min(total, base + size - 1), fresh = range(sent + 1, upto);
    sent = Math.max(sent, upto);
    log.push({ ack, base, sent, fresh });
  }
  return log;
}
const ACKS = { each: [2, 3, 4, 5, 6, 7, 8, 9], skip: [2, 4, 5, 6, 7, 8, 9] };
function slideFrames(kind) {
  const total = 8, size = 4, log = slide(total, size, ACKS[kind]);
  const view = (e) => cells(range(1, total).map((n) => cell(n, n < e.base ? "done" : n <= e.sent ? (e.fresh.includes(n) ? "on" : "good") : "", n < e.base ? "확인" : n <= e.sent ? "보냄" : ""))) + score(e.base > total ? "모두 확인됨" : `창 <b>${[...new Set([e.base, Math.min(total, e.base + size - 1)])].join("~")}</b>`);
  return [{ html: view({ base: 1, sent: 0, fresh: [] }), text: "확인받지 않고 보낼 수 있는 조각은 네 개까지입니다. 이 범위를 창이라고 합니다." },
    ...log.map((e, i) => {
      const jump = i > 0 && e.base - log[i - 1].base > 1;
      return { label: i ? `확인 ${e.ack} 받기` : "창만큼 보내기", html: view(e), text: !i ? "1번부터 4번까지 보냈습니다. 창이 다 차서 더 보내지 못합니다."
        : e.base > total ? "마지막 확인까지 받았습니다. 여덟 조각이 모두 갔습니다."
        : `${jump ? `확인 3이 사라졌지만 확인 ${josa(e.ack, "이", "가")} 왔으니 ${e.ack - 1}번까지 다 받은 것입니다.` : `확인 ${josa(e.ack, "은", "는")} 다음에 ${e.ack}번을 달라는 말입니다.`} ${e.fresh.length ? `창이 ${e.fresh.length}칸 밀려 ${e.fresh.map((n) => `${n}번`).join(", ")}을 보냅니다.` : "이제 더 보낼 것이 없습니다."}` };
    })];
}

// 3. 받는 쪽이 꽉 차면. 자리는 네 칸
const ROOM = 4;
function buffer(steps) {
  let held = [], next = 1, known = ROOM;
  return steps.map((s) => {
    if (s.do === "send") { const list = range(next, next + s.n - 1); held = [...held, ...list]; next += s.n; known = ROOM - held.length; }
    if (s.do === "read") { held = held.slice(s.n); if (!s.lost) known = ROOM - held.length; }
    if (s.do === "ask") known = ROOM - held.length;
    return { ...s, held: [...held], next, free: ROOM - held.length, known };
  });
}
const STORY = {
  tell: [{ do: "send", n: 3, label: "세 조각 보내기", text: "받는 쪽이 아직 읽지 않아 자리가 하나 남았습니다. 확인과 함께 남은 자리 1을 알려 줍니다." },
    { do: "send", n: 1, label: "한 조각 더 보내기", text: "꽉 찼습니다. 남은 자리가 0이라는 말을 듣고 보내는 쪽이 멈춥니다." },
    { do: "read", n: 2, label: "받은 쪽이 두 개 읽기", text: "프로그램이 두 조각을 읽어 자리가 났습니다. 남은 자리 2를 알려 줍니다." },
    { do: "send", n: 2, label: "다시 보내기", text: "알려 준 만큼만 보냅니다. 받는 쪽이 넘치지 않습니다." }],
  lost: [{ do: "send", n: 4, label: "네 조각 보내기", text: "꽉 찼습니다. 남은 자리가 0이라는 말을 듣고 보내는 쪽이 멈춥니다." },
    { do: "read", n: 2, lost: true, label: "받은 쪽이 두 개 읽기", text: "자리가 났다는 알림이 사라졌습니다. 보내는 쪽은 아직 0으로 압니다. 그대로면 서로 영원히 기다립니다." },
    { do: "ask", n: 0, label: "자리 났는지 물어보기", text: "보내는 쪽이 가끔 아주 작은 조각을 보내 물어봅니다. 답을 듣고 자리가 2인 것을 압니다." },
    { do: "send", n: 2, label: "다시 보내기", text: "멈췄던 전송이 다시 이어집니다." }],
};
function bufferFrames(kind) {
  const log = buffer(STORY[kind]);
  const view = (e) => group("받는 쪽의 자리", cells(range(0, ROOM - 1).map((i) => (e.held[i] ? cell(e.held[i], "good") : cell("빈칸", "empty"))))) + score(`보내는 쪽이 아는 남은 자리 <b>${e.known}</b>${e.known !== e.free ? ` · 실제 ${e.free}` : ""}`);
  return [{ html: view({ held: [], known: ROOM, free: ROOM }), text: "받은 조각은 프로그램이 읽어 갈 때까지 버퍼라는 자리에 둡니다. 네 칸이 있습니다." }, ...log.map((e) => ({ label: e.label, html: view(e), text: e.text }))];
}

// 4 · 5. 혼잡 창. 한 번 오갈 때마다의 크기. 문턱까지는 두 배, 그 뒤로는 하나씩
function grow(cwnd, limit) { return cwnd < limit ? Math.min(cwnd * 2, limit) : cwnd + 1; }
function windows(count, limit, loss = {}) {
  let cwnd = 1;
  const out = [];
  for (let r = 1; r <= count; r++) {
    out.push({ r, cwnd, limit, loss: loss[r] || null });
    if (loss[r]) { limit = Math.max(2, Math.floor(cwnd / 2)); cwnd = loss[r] === "timeout" ? 1 : limit; } else cwnd = grow(cwnd, limit);
  }
  return out;
}
function bars(list, k, top) {
  const w = 304 / list.length, y = (v) => 150 - (v / top) * 122;
  return `<svg viewBox="0 0 340 180" width="100%" style="max-width:480px" role="img" aria-label="한 번에 보내는 조각 수: ${list.slice(0, k).map((e) => e.cwnd).join(", ")}">
    <line x1="18" y1="150" x2="322" y2="150" style="stroke:var(--line-strong);stroke-width:1.5"/>
    ${list.slice(0, k).map((e, i) => { const c = e.loss ? "bad" : i === k - 1 ? "on" : "done"; return `<rect x="${20 + i * w}" y="${y(e.cwnd)}" width="${w - 4}" height="${150 - y(e.cwnd)}" rx="3" style="fill:var(${PAINT[c][0]});stroke:var(${PAINT[c][1]});stroke-width:1.5"/><text x="${18 + (i + 0.5) * w}" y="${y(e.cwnd) - 6}" text-anchor="middle" style="font-size:13px;font-weight:600;fill:var(--ink)">${e.cwnd}</text>`; }).join("")}
    ${list.map((e, i) => `<text x="${18 + (i + 0.5) * w}" y="168" text-anchor="middle" style="font-size:12px;fill:var(--slate)">${e.r}</text>`).join("")}</svg>`;
}
function startFrames(limit) {
  const list = windows(limit === Infinity ? 6 : 8, limit), top = Math.max(...list.map((e) => e.cwnd));
  return list.map((e, i) => ({ label: `${e.r}번째 보내기`, html: bars(list, i + 1, top) + score(`한 번에 <b>${e.cwnd}조각</b>`),
    text: !i ? "길이 얼마나 넓은지 모르니 한 조각만 보냅니다. 막대는 한 번에 보낸 조각 수입니다."
      : e.cwnd === list[i - 1].cwnd * 2 && e.cwnd <= limit ? (e.cwnd === limit ? `또 두 배가 되어 문턱인 ${limit}에 닿았습니다. 이제부터 조심합니다.` : i === list.length - 1 ? `여섯 번 만에 ${e.cwnd}조각입니다. 이대로 두면 곧 길이 막힙니다.` : "모두 확인받았으니 두 배로 늘립니다.")
      : i === list.length - 1 ? "막히는 기미가 없으면 이렇게 하나씩 계속 늘려 봅니다." : "문턱을 넘은 뒤로는 하나씩만 늘립니다." }));
}
function lossFrames(kind) {
  const list = windows(10, 8, { 6: kind }), top = 12;
  return [4, 5, 6, 7, 8, 9, 10].map((k, j) => {
    const e = list[k - 1], was = list[5];
    const text = k === 4 ? "한 번에 8조각까지 늘려 문턱에 닿았습니다." : k === 5 ? "문턱 뒤로는 하나씩 늘립니다."
      : k === 6 ? (kind === "dup" ? `${was.cwnd}조각을 보내다 하나가 사라졌습니다. 뒤의 것이 도착해서 같은 확인이 세 번 왔습니다.` : `${was.cwnd}조각을 보냈는데 확인이 하나도 오지 않습니다. 기다릴 시간이 다 지났습니다.`)
      : k === 7 ? (kind === "dup" ? `뒤의 것은 도착했으니 길이 아주 막힌 것은 아닙니다. 절반인 ${e.cwnd}부터 이어 갑니다.` : `길이 꽉 막힌 것으로 보고 1부터 다시 시작합니다. 문턱은 절반인 ${e.limit}입니다.`)
      : k === 10 ? (kind === "dup" ? "하나씩 늘려 금세 예전 크기에 가까워집니다." : "두 배를 하면 문턱을 넘으므로 5까지만 늘립니다. 이제부터 하나씩이라 회복이 더딥니다.") : kind === "dup" || e.cwnd > e.limit ? "하나씩 늘립니다." : e.cwnd === e.limit ? `두 배를 하면 문턱을 넘으므로 ${e.limit}까지만 늘립니다.` : "문턱보다 작으니 두 배로 늘립니다.";
    return { label: k === 6 ? "잃어버리기" : `${k}번째 보내기`, html: bars(list, k, top) + score(`한 번에 <b>${e.cwnd}조각</b> · 문턱 ${e.limit}`), text };
  });
}
// 도착한 차례대로 확인 번호를 만든다
function ackNumbers(arrivals) {
  const got = new Set();
  let want = 1;
  return arrivals.map((n) => { got.add(n); while (got.has(want)) want++; return want; });
}
function dupFrames() {
  const came = [1, 2, 4, 5, 6, 3], acks = ackNumbers(came);
  const view = (k) => group("도착한 조각", cells(came.slice(0, k).map((n, i) => cell(n, i === k - 1 ? "on" : "done")).concat(k ? [] : [cell("없음", "empty")]))) + group("돌려준 확인", cells(acks.slice(0, k).map((n, i) => cell(n, i > 1 && i < 5 ? "bad" : i === k - 1 ? "good" : "done")).concat(k ? [] : [cell("없음", "empty")])));
  return [{ html: view(0), text: "여섯 조각을 보냈는데 3번이 사라졌습니다. 받는 쪽이 어떤 확인을 보내는지 보세요." },
    { label: "1번, 2번 도착", html: view(2), text: "순서대로 왔습니다. 다음에 3번을 달라고 답합니다." },
    { label: "4번 도착", html: view(3), text: "3번이 없으니 또 3번을 달라고 합니다. 처음 겹친 확인입니다." },
    { label: "5번, 6번 도착", html: view(5) + score("겹친 확인 <b>3번</b>"), text: "같은 확인이 세 번 겹쳤습니다. 순서가 잠깐 바뀐 것이 아니라 사라졌다고 봅니다." },
    { label: "3번 다시 보내기", html: view(6), text: "시간이 다 되기를 기다리지 않고 바로 보냈습니다. 4번부터는 이미 받아 두어 곧장 7번을 달라고 합니다." }];
}

// 6. 나눠 쓰기. 둘의 합이 길을 넘으면 함께 줄인다
const ROAD = 20;
function share(a, b, cut, count) {
  const log = [{ a, b }];
  while (log.length <= count) {
    while (a + b <= ROAD) { a++; b++; }
    log.push({ a, b, full: true });
    [a, b] = [cut(a), cut(b)];
    log.push({ a, b });
  }
  return log;
}
const CUT = { half: (x) => x / 2, same: (x) => x - 3 };
function shareFrames(kind) {
  const log = share(16, 2, CUT[kind], 8), fix = (x) => +x.toFixed(1);
  const bar = (name, v, c) => `<text x="8" y="${c.y + 17}" style="font-size:14px;fill:var(--ink)">${name}</text><rect x="54" y="${c.y}" width="${v * 11}" height="24" rx="4" style="fill:var(${PAINT[c.c][0]});stroke:var(${PAINT[c.c][1]});stroke-width:1.5"/><text x="${62 + v * 11}" y="${c.y + 17}" style="font-size:14px;font-weight:600;fill:var(--ink)">${fix(v)}</text>`;
  const view = (e) => `<svg viewBox="0 0 340 74" width="100%" style="max-width:460px" role="img" aria-label="연결 가 ${fix(e.a)}, 연결 나 ${fix(e.b)}">${bar("가", e.a, { y: 6, c: e.full ? "bad" : "on" })}${bar("나", e.b, { y: 42, c: e.full ? "bad" : "good" })}</svg>` + score(`차이 <b>${fix(e.a - e.b)}</b>`);
  return log.map((e, i) => ({ label: e.full ? "하나씩 늘리기" : kind === "half" ? "절반으로 줄이기" : "3씩 빼기", html: view(e),
    text: !i ? "두 연결이 한 길을 함께 씁니다. 합쳐서 20까지 지나갈 수 있습니다. 나중에 온 나는 2뿐입니다."
      : e.full ? "둘 다 하나씩 늘리다 20을 넘었습니다. 조각이 사라지기 시작합니다."
      : i === log.length - 1 ? (kind === "half" ? "여러 번 되풀이하니 차이가 거의 사라졌습니다. 누가 정해 주지 않아도 비슷하게 나눠 씁니다." : "여러 번 되풀이해도 차이가 그대로입니다. 먼저 온 쪽이 계속 많이 씁니다.")
      : kind === "half" ? "둘 다 절반으로 줄입니다. 많이 쓰던 가가 더 많이 줄어 차이도 절반이 됐습니다." : "둘 다 똑같이 3씩 뺐습니다. 차이는 줄지 않습니다." }));
}

const TCP_CONTROL = [
{ name: "하나씩, 여러 개씩",
  head: "기다리는 동안 더 보내면 빨라진다",
  sub: "TCP는 잘 받았다는 확인을 받습니다. 확인을 기다리는 동안 몇 개까지 더 보낼지에 따라 걸리는 시간이 달라집니다.",
  show: () => choose([["하나씩", 1], ["네 개씩", 4], ["여덟 개 한꺼번에", 8]], (n) => play(batchFrames(n))),
  items: [
    ["하나 보내고 기다리기", `<p>하나 보낼 때마다 확인을 기다리는 방법을 Stop and Wait라고 합니다. 단순하지만 거의 모든 시간을 기다리는 데 씁니다.</p>`],
    ["속도는 창 크기가 정한다", `<p>한 번 오가는 시간마다 창 하나만큼 보냅니다. 창이 65,535바이트이고 오가는 데 0.1초가 걸리면, 선이 아무리 빨라도 1초에 약 655KB입니다.</p>`],
    ["얼마나 보내도 되나", `<p>많이 보낼수록 좋지만 두 곳이 넘칠 수 있습니다.</p><ul><li>받는 컴퓨터가 넘치지 않게: 흐름 제어</li><li>가는 길이 막히지 않게: 혼잡 제어</li></ul><p>실제로 보내는 양은 둘 중 작은 쪽을 따릅니다.</p>`],
  ],
  sum: "한 번 오가는 동안 보내는 양이 곧 속도다" },

{ name: "창 밀기",
  head: "확인받은 만큼 보낼 수 있는 범위가 앞으로 밀린다",
  sub: "창은 확인받지 않고 보낼 수 있는 범위입니다. 확인이 올 때마다 어떻게 움직이는지 보세요.",
  show: () => choose([["확인이 다 올 때", "each"], ["확인 하나가 사라지면", "skip"]], (k) => play(slideFrames(k))),
  items: [
    ["슬라이딩 윈도우", `<p>창이 옆으로 미끄러지듯 움직여 슬라이딩 윈도우(sliding window)라고 합니다. 한 묶음이 다 끝나기를 기다리지 않고 확인이 올 때마다 새 조각을 보냅니다.</p>`],
    ["실제로는 바이트로 센다", `<p>그림에서는 조각에 번호를 붙였지만 TCP는 바이트마다 번호가 있습니다. 확인 번호 1001은 1000번 바이트까지 다 받았다는 뜻입니다.</p>`],
    ["빠진 것만 다시 보내기", `<p>확인 번호만으로는 뒤에 무엇을 받았는지 알 수 없습니다. SACK이라는 확장을 쓰면 받은 범위를 함께 알려 주어 빠진 것만 다시 보낼 수 있습니다.</p>`],
  ],
  sum: "확인 번호까지 창이 밀리고, 새로 들어온 만큼 더 보낸다" },

{ name: "받는 쪽이 꽉 차면",
  head: "남은 자리를 알려 주어 넘치지 않게 한다",
  sub: "받는 프로그램이 느리면 데이터가 쌓입니다. 흐름 제어는 받는 쪽이 남은 자리를 알려 주는 방법입니다.",
  show: () => choose([["자리가 나면 알리기", "tell"], ["알림이 사라지면", "lost"]], (k) => play(bufferFrames(k))),
  items: [
    ["받는 창", `<p>남은 자리를 받는 창(receive window)이라고 합니다. 확인을 보낼 때마다 TCP 헤더에 함께 적습니다.</p>`],
    ["0이어도 물어본다", `<p>남은 자리가 0이면 보내는 쪽은 가끔 아주 작은 조각을 보내 자리가 났는지 확인합니다. 이것을 제로 윈도우 프로브(zero window probe)라고 합니다. 답이 계속 오는 한 연결을 끊지 않습니다.</p>`],
    ["조금 비었다고 바로 알리지 않는다", `<p>1바이트가 빌 때마다 알리면 1바이트짜리 조각이 오갑니다. 헤더가 데이터보다 훨씬 커서 낭비입니다. 그래서 자리가 어느 정도 모인 뒤에 알립니다.</p>`],
    ["64KB보다 크게", `<p>창을 적는 칸은 2바이트라 65,535까지입니다. 연결할 때 몇 배로 읽을지 약속하면 1GB까지 넓힐 수 있습니다. 이것을 윈도우 스케일링이라고 합니다.</p>`],
  ],
  sum: "보내는 쪽은 받는 쪽이 알려 준 남은 자리보다 많이 보내지 않는다" },

{ name: "천천히 시작하기",
  head: "길의 넓이를 모르니 조금씩 늘려 본다",
  sub: "받는 쪽에 자리가 있어도 가는 길이 좁을 수 있습니다. 한 번에 보내는 양을 어떻게 늘리는지 보세요.",
  show: () => choose([["두 배씩 늘리기", Infinity], ["문턱 8을 만나면", 8]], (n) => play(startFrames(n))),
  items: [
    ["혼잡 창", `<p>길이 막히지 않게 보내는 쪽이 스스로 정하는 양을 혼잡 창(congestion window)이라고 합니다. 받는 쪽이 알려 주는 창과 다릅니다. 네트워크는 남은 자리를 알려 주지 않아 보내 보면서 짐작합니다.</p>`],
    ["느린 시작", `<p>두 배씩 늘리는 구간의 이름은 슬로 스타트(slow start)입니다. 처음부터 많이 보내는 것보다 느리다는 뜻이고, 늘어나는 속도는 빠릅니다.</p>`],
    ["하나씩 늘리는 구간", `<p>문턱을 넘으면 한 번 오갈 때마다 한 조각씩 늘립니다. 혼잡 회피(congestion avoidance)라고 합니다.</p>`],
    ["요즘은 10개쯤에서 시작", `<p>그림은 알아보기 쉽게 1개에서 시작했습니다. 지금은 보통 10개로 시작해서, 작은 웹 문서는 한두 번 오가면 다 받습니다.</p>`],
  ],
  sum: "문턱까지는 두 배씩, 그 뒤로는 하나씩 늘린다" },

{ name: "잃어버렸을 때",
  head: "조각이 사라지면 길이 막혔다고 보고 줄인다",
  sub: "사라진 것을 어떻게 알았는지에 따라 줄이는 정도가 다릅니다.",
  show: () => choose([["같은 확인이 세 번", "dup"], ["시간이 다 됨", "timeout"], ["확인이 겹치는 까닭", "why"]], (k) => play(k === "why" ? dupFrames() : lossFrames(k))),
  items: [
    ["빠른 재전송과 빠른 회복", `<p>겹친 확인을 세 번 받으면 기다리지 않고 바로 다시 보냅니다. 이것이 빠른 재전송(fast retransmit)입니다. 창을 1이 아니라 절반으로만 줄여 이어 가는 것이 빠른 회복(fast recovery)입니다.</p>`],
    ["둘을 견주면", `<div class="scroll"><table><tr><th></th><th>겹친 확인 세 번</th><th>시간 초과</th></tr><tr><td>뜻</td><td>하나쯤 사라짐</td><td>길이 크게 막힘</td></tr><tr><td>창</td><td>절반</td><td>1</td></tr><tr><td>문턱</td><td>절반</td><td>절반</td></tr></table></div>`],
    ["요즘 쓰는 방법", `<p>그림은 기본이 되는 방법인 리노(Reno)를 간단히 옮긴 것입니다. 지금 리눅스, 윈도우, 애플 기기는 기본으로 큐빅(CUBIC)을 씁니다. 줄이기 전 크기 가까이는 빨리 돌아가고, 그 근처에서는 조심스럽게 늘립니다.</p>`],
  ],
  sum: "겹친 확인이면 절반으로, 시간 초과면 1로 줄인다" },

{ name: "나눠 쓰기",
  head: "하나씩 늘리고 절반으로 줄이면 저절로 공평해진다",
  sub: "먼저 온 연결이 길을 거의 다 쓰고 있습니다. 줄이는 방법에 따라 나중에 온 연결의 몫이 어떻게 달라지는지 보세요.",
  show: () => choose([["절반으로 줄이기", "half"], ["똑같이 3씩 빼기", "same"]], (k) => play(shareFrames(k))),
  items: [
    ["AIMD", `<p>더해서 늘리고(additive increase) 곱해서 줄인다(multiplicative decrease)는 말의 머리글자입니다. 혼잡 회피가 이 규칙을 따릅니다.</p>`],
    ["늘 공평하지는 않다", `<p>오가는 시간이 짧은 연결은 더 자주 늘려서 더 많이 차지합니다. 연결을 여러 개 여는 프로그램도 그만큼 많이 가져갑니다.</p>`],
    ["UDP는 따로 챙겨야 한다", `<p><a href="../udp/index.html">UDP</a>에는 이 규칙이 없습니다. 막혀도 줄이지 않으면 규칙을 지키는 TCP만 밀려납니다.</p>`],
  ],
  sum: "많이 쓰던 쪽이 더 많이 줄어드니 차이가 점점 좁혀진다" },
];
