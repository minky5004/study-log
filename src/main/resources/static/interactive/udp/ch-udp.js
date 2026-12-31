const num = (x) => x.toLocaleString("ko-KR");
const hex = (x) => x.toString(16).toUpperCase().padStart(4, "0");
const bin = (x) => x.toString(2).padStart(16, "0").replace(/(.{4})(?=.)/g, "$1 ");

// 1. 포트로 나누기
const APPS = [[53, "DNS 서버"], [5004, "화상 통화"], [7777, "게임"]];
function deliver(ports) {
  return ports.map((p) => ({ p, app: (APPS.find((a) => a[0] === p) || [])[1] || null }));
}
function portFrames(ports) {
  const log = deliver(ports);
  const view = (k) => group("이 컴퓨터에 온 것", cells(ports.map((p, i) => cell(p, i === k - 1 ? (log[i].app ? "on" : "bad") : i < k ? "done" : "", "포트")))) +
    groups(APPS.map(([p, name]) => group(`${name} · ${p}`, cells(log.slice(0, k).filter((e) => e.p === p).map((e) => cell(e.p, "good")).concat(log.slice(0, k).some((e) => e.p === p) ? [] : [cell("없음", "empty")])))));
  return [{ html: view(0), text: "데이터 여러 개가 같은 컴퓨터에 왔습니다. IP 주소만으로는 어느 프로그램의 것인지 알 수 없습니다." },
    ...log.map((e, i) => ({ label: `${e.p}번 포트 보기`, html: view(i + 1), text: e.app ? `${e.p}번을 쓰는 ${e.app}에 건넵니다.` : `${e.p}번을 쓰는 프로그램이 없어 버립니다. 보낸 쪽에 받을 곳이 없다고 알려 주기도 합니다.` }))];
}

// 2. 그냥 보내기. 네트워크를 지나 도착한 차례
const TRIPS = { fine: [1, 2, 3, 4, 5], lost: [1, 2, 4, 5], swap: [1, 3, 2, 4, 5], twice: [1, 2, 2, 3, 4, 5] };
function tripFrames(kind) {
  const got = TRIPS[kind], sent = TRIPS.fine;
  const odd = (i) => (kind === "swap" && got[i] !== i + 1) || (kind === "twice" && got.indexOf(got[i]) !== i);
  const view = (s, k) => group("보낸 것", cells(sent.map((n) => cell(n, s ? (k === got.length && !got.includes(n) ? "bad" : "done") : "")))) + group("프로그램이 받은 것", cells(k ? got.slice(0, k).map((n, i) => cell(n, odd(i) ? "bad" : "good")) : [cell("없음", "empty")]));
  const end = { fine: "다섯 개가 그대로 왔습니다. 그래도 보낸 쪽은 잘 갔는지 모릅니다.", lost: "3번이 사라졌습니다. 받은 쪽도 보낸 쪽도 알려 주지 않습니다.", swap: "3번이 2번보다 먼저 왔습니다. 온 차례 그대로 건넵니다.", twice: "네트워크에서 2번이 복사되어 두 번 왔습니다. 걸러 내지 않습니다." }[kind];
  return [{ html: view(false, 0), text: "데이터 다섯 개를 보냅니다. 상대가 준비됐는지 먼저 묻지 않습니다." },
    { label: "모두 보내기", html: view(true, 0), text: "연결을 맺지 않고 바로 다 보냈습니다. 답도 기다리지 않습니다." },
    { label: "앞의 두 개 받기", html: view(true, 2), text: kind === "swap" ? "두 개가 왔는데 1번 다음이 3번입니다." : "1번과 2번이 왔습니다. 온 것부터 바로 프로그램에 건넵니다." },
    { label: "나머지도 받기", html: view(true, got.length), text: end }];
}

// 3. 헤더 8바이트. 체크섬은 IP 주소까지 넣어 실제와 같은 방법으로 구한다
const add16 = (a, b) => { const s = a + b; return (s & 0xffff) + (s >>> 16); };
const sum16 = (list) => list.reduce(add16, 0);
const flip = (x) => ~x & 0xffff;
const words = (bytes) => Array.from({ length: Math.ceil(bytes.length / 2) }, (_, i) => (bytes[2 * i] << 8) | (bytes[2 * i + 1] || 0));
const FROM = [192, 168, 0, 10], TO = [192, 168, 0, 1];
function header(src, dst, text) {
  const data = [...text].map((c) => c.charCodeAt(0)), length = 8 + data.length;
  const check = flip(sum16([...words(FROM), ...words(TO), 17, length, src, dst, length, ...words(data)])) || 0xffff;
  return { src, dst, length, check, data };
}
function headerFrames(text) {
  const h = header(50000, 53, text), part = [["보내는 포트", num(h.src).replace(",", "")], ["받는 포트", h.dst], ["길이", h.length], ["체크섬", hex(h.check)]];
  const view = (k) => cells(part.map(([name, v], i) => cell(i < k ? v : "?", i === k - 1 ? "on" : i < k ? "done" : "empty", name))) + group("보낼 데이터", cells(text ? [...text].map((c) => cell(c)) : [cell("없음", "empty")]));
  return [{ html: view(0), text: `${text ? `"${text}" ${text.length}글자를` : "데이터 없이"} 보냅니다. 앞에 붙는 헤더는 네 칸이고 한 칸이 2바이트입니다.` },
    { label: "보내는 포트 적기", html: view(1), text: "답을 돌려받을 포트입니다. 답이 필요 없으면 0으로 두어도 됩니다." },
    { label: "받는 포트 적기", html: view(2), text: "상대 컴퓨터의 어느 프로그램에 건넬지 적습니다. 53번은 DNS입니다." },
    { label: "길이 적기", html: view(3), text: `헤더 8바이트에 데이터 ${text.length}바이트를 더해 ${h.length}입니다.` },
    { label: "체크섬 적기", html: view(4) + score("헤더 2 × 4 = <b>8바이트</b>"), text: "오는 길에 깨졌는지 확인할 값을 적으면 끝입니다. 순서 번호도 확인 번호도 없습니다." }];
}

// 4. 체크섬
const SENT = [0x6869, 0xc350, 0x0035];
const BROKEN = { fine: SENT, bit: [SENT[0] ^ 0x0004, SENT[1], SENT[2]], swap: [SENT[1], SENT[0], SENT[2]] };
function checkFrames(kind) {
  const total = sum16(SENT), check = flip(total), got = BROKEN[kind], again = sum16([...got, check]);
  const row = (list, cls = () => "") => list.map((w, i) => `${bin(w)}  ${hex(w)}${cls(i)}`);
  const mark = (i) => (got[i] !== SENT[i] ? "  ← 바뀜" : "");
  return [{ html: code(row(SENT), -1), text: "데이터를 16자리씩 끊어 수로 봅니다. 실제로는 헤더와 IP 주소도 함께 더합니다." },
    { label: "모두 더하기", html: code([...row(SENT), `${bin(total)}  ${hex(total)}  합`], 3), text: "16자리를 넘어 올라간 1은 맨 아래에 다시 더합니다." },
    { label: "0과 1 뒤집기", html: code([`${bin(total)}  ${hex(total)}  합`, `${bin(check)}  ${hex(check)}  체크섬`], 1), text: "합의 0과 1을 뒤집은 값이 체크섬입니다. 데이터와 함께 보냅니다." },
    { label: "받은 쪽 보기", html: code([...row(got, mark), `${bin(check)}  ${hex(check)}  체크섬`], kind === "fine" ? -1 : got.map((w, i) => (w !== SENT[i] ? i : -1)).filter((i) => i >= 0)), text: { fine: "보낸 그대로 도착했습니다.", bit: "오는 길에 0 하나가 1로 바뀌었습니다.", swap: "앞의 두 칸이 서로 자리를 바꿔 도착했습니다." }[kind] },
    { label: "체크섬까지 더하기", html: code([`${bin(again)}  ${hex(again)}  합`], 0) + score(again === 0xffff ? "모두 1 → <b>받기</b>" : "0이 섞임 → <b>버리기</b>"), text: { fine: "모두 1이 나왔으니 깨지지 않았다고 보고 받습니다.", bit: "깨진 것을 알아챘습니다. 고치거나 다시 달라고 하지 않고 조용히 버립니다.", swap: "더하는 차례만 달라져 합이 같습니다. 잘못된 데이터인데도 받습니다." }[kind] }];
}

// 5. DNS. 말 한마디: [보낸 쪽 0 내 PC · 1 DNS 서버, 내용, 사라졌나]
const TALKS = {
  small: [[0, "example.com 주소는?"], [1, "192.0.2.10"]],
  tcp: [[0, "연결할까요?"], [1, "좋아요, 연결해요"], [0, "좋아요 + 주소는?"], [1, "192.0.2.10"]],
  big: [[0, "UDP: 주소를 모두 주세요"], [1, "UDP: 다 못 담아 잘랐어요"], [0, "TCP: 연결할까요?"], [1, "TCP: 좋아요, 연결해요"], [0, "TCP: 주소를 모두 주세요"], [1, "TCP: 전체 답"]],
  lost: [[0, "example.com 주소는?", true], [0, "example.com 주소는?"], [1, "192.0.2.10"]],
};
const rounds = (talk) => talk.filter((m) => m[0] === 1 && !m[2]).length;
function drawTalk(talk, k) {
  const h = 44 + talk.length * 42;
  return `<svg viewBox="0 0 340 ${h}" width="100%" style="max-width:460px" role="img" aria-label="내 PC와 DNS 서버가 주고받은 말">
    ${[[40, "내 PC"], [300, "DNS 서버"]].map(([x, t]) => `<line x1="${x}" y1="26" x2="${x}" y2="${h - 6}" style="stroke:var(--line-strong);stroke-width:1.5"/><text x="${x}" y="16" text-anchor="middle" style="font-size:13px;font-weight:600;fill:var(--ink)">${t}</text>`).join("")}
    ${talk.slice(0, k).map(([who, t, lost], i) => { const y = 62 + i * 42, a = who ? 294 : 46, b = lost ? 252 : who ? 46 : 294, c = lost ? "--orange" : i === k - 1 ? "--blue" : "--slate", s = who ? 1 : -1; return `<line x1="${a}" y1="${y}" x2="${b}" y2="${y}" style="stroke:var(${c});stroke-width:2"/>${lost ? `<text x="266" y="${y + 6}" text-anchor="middle" style="font-size:18px;font-weight:700;fill:var(--orange)">×</text>` : `<path d="M${b} ${y} l${8 * s} -5 v10 z" style="fill:var(${c})"/>`}<text x="170" y="${y - 8}" text-anchor="middle" style="font-size:13px;fill:var(--ink)">${t}</text>`; }).join("")}</svg>`;
}
function dnsFrames(kind) {
  const talk = TALKS[kind], n = rounds(talk);
  const say = { small: ["묻는 말도 짧고 답도 짧습니다. 하나씩이면 끝납니다."], tcp: ["TCP는 묻기 전에 연결부터 맺습니다."], big: ["답이 커서 UDP 하나에 다 담지 못했습니다. 잘렸다는 표시를 달아 보냅니다.", "잘렸다는 표시를 보고 TCP로 다시 묻습니다."], lost: ["물음이 사라졌습니다. UDP는 이 사실을 알려 주지 않습니다.", "기다려도 답이 없자 DNS 프로그램이 스스로 다시 묻습니다."] }[kind];
  const label = { small: ["묻기", "답 받기"], tcp: ["연결 청하기", "승낙 받기", "확인하고 묻기", "답 받기"], big: ["UDP로 묻기", "답 받기", "TCP 연결 청하기", "승낙 받기", "다시 묻기", "전체 답 받기"], lost: ["묻기", "다시 묻기", "답 받기"] }[kind];
  const text = (i) => i === talk.length - 1 ? { small: "한 번 오가고 끝났습니다. 연결을 맺고 끊는 일이 없습니다.", tcp: "연결을 맺느라 한 번 더 오갔습니다. 끊는 일은 따로 남아 있습니다.", big: "UDP로 한 번, TCP로 두 번 오갔습니다. 드물게 큰 답만 이렇게 받습니다.", lost: "다시 물어서 답을 받았습니다. 빠진 것을 챙기는 일은 프로그램 몫입니다." }[kind]
    : { small: [say[0]], tcp: [say[0], "연결이 됐습니다. 아직 묻지도 않았습니다.", "확인과 함께 이제야 묻습니다."], big: ["먼저 UDP로 짧게 묻습니다.", say[0], say[1], "연결이 됐습니다.", "같은 것을 TCP로 다시 묻습니다."], lost: say }[kind][i];
  return [{ html: drawTalk(talk, 0), text: "주소창에 이름을 치면 먼저 DNS 서버에 숫자 주소를 묻습니다." },
    ...talk.map((_, i) => ({ label: label[i], html: drawTalk(talk, i + 1) + (i === talk.length - 1 ? score(`오간 횟수 <b>${n}번</b>${kind === "lost" ? " · 기다린 시간 더하기" : ""}`) : ""), text: text(i) }))];
}

// 6. 언제 고르나. 20ms마다 하나씩 보내고, 가는 데 40ms가 걸리며, 3번이 사라진다
const GAP = 20, WAY = 40, LIMIT = 100, COUNT = 8, GONE = 3;
function arrive(tcp) {
  const sent = (n) => (n - 1) * GAP, at = (n) => sent(n) + WAY;
  // 뒤의 셋이 도착해 같은 확인이 세 번 오면 3번을 다시 보낸다
  const again = at(GONE + 3) + WAY + WAY;
  return Array.from({ length: COUNT }, (_, i) => {
    const n = i + 1, came = n === GONE ? (tcp ? again : null) : at(n);
    const given = came === null ? null : tcp && n > GONE ? Math.max(came, again) : came;
    return { n, came, given, late: given === null || given - sent(n) > LIMIT };
  });
}
function pickFrames([call, tcp]) {
  const list = arrive(tcp), late = list.filter((x) => x.late), ms = (v) => (v === null ? "안 옴" : `${v}`);
  const view = (k, judge) => `<div class="scroll"><table class="mx"><tr><th>번호</th><th>도착</th><th>프로그램이 받음</th></tr>${list.map((x) => `<tr><th>${x.n}</th><td>${k > 0 ? ms(x.came) : "-"}</td><td class="${judge && !(call ? x.late : x.given === null) ? "on" : ""}">${k > 1 ? ms(x.given) : "-"}</td></tr>`).join("")}</table></div>`;
  const wait = tcp ? "TCP는 순서를 지켜야 해서 3번이 올 때까지 4번부터 8번을 붙잡아 둡니다. 220에 한꺼번에 건넵니다." : "UDP는 온 것부터 바로 건넵니다. 3번이 없다는 것도 알려 주지 않습니다.";
  const end = call ? (tcp ? "소리는 0.1초 안에 와야 쓸 수 있습니다. 하나가 사라졌을 뿐인데 네 조각이 늦었습니다." : "소리는 0.1초 안에 와야 쓸 수 있습니다. 한 조각만 비고 통화는 이어집니다.") : tcp ? "조금 늦었지만 여덟 조각이 모두 순서대로 모였습니다. 파일을 그대로 쓸 수 있습니다." : "3번 조각이 비어 파일이 망가졌습니다. 다시 받는 일을 프로그램이 직접 만들어야 합니다.";
  return [{ html: view(0), text: `${call ? "목소리를" : "파일을"} 여덟 조각으로 나눠 0.02초마다 하나씩 보냅니다. 가는 데 0.04초가 걸립니다.` },
    { label: "도착한 때 보기", html: view(1), text: tcp ? "3번이 사라졌다가 220에 다시 왔습니다. 시간은 1,000분의 1초로 적었습니다." : "3번이 사라졌습니다. 시간은 1,000분의 1초로 적었습니다." },
    { label: "프로그램이 받은 때 보기", html: view(2), text: wait },
    { label: "쓸 수 있는지 보기", html: view(2, true) + score(call ? `늦거나 빠진 조각 <b>${late.length}개</b>` : `빠진 조각 <b>${list.filter((x) => x.given === null).length}개</b>`), text: end }];
}

const UDP = [
{ name: "포트로 나누기",
  head: "IP는 컴퓨터까지, 포트는 프로그램까지 데려다준다",
  sub: "한 컴퓨터에서 여러 프로그램이 함께 통신합니다. 도착한 데이터를 누구에게 줄지 포트 번호로 가릅니다.",
  show: () => choose([["모두 주인이 있을 때", [53, 5004, 7777, 5004]], ["주인이 없는 포트", [5004, 9999, 53]]], (p) => play(portFrames(p))),
  items: [
    ["UDP란", `<p>User Datagram Protocol의 줄임말입니다. IP가 해 주는 일에 포트 번호와 깨짐 확인만 더해 데이터를 보내는 약속입니다. 한 번에 보내는 데이터 한 덩어리를 데이터그램이라고 합니다.</p>`],
    ["보낸 덩어리 그대로 받는다", `<p>세 번 보내면 세 덩어리로 받습니다. 합치거나 나누지 않습니다. TCP는 이어진 글처럼 다뤄서 보낸 횟수와 받은 횟수가 다를 수 있습니다.</p>`],
    ["TCP와 포트가 겹쳐도 된다", `<p>TCP 53번과 UDP 53번은 따로입니다. DNS 서버는 둘 다 열어 둡니다.</p>`],
  ],
  sum: "IP 주소로 컴퓨터를 찾고, 포트 번호로 프로그램을 찾는다" },

{ name: "그냥 보내기",
  head: "연결도 확인도 없이 보내고 잊는다",
  sub: "네트워크에서는 데이터가 사라지기도 하고 순서가 바뀌기도 합니다. 그때 UDP가 무엇을 하는지 보세요.",
  show: () => choose([["잘 간 경우", "fine"], ["사라짐", "lost"], ["순서 바뀜", "swap"], ["두 번 도착", "twice"]], (k) => play(tripFrames(k))),
  items: [
    ["TCP와 견주기", `<div class="scroll"><table><tr><th></th><th>TCP</th><th>UDP</th></tr><tr><td>보내기 전 연결</td><td>맺는다</td><td>없다</td></tr><tr><td>사라지면</td><td>다시 보낸다</td><td>그대로 둔다</td></tr><tr><td>순서</td><td>맞춰 준다</td><td>온 대로 준다</td></tr><tr><td>보내는 양 조절</td><td>한다</td><td>안 한다</td></tr><tr><td>여러 곳에 한꺼번에</td><td>못 한다</td><td>할 수 있다</td></tr></table></div>`],
    ["믿을 수 없다는 말의 뜻", `<p>자주 잃어버린다는 뜻이 아닙니다. 잃어버려도 알려 주거나 다시 보내지 않는다는 뜻입니다.</p>`],
    ["보내는 양도 스스로 줄여야 한다", `<p>UDP는 네트워크가 막혀도 계속 보냅니다. 많이 보내는 프로그램이라면 <a href="../tcp-control/index.html">혼잡 제어</a>를 직접 갖춰야 합니다.</p>`],
  ],
  sum: "빠짐, 순서, 겹침을 챙기는 일은 모두 프로그램 몫이다" },

{ name: "헤더 8바이트",
  head: "데이터 앞에 붙는 것은 네 칸뿐이다",
  sub: "TCP 헤더는 적어도 20바이트입니다. UDP는 무엇만 남겼는지 한 칸씩 채워 보세요.",
  show: () => choose([["hi 보내기", "hi"], ["빈 데이터 보내기", ""]], (t) => play(headerFrames(t))),
  items: [
    ["얼마까지 담나", `<p>길이 칸이 2바이트라 65,535까지 적을 수 있습니다. IPv4에서는 IP 헤더 20바이트와 UDP 헤더 8바이트를 빼고 65,507바이트까지 담습니다.</p>`],
    ["크게 보내면 불리하다", `<p>보통 네트워크는 한 번에 1,500바이트까지 나릅니다. 더 크면 IP가 조각내어 보내는데, 조각 하나만 사라져도 전체를 못 씁니다. 그래서 대개 그보다 작게 보냅니다.</p>`],
    ["TCP에만 있는 칸", `<p>순서 번호, 확인 번호, 받을 수 있는 양, 연결 표시가 있습니다. <a href="../tcp/index.html">TCP 연결</a>에서 볼 수 있습니다.</p>`],
  ],
  sum: "보내는 포트, 받는 포트, 길이, 체크섬. 각 2바이트다" },

{ name: "깨진 것 알아채기",
  head: "모두 더한 값으로 깨졌는지 본다",
  sub: "체크섬은 데이터를 더해 만든 확인용 수입니다. 받은 쪽이 다시 더해 보고 맞지 않으면 버립니다.",
  show: () => choose([["제대로 도착", "fine"], ["한 자리가 바뀜", "bit"], ["두 칸이 뒤바뀜", "swap"]], (k) => play(checkFrames(k))),
  items: [
    ["고치지는 못한다", `<p>깨졌다는 것만 알 뿐 어느 자리가 깨졌는지는 모릅니다. 자리까지 찾아 고치는 방법은 <a href="../parity-hamming/index.html">해밍 코드</a>에서 다룹니다.</p>`],
    ["놓치는 경우도 있다", `<p>더하기만 하므로 칸의 순서가 바뀌거나, 늘어난 만큼 다른 칸이 줄면 알아채지 못합니다. 꼭 맞아야 하는 파일이라면 SHA-256 같은 값을 따로 견줍니다.</p>`],
    ["안 쓸 수도 있다", `<p>IPv4에서는 체크섬 칸을 0으로 두면 확인하지 않는다는 뜻입니다. 계산한 값이 마침 0이면 모두 1로 바꿔 보냅니다. IPv6에서는 특별한 경우가 아니면 꼭 써야 합니다.</p>`],
  ],
  sum: "체크섬은 깨진 것을 알아채고 버리게 할 뿐, 고치거나 다시 받아 주지 않는다" },

{ name: "DNS가 쓰는 까닭",
  head: "짧게 묻고 짧게 답할 때는 연결이 짐이 된다",
  sub: "DNS는 이름을 숫자 주소로 바꿔 주는 서비스입니다. 몇 번 오가는지 세어 보세요.",
  show: () => choose([["UDP로 묻기", "small"], ["TCP로 묻기", "tcp"], ["답이 크면", "big"], ["물음이 사라지면", "lost"]], (k) => play(dnsFrames(k))),
  items: [
    ["512바이트의 벽", `<p>처음 정한 DNS는 UDP 답을 512바이트까지만 담았습니다. 지금은 EDNS라는 확장으로 더 큰 답도 UDP로 받습니다. 조각나지 않도록 1,232바이트쯤으로 두는 경우가 많습니다.</p>`],
    ["TCP도 꼭 갖춘다", `<p>지금 표준은 DNS 서버와 프로그램이 UDP와 TCP를 모두 지원하라고 정합니다. 서버끼리 주소 목록을 통째로 옮기는 영역 전송도 TCP를 씁니다.</p>`],
    ["다시 묻는 일은 누가 하나", `<p>답이 없으면 DNS 프로그램이 잠시 기다렸다 다시 묻습니다. 같은 것을 두 번 물어도 탈이 없어 이렇게 할 수 있습니다.</p>`],
  ],
  sum: "한 번 묻고 한 번 답하면 끝나는 일에는 UDP가 알맞다" },

{ name: "언제 고르나",
  head: "늦게라도 다 와야 하나, 빠져도 제때 와야 하나",
  sub: "똑같이 3번 조각이 사라졌습니다. 통화와 파일에서 무엇이 나은지 견줘 보세요.",
  show: () => choose([["통화를 UDP로", [true, false]], ["통화를 TCP로", [true, true]], ["파일을 UDP로", [false, false]], ["파일을 TCP로", [false, true]]], (k) => play(pickFrames(k))),
  items: [
    ["앞이 막히면 뒤도 멈춘다", `<p>TCP는 빠진 것이 올 때까지 뒤에 온 것을 건네지 않습니다. 이것을 HOL 블로킹(head-of-line blocking)이라고 합니다.</p>`],
    ["무조건 빠른 것은 아니다", `<p>UDP가 선을 더 빨리 달리지는 않습니다. 연결하고 확인하고 기다리는 시간이 없을 뿐입니다. 큰 파일을 계속 보낼 때는 차이가 크지 않습니다.</p>`],
    ["필요한 만큼만 더하기", `<p>HTTP/3이 쓰는 QUIC은 UDP 위에 다시 보내기, 순서, 암호화, 보내는 양 조절을 직접 만들었습니다. 흐름마다 순서를 따로 챙겨 하나가 빠져도 다른 흐름은 멈추지 않습니다.</p>`],
  ],
  sum: "통화, 게임, 짧은 물음은 UDP. 파일, 웹 문서, 결제처럼 빠지면 안 되는 것은 TCP다" },
];
