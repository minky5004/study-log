// 그림의 내용(SCENES)과 설명 글(TCP)을 담는다. 번호와 상태 변화는 RFC 9293 을 따른다.
// 패킷: [버튼 이름, 보내는 쪽 c|s, 플래그, seq, ack, 데이터 길이, 클라이언트 상태, 서버 상태, 자막, 옵션]
// 기다림: [버튼 이름, "wait", 시간선에 적을 말, 클라이언트 상태, 서버 상태, 자막]
// 옵션: lost 가는 길에 사라짐 · re 다시 보냄 · old 예전에 보낸 것이 늦게 도착
window.SCENES = {
  open: { c: "CLOSED", s: "LISTEN", rows: [
    ["SYN 보내기", "c", "SYN", 100, null, 0, "SYN_SENT", "SYN_RECEIVED", "클라이언트: \"연결하고 싶어요. 제 번호는 100번부터예요.\"\n서버는 상대가 보낸 것이 자기에게 온다는 사실만 알았습니다."],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 101, 0, "ESTABLISHED", "SYN_RECEIVED", "서버: \"100번 잘 받았어요, 다음은 101번 주세요. 제 번호는 300번부터예요.\"\n클라이언트는 양쪽 방향이 다 된다는 것을 알았습니다. 서버는 아직 모릅니다."],
    ["ACK 보내기", "c", "ACK", 101, 301, 0, "ESTABLISHED", "ESTABLISHED", "클라이언트: \"300번 잘 받았어요, 다음은 301번 주세요.\"\n이제 서버도 자기 말이 상대에게 닿는다는 것을 알았습니다. 연결 완료."],
    ["데이터 5바이트 보내기", "c", "ACK · hello", 101, 301, 5, "ESTABLISHED", "ESTABLISHED", "데이터도 101번부터 시작합니다. 바로 앞의 ACK 는 번호를 쓰지 않았기 때문입니다."],
    ["받았다고 답하기", "s", "ACK", 301, 106, 0, "ESTABLISHED", "ESTABLISHED", "101 + 5바이트 = 106. 서버가 \"다음은 106번부터 주세요\" 라고 답했습니다."],
  ] },

  lostSyn: { c: "CLOSED", s: "LISTEN", rows: [
    ["SYN 보내기", "c", "SYN", 100, null, 0, "SYN_SENT", "LISTEN", "SYN 이 가는 길에 사라졌습니다. 서버는 아무 일도 없었던 상태 그대로입니다.", { lost: 1 }],
    ["답이 올 때까지 기다리기", "wait", "답이 없음 · 약 1초", "SYN_SENT", "LISTEN", "클라이언트는 사라졌는지, 늦는 건지 알 수 없습니다. 정해 둔 시간 동안 답이 없으면 사라진 것으로 봅니다."],
    ["SYN 다시 보내기", "c", "SYN", 100, null, 0, "SYN_SENT", "SYN_RECEIVED", "같은 100번으로 다시 보냅니다. 새 요청이 아니라 같은 요청의 재전송이기 때문입니다.", { re: 1 }],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 101, 0, "ESTABLISHED", "SYN_RECEIVED", "이번에는 닿았습니다. 여기서부터는 평소와 같습니다."],
    ["ACK 보내기", "c", "ACK", 101, 301, 0, "ESTABLISHED", "ESTABLISHED", "연결 완료. 사용자는 접속이 1초쯤 늦다고만 느낍니다."],
  ] },
  lostSynAck: { c: "CLOSED", s: "LISTEN", rows: [
    ["SYN 보내기", "c", "SYN", 100, null, 0, "SYN_SENT", "SYN_RECEIVED", "SYN 은 잘 닿았습니다."],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 101, 0, "SYN_SENT", "SYN_RECEIVED", "이번에는 서버의 답이 사라졌습니다. 클라이언트가 보기에는 SYN 이 사라진 것과 구별되지 않습니다.", { lost: 1 }],
    ["답이 올 때까지 기다리기", "wait", "양쪽 다 답이 없음 · 약 1초", "SYN_SENT", "SYN_RECEIVED", "클라이언트는 SYN 의 답을, 서버는 SYN+ACK 의 답을 기다립니다. 둘 다 재전송 타이머가 돌고 있습니다."],
    ["SYN+ACK 다시 보내기", "s", "SYN+ACK", 300, 101, 0, "ESTABLISHED", "SYN_RECEIVED", "서버의 타이머가 먼저 끝난 경우입니다. 클라이언트가 먼저라면 SYN 을 다시 보내고, 서버가 그에 다시 답합니다.", { re: 1 }],
    ["ACK 보내기", "c", "ACK", 101, 301, 0, "ESTABLISHED", "ESTABLISHED", "어느 쪽이 먼저든 결과는 같습니다. 연결 완료."],
  ] },
  lostAck: { c: "CLOSED", s: "LISTEN", rows: [
    ["SYN 보내기", "c", "SYN", 100, null, 0, "SYN_SENT", "SYN_RECEIVED", "SYN 은 잘 닿았습니다."],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 101, 0, "ESTABLISHED", "SYN_RECEIVED", "SYN+ACK 도 잘 닿았습니다. 클라이언트는 이미 연결됐다고 생각합니다."],
    ["ACK 보내기", "c", "ACK", 101, 301, 0, "ESTABLISHED", "SYN_RECEIVED", "마지막 ACK 가 사라졌습니다. 두 쪽의 생각이 어긋났습니다.\n클라이언트는 '연결됨', 서버는 아직 '확인 대기'입니다.", { lost: 1 }],
    ["데이터 5바이트 보내기", "c", "ACK · hello", 101, 301, 5, "ESTABLISHED", "ESTABLISHED", "데이터 패킷에도 ack=301 이 똑같이 들어 있습니다.\n서버는 이것으로 확인을 마치고 연결됩니다. 사라진 ACK 를 따로 다시 보낼 필요가 없었습니다."],
    ["받았다고 답하기", "s", "ACK", 301, 106, 0, "ESTABLISHED", "ESTABLISHED", "데이터도 무사히 받았습니다."],
  ] },

  three: { c: "CLOSED", s: "LISTEN", rows: [
    ["옛날 SYN 도착시키기", "c", "SYN", 90, null, 0, "CLOSED", "SYN_RECEIVED", "예전에 보냈다가 길에서 헤매던 SYN 이 이제야 도착했습니다.\n서버는 이것이 옛날 것인지 알 방법이 없습니다.", { old: 1 }],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 91, 0, "CLOSED", "SYN_RECEIVED", "서버는 평소처럼 답합니다. 하지만 아직 '연결됨'은 아닙니다. 상대의 확인을 기다립니다."],
    ["모르는 연결이라고 알리기", "c", "RST", 91, null, 0, "CLOSED", "LISTEN", "클라이언트: \"저는 그런 연결 모릅니다.\" RST(reset, 연결 취소)를 보냅니다.\n서버는 바로 LISTEN 으로 돌아갑니다. 잘못된 연결이 만들어지지 않았습니다."],
  ] },
  two: { c: "CLOSED", s: "LISTEN", rows: [
    ["옛날 SYN 도착시키기", "c", "SYN", 90, null, 0, "CLOSED", "ESTABLISHED", "2번짜리 규칙이라면 서버는 SYN 을 받고 답하는 순간 연결된 것으로 칩니다.\n상대가 정말 원하는지 확인하지 않았습니다.", { old: 1 }],
    ["SYN+ACK 보내기", "s", "SYN+ACK", 300, 91, 0, "CLOSED", "ESTABLISHED", "클라이언트는 연결을 원한 적이 없습니다. 그런데 서버는 연결됐다고 믿습니다."],
    ["서버가 데이터 보내기", "s", "ACK · 데이터", 301, 91, 5, "CLOSED", "ESTABLISHED", "받을 사람이 없는 연결에 메모리를 쓰고 데이터까지 보냅니다.\n서버의 번호 300 을 상대가 알아들었는지도 확인된 적이 없습니다."],
  ] },

  closeData: { c: "ESTABLISHED", s: "ESTABLISHED", rows: [
    ["FIN 보내기", "c", "FIN+ACK", 100, 300, 0, "FIN_WAIT_1", "CLOSE_WAIT", "클라이언트: \"저는 더 보낼 것이 없어요.\"\n'이제 그만 받겠다'가 아니라 '그만 보내겠다'는 뜻입니다."],
    ["알았다고 답하기", "s", "ACK", 300, 101, 0, "FIN_WAIT_2", "CLOSE_WAIT", "서버: \"알겠어요. 그런데 저는 아직 보낼 게 남았어요.\"\n한쪽 방향만 닫혔습니다. 이것을 half-close(반만 닫힘)라고 합니다."],
    ["남은 데이터 보내기", "s", "ACK · hello", 300, 101, 5, "FIN_WAIT_2", "CLOSE_WAIT", "반대 방향은 아직 열려 있어서 데이터가 정상으로 전달됩니다."],
    ["데이터 받았다고 답하기", "c", "ACK", 101, 305, 0, "FIN_WAIT_2", "CLOSE_WAIT", "클라이언트는 데이터는 못 보내도 '받았다'는 ACK 는 계속 보낼 수 있습니다."],
    ["서버도 FIN 보내기", "s", "FIN+ACK", 305, 101, 0, "TIME_WAIT", "LAST_ACK", "서버 프로그램이 close() 를 불렀습니다. 이제 서버도 보낼 것이 없습니다."],
    ["마지막 ACK 보내기", "c", "ACK", 101, 306, 0, "TIME_WAIT", "CLOSED", "서버는 바로 닫힙니다. 먼저 끊자고 한 클라이언트는 아직 닫히지 않습니다."],
    ["2MSL 기다리기", "wait", "2MSL 동안 기다림", "CLOSED", "CLOSED", "아무 일이 없으면 클라이언트도 닫힙니다. 왜 기다리는지는 'TIME_WAIT' 탭에서 봅니다."],
  ] },
  closeEmpty: { c: "ESTABLISHED", s: "ESTABLISHED", rows: [
    ["FIN 보내기", "c", "FIN+ACK", 100, 300, 0, "FIN_WAIT_1", "CLOSE_WAIT", "클라이언트: \"저는 더 보낼 것이 없어요.\""],
    ["ACK 와 FIN 을 한 번에 보내기", "s", "FIN+ACK", 300, 101, 0, "TIME_WAIT", "LAST_ACK", "서버도 보낼 것이 없어 바로 close() 했습니다. ACK 와 FIN 이 패킷 하나에 실렸습니다.\n그래서 실제로는 3번 만에 끝나는 경우도 많습니다."],
    ["마지막 ACK 보내기", "c", "ACK", 101, 301, 0, "TIME_WAIT", "CLOSED", "서버가 닫혔습니다."],
    ["2MSL 기다리기", "wait", "2MSL 동안 기다림", "CLOSED", "CLOSED", "클라이언트도 닫혔습니다."],
  ] },

  waitYes: { c: "FIN_WAIT_2", s: "CLOSE_WAIT", rows: [
    ["서버가 FIN 보내기", "s", "FIN+ACK", 300, 101, 0, "TIME_WAIT", "LAST_ACK", "4 way 의 세 번째 패킷부터 보겠습니다."],
    ["마지막 ACK 보내기", "c", "ACK", 101, 301, 0, "TIME_WAIT", "LAST_ACK", "하필 마지막 ACK 가 사라졌습니다. 서버는 자기 FIN 이 닿았는지 모릅니다.", { lost: 1 }],
    ["서버가 답을 기다리기", "wait", "답이 없음", "TIME_WAIT", "LAST_ACK", "서버의 재전송 타이머가 끝날 때까지 답이 없습니다. 클라이언트는 아직 TIME_WAIT 로 남아 있습니다."],
    ["FIN 다시 보내기", "s", "FIN+ACK", 300, 101, 0, "TIME_WAIT", "LAST_ACK", "클라이언트가 이 연결을 아직 기억하고 있어서 알아듣습니다.", { re: 1 }],
    ["ACK 다시 보내기", "c", "ACK", 101, 301, 0, "TIME_WAIT", "CLOSED", "서버가 정상으로 닫혔습니다. 클라이언트는 2MSL 을 처음부터 다시 셉니다."],
    ["2MSL 기다리기", "wait", "2MSL 동안 기다림", "CLOSED", "CLOSED", "양쪽 다 깔끔하게 닫혔습니다."],
  ] },
  waitNo: { c: "FIN_WAIT_2", s: "CLOSE_WAIT", rows: [
    ["서버가 FIN 보내기", "s", "FIN+ACK", 300, 101, 0, "FIN_WAIT_2", "LAST_ACK", "이번에는 TIME_WAIT 가 없다고 상상해 봅니다."],
    ["마지막 ACK 보내고 바로 닫기", "c", "ACK", 101, 301, 0, "CLOSED", "LAST_ACK", "클라이언트는 ACK 를 보내자마자 연결을 잊었습니다. 그런데 그 ACK 가 사라졌습니다.", { lost: 1 }],
    ["서버가 답을 기다리기", "wait", "답이 없음", "CLOSED", "LAST_ACK", "서버는 계속 답을 기다립니다."],
    ["FIN 다시 보내기", "s", "FIN+ACK", 300, 101, 0, "CLOSED", "LAST_ACK", "클라이언트에는 이 연결의 기록이 없습니다.", { re: 1 }],
    ["모르는 연결이라고 알리기", "c", "RST", 101, null, 0, "CLOSED", "CLOSED", "서버는 정상 종료 대신 '연결이 취소됐다(RST)'는 답을 받습니다.\n데이터는 다 주고받았는데도 깔끔하게 끝나지 못했습니다."],
  ] },
};

// 2026-12-14 이 PC(Windows 11 · OpenJDK 25.0.3)에서 실제로 실행하고 netstat -an -p TCP 로 찍은 결과
const LISTENING = ["127.0.0.1:18080", "0.0.0.0:0", "LISTENING"];
const pair = (c, s) => [["127.0.0.1:9891", "127.0.0.1:18080", c], ...(s ? [["127.0.0.1:18080", "127.0.0.1:9891", s]] : [])];
const SHOTS = [
  ["new ServerSocket(18080)", [LISTENING], "서버가 문을 열었습니다. 아직 손님은 없습니다."],
  ["new Socket(\"127.0.0.1\", 18080)", [LISTENING, ...pair("ESTABLISHED", "ESTABLISHED")], "서버가 accept() 를 부르기 전인데 양쪽 다 이미 ESTABLISHED 입니다.\n3 way handshake 는 자바가 아니라 운영체제가 끝냅니다."],
  ["server.accept()", [LISTENING, ...pair("ESTABLISHED", "ESTABLISHED")], "상태가 하나도 바뀌지 않았습니다.\naccept() 는 이미 완성된 연결을 꺼내 올 뿐입니다."],
  ["client.shutdownOutput()", [LISTENING, ...pair("FIN_WAIT_2", "CLOSE_WAIT")], "FIN 을 보냈고 ACK 까지 받았습니다. 반만 닫힌 상태입니다.\n이때 서버가 보낸 hello 를 클라이언트가 정상으로 읽었습니다."],
  ["conn.close()", [LISTENING, ...pair("TIME_WAIT")], "서버 쪽 줄은 사라졌고(CLOSED), 먼저 끊은 클라이언트 쪽만 TIME_WAIT 로 남았습니다."],
];

const picker = (name, options, start) => ({ name, show() {
  stage.innerHTML = `<div class="chips" id="pick"></div><div class="ladder" id="ladder"></div>`;
  options.forEach(([label, key]) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = label;
    b.onclick = () => {
      document.querySelectorAll("#pick button").forEach((x) => { x.classList.toggle("blue", x === b); x.setAttribute("aria-pressed", x === b); });
      ladder(SCENES[key], start);
    };
    $("#pick").append(b);
  });
  $("#pick button").click();
} });

const TCP = [
{ name: "연결하기",
  show() { stage.innerHTML = `<div class="ladder" id="ladder"></div>`; ladder(SCENES.open, "검은 버튼을 눌러 패킷을 보내 보세요."); },
  head: "서로의 말이 들리는지 확인하고 시작하자",
  sub: "TCP 는 데이터를 보내기 전에 패킷 3개를 먼저 주고받습니다. 이것이 3 way handshake 입니다. 버튼을 눌러 패킷을 하나씩 보내면서 양쪽 상태가 언제 바뀌는지 보세요.",
  items: [
    ["① 문제 — 인터넷은 전달을 보장하지 않는다", `<p>인터넷의 패킷(데이터를 나눠 담은 조각)은 사라지기도 하고, 순서가 바뀌기도 하고, 늦게 도착하기도 합니다.</p><p>TCP 는 바이트마다 <b>번호</b>를 붙여 이 문제를 풉니다. 빠진 번호는 다시 받고, 뒤바뀐 번호는 순서대로 맞춥니다. 그러려면 서로 <b>몇 번부터 시작하는지</b>를 먼저 알아야 합니다.</p>`],
    ["② 그래서 — 시작 번호를 주고받는다", `<ul><li><b>SYN</b>(synchronize, 맞추기) — "제 시작 번호는 이거예요"</li><li><b>ACK</b>(acknowledge, 확인) — "잘 받았어요, 다음은 이 번호 주세요"</li></ul>
      <p>양쪽이 각자 번호를 알리고(SYN 2개) 각자 확인을 받아야 하니(ACK 2개) 원래 할 말은 4개입니다. 서버가 자기 SYN 과 ACK 를 <b>패킷 하나에 합쳐서</b> 3번이 됩니다.</p>`],
    ["ack=101 은 왜 100 이 아닐까", `<p>ack 는 '받은 번호'가 아니라 <b>다음에 받고 싶은 번호</b>입니다.</p>
      <table><tr><th>패킷</th><th>번호를 얼마나 쓰나</th></tr><tr><td>SYN · FIN</td><td>1개 (데이터가 없어도)</td></tr><tr><td>데이터 5바이트</td><td>5개</td></tr><tr><td>ACK 만</td><td>0개</td></tr></table>
      <p>ACK 까지 번호를 쓰면 ACK 를 확인하는 ACK 가 또 필요해져 끝이 나지 않습니다.</p>`],
    ["시작 번호를 0 으로 하지 않는 이유", `<p>그림의 100, 300 은 보기 쉽게 정한 숫자이고, 실제로는 예측하기 어려운 32비트 숫자를 씁니다.</p><ul><li>같은 주소와 포트로 다시 연결했을 때 <b>이전 연결의 늦은 패킷</b>과 헷갈리지 않으려고</li><li>번호를 맞혀서 남의 연결에 <b>가짜 패킷을 끼워 넣는 공격</b>을 어렵게 하려고</li></ul>`],
  ],
  sum: "3 way handshake = 양쪽이 자기 시작 번호를 알리고, 그것이 닿았다는 확인을 받는 과정" },

picker2("패킷이 사라지면", [["SYN 잃어버리기", "lostSyn"], ["SYN+ACK 잃어버리기", "lostSynAck"], ["ACK 잃어버리기", "lostAck"]], "위에서 어떤 패킷을 잃어버릴지 고르고, 검은 버튼으로 진행해 보세요.", {
  head: "답이 없으면 다시 보낸다",
  sub: "3개 중 하나가 사라지면 어떻게 될까요? 잃어버릴 패킷을 골라 보세요. 마지막 ACK 가 사라졌을 때가 가장 재미있습니다.",
  items: [
    ["사라진 것을 어떻게 알까", `<p>알 수 없습니다. 그래서 <b>정해 둔 시간 동안 답이 없으면 사라진 것으로 봅니다.</b> 이 시간을 RTO(Retransmission TimeOut, 재전송 대기 시간)라고 합니다.</p><p>처음 연결할 때는 상대까지 왕복 시간이 얼마인지 모르니 표준은 <b>1초</b>로 시작하라고 권합니다(RFC 6298).</p>`],
    ["계속 실패하면", `<p>기다리는 시간을 <b>두 배씩</b> 늘립니다. 길이 막혀서 사라진 것이라면 자주 보낼수록 더 막히기 때문입니다. 이것을 지수 백오프(exponential backoff)라고 합니다.</p><pre>1초 → 2초 → 4초 → 8초 → 16초 → …</pre><p>실제 횟수는 운영체제마다 다릅니다. 현재 리눅스 문서의 기본값은 이렇습니다.</p>
      <table><tr><th></th><th>재전송</th><th>완전히 포기</th></tr><tr><td>SYN (<code>tcp_syn_retries</code>)</td><td>6번</td><td>약 131초</td></tr><tr><td>SYN+ACK (<code>tcp_synack_retries</code>)</td><td>5번</td><td>약 63초</td></tr></table>
      <p>최신 리눅스는 SYN 의 처음 몇 번을 두 배로 늘리지 않고 1초 간격으로 보내서, 단순히 두 배씩 더한 값과 다릅니다.</p>`],
    ["백엔드에서는 — 연결 타임아웃을 직접 정한다", `<p>죽은 서버로 연결하면 운영체제가 포기할 때까지 스레드가 오래 묶일 수 있습니다. 그래서 HTTP 클라이언트나 DB 커넥션 풀에 <b>connect timeout</b> 을 짧게 따로 둡니다.</p>`],
    ["ACK 만 있는 패킷은 왜 재전송하지 않나", `<p>ACK 는 번호를 쓰지 않아서 상대가 '받았다'고 답해 주지 않습니다. 닿았는지 알 수 없으니 재전송 타이머도 걸지 않습니다.</p><p>대신 <b>다음 패킷에도 같은 ack 번호가 들어갑니다.</b> 보낼 데이터가 없다면 서버가 SYN+ACK 를 다시 보내고, 클라이언트가 거기에 다시 ACK 합니다.</p>`],
    ["이 구조를 노린 공격 — SYN flood", `<p>SYN 만 잔뜩 보내고 마지막 ACK 를 일부러 안 보내면, 서버에 <code>SYN_RECEIVED</code> 상태가 쌓여 진짜 손님을 못 받게 됩니다.</p><p>대표적인 방어가 <b>SYN cookie</b> 입니다. 대기 목록에 저장하는 대신, 필요한 정보를 자기 시작 번호 안에 숨겨 보내고 ACK 가 돌아오면 그 번호로 복원합니다.</p>`],
  ],
  sum: "TCP 는 사라진 것을 알아내지 않는다. 답이 없으면 다시 보낼 뿐이다" }),

picker2("왜 2번이면 안 돼?", [["실제 규칙 (3번)", "three"], ["상상 속 규칙 (2번)", "two"]], "두 규칙에 똑같이 '옛날 SYN'을 도착시켜 비교해 보세요.", {
  head: "늦게 온 옛날 SYN 에 속지 않으려고",
  sub: "SYN 과 SYN+ACK 만으로 끝내면 더 빠를 텐데 왜 한 번 더 보낼까요? 길에서 헤매던 옛날 SYN 이 뒤늦게 도착하는 상황으로 두 규칙을 비교해 보세요. 2번짜리 규칙은 비교하려고 지어낸 것입니다.",
  items: [
    ["표준이 말하는 가장 큰 이유", `<p>TCP 표준(RFC 9293)은 3 way handshake 의 주된 이유를 <b>오래된 중복 연결 요청이 혼란을 일으키지 않게 하려는 것</b>이라고 설명합니다.</p><p>서버는 SYN 만 보고는 방금 보낸 것인지 옛날 것인지 구별할 수 없습니다. 그래서 상대에게 한 번 되물어 보고, 맞다는 답(ACK)이 와야 연결로 칩니다.</p>`],
    ["서버의 번호도 확인받아야 한다", `<p>2번으로 끝내면 확인되는 것은 클라이언트의 번호뿐입니다.</p><table><tr><th></th><th>2번</th><th>3번</th></tr><tr><td>클라이언트 → 서버 방향 확인</td><td>됨</td><td>됨</td></tr><tr><td>서버 → 클라이언트 방향 확인</td><td>서버는 모름</td><td>됨</td></tr></table>`],
    ["그럼 4번은?", `<p>됩니다. 하지만 서버의 ACK 와 SYN 을 합칠 수 있으니 <b>나눌 이유가 없습니다.</b></p><p>참고로 양쪽이 동시에 SYN 을 보내는 드문 경우(simultaneous open)도 표준에 정해져 있고, 이때는 패킷이 4개 오갑니다.</p>`],
  ],
  sum: "세 번째 패킷은 '정말 지금 연결하려는 것이 맞다'는 확인이다" }),

picker2("연결 끊기", [["서버에 보낼 것이 남음", "closeData"], ["남은 것이 없음", "closeEmpty"]], "서버의 상황을 고르고 FIN 을 보내 보세요.", {
  head: "보내는 길과 받는 길은 따로 닫는다",
  sub: "TCP 연결에는 길이 두 개 있습니다. 한쪽이 끊자고 해도 반대쪽에는 보낼 것이 남아 있을 수 있어서, 길마다 FIN 과 ACK 를 따로 주고받습니다. 그래서 4 way handshake 입니다.",
  items: [
    ["연결은 3번인데 끊기는 왜 4번일까", `<p>연결할 때 서버는 SYN 을 받자마자 자기 SYN 을 보낼 수 있어 ACK 와 합칩니다.</p><p>끊을 때는 다릅니다. ACK 는 <b>운영체제</b>가 바로 보내지만, FIN 은 <b>서버 프로그램이 close() 를 불러야</b> 나갑니다. 그 사이에 시간이 벌어져 둘로 나뉩니다. 벌어질 시간이 없으면 합쳐져서 3번에 끝나기도 합니다.</p>`],
    ["FIN 은 '그만 듣겠다'가 아니다", `<p><b>FIN</b>(finish)은 '나는 더 보낼 것이 없다'는 뜻입니다. 받는 것은 계속할 수 있습니다. 자바에서는 <code>shutdownOutput()</code> 이 보내는 길만 닫습니다.</p><p><code>close()</code> 는 프로그램이 읽는 것까지 그만두는 것이라, 그 뒤에 데이터가 더 오면 RST 로 답할 수 있습니다.</p>`],
    ["누가 먼저 끊어도 된다", `<p>그림은 클라이언트가 먼저 끊지만 서버가 먼저 끊어도 같습니다. 상태는 클라이언트 · 서버가 아니라 <b>먼저 끊은 쪽 · 나중에 끊은 쪽</b>으로 갈립니다.</p><table><tr><th>먼저 끊은 쪽</th><th>나중에 끊은 쪽</th></tr><tr><td>FIN_WAIT_1 → FIN_WAIT_2 → <b>TIME_WAIT</b></td><td><b>CLOSE_WAIT</b> → LAST_ACK</td></tr></table>`],
    ["백엔드에서는 — CLOSE_WAIT 가 쌓이면 내 코드를 의심한다", `<p><code>CLOSE_WAIT</code> 는 '상대는 끊었는데 <b>내 프로그램이 아직 close() 를 안 부른</b>' 상태입니다. 시간이 지나도 저절로 풀린다고 기대할 수 없습니다.</p><p>계속 늘어난다면 응답이나 커넥션을 닫지 않은 곳(누수)이 있는지 봅니다. 자바라면 <code>try-with-resources</code> 로 묶는 것이 기본입니다.</p>`],
  ],
  sum: "길이 두 개라서 FIN 도 두 개, ACK 도 두 개. 합칠 수 있으면 3번에도 끝난다" }),

picker2("TIME_WAIT", [["TIME_WAIT 있음 (실제)", "waitYes"], ["TIME_WAIT 없음 (상상)", "waitNo"]], "마지막 ACK 가 사라지는 상황입니다. 두 경우를 비교해 보세요.", {
  head: "다 끝났는데 왜 안 닫고 기다릴까",
  sub: "먼저 끊은 쪽은 마지막 ACK 를 보낸 뒤에도 한동안 남아 있습니다. 그 ACK 가 사라졌을 때 무슨 일이 생기는지 보면 이유가 보입니다. 'TIME_WAIT 없음'은 비교하려고 지어낸 것입니다.",
  items: [
    ["이유 1 — 마지막 ACK 가 사라질 수 있어서", `<p>마지막 ACK 는 잘 닿았는지 확인해 줄 패킷이 없습니다. 상대가 못 받았다면 FIN 을 다시 보낼 테니, 그때 <b>다시 답해 줄 수 있도록</b> 기다립니다.</p>`],
    ["이유 2 — 옛 패킷이 새 연결에 끼어들 수 있어서", `<p>바로 닫고 <b>같은 주소와 포트</b>로 새 연결을 만들면, 길에서 헤매던 옛 연결의 데이터가 도착해 새 연결의 데이터로 오해받을 수 있습니다.</p><p>옛 패킷이 모두 사라질 만큼 기다렸다가 그 포트를 다시 씁니다.</p>`],
    ["2MSL 은 몇 초일까", `<p><b>MSL</b>(Maximum Segment Lifetime)은 패킷이 인터넷에서 살아 있을 수 있는 최대 시간입니다. 표준은 2분으로 잡아서 2MSL 은 4분이지만, 실제 값은 운영체제가 정합니다.</p><table><tr><th></th><th>TIME_WAIT 길이</th></tr><tr><td>표준 (RFC 9293)</td><td>2 × 2분 = 4분</td></tr><tr><td>리눅스</td><td>60초 (커널 소스에 고정)</td></tr></table>
      <p>리눅스의 <code>tcp_fin_timeout</code> 도 기본값이 60초라 자주 헷갈리는데, 이것은 TIME_WAIT 가 아니라 프로그램이 이미 손을 뗀 연결이 <b>FIN_WAIT_2</b> 에 머무는 시간입니다.</p>`],
    ["백엔드에서는 — TIME_WAIT 가 많으면 문제일까", `<p>TIME_WAIT 자체는 정상입니다. 문제가 되는 것은 <b>같은 상대에게 짧은 연결을 아주 많이 만들 때</b>입니다. 먼저 끊은 쪽의 포트가 묶여 새 연결에 쓸 포트가 모자랄 수 있습니다.</p><p>커널 설정을 건드리기 전에 <b>연결을 재사용</b>하는 것이 먼저입니다. HTTP keep-alive 와 DB 커넥션 풀(HikariCP 등)이 handshake 비용과 TIME_WAIT 를 함께 줄여 줍니다.</p>`],
  ],
  sum: "TIME_WAIT 는 마지막 ACK 를 책임지고, 옛 패킷이 사라지기를 기다리는 시간이다" }),

{ name: "내 PC 에서 보기",
  show() {
    stage.innerHTML = `<div class="label">자바 코드 한 줄을 고르면 그 직후의 netstat 결과가 나옵니다</div><div id="shot"></div>`;
    SHOTS.forEach(([label, rows, text], i) => {
      const b = button(label, () => {
        document.querySelectorAll("#actions button").forEach((x) => x.classList.toggle("main", x === b));
        $("#shot").innerHTML = `<table class="mx"><tr><th>내 주소</th><th>상대 주소</th><th>상태</th></tr>${rows.map((r) => `<tr>${r.map((v, j) => `<td class="${j === 2 && v !== "LISTENING" ? "on" : ""}">${v}</td>`).join("")}</tr>`).join("")}</table>`;
        say(text);
      });
      b.classList.add("mono-btn");
      if (!i) b.click();
    });
  },
  head: "그림 속 상태가 진짜로 있는지 확인하기",
  sub: "자바로 서버와 클라이언트를 만들어 이 PC 에서 실제로 돌리고, 한 줄 실행할 때마다 netstat 으로 찍었습니다. 지어낸 값이 아닙니다. 9891 이 클라이언트, 18080 이 서버입니다.",
  items: [
    ["왜 SYN_SENT 나 LAST_ACK 는 안 보일까", `<p>같은 PC 안에서 주고받아 순식간에 지나갑니다. netstat 은 그 순간의 사진이라, 잠깐 머무는 상태는 거의 찍히지 않습니다.</p><p>반대로 <b>netstat 에 자꾸 보이는 상태</b>는 무언가를 오래 기다리고 있다는 뜻입니다.</p>`],
    ["직접 해 보려면", `<p>서버를 하나 켜 두고(예: 8080 포트의 Spring Boot) 브라우저로 접속한 뒤 확인합니다.</p><pre>netstat -ano | findstr :8080      (Windows)
ss -tan | grep 8080               (Linux)</pre><p>이름이 조금씩 다릅니다. 표준의 <code>SYN-RECEIVED</code> 를 리눅스 ss 는 <code>SYN-RECV</code>, <code>ESTABLISHED</code> 를 <code>ESTAB</code> 로 줄여 씁니다.</p>`],
    ["면접에서 물으면 이 순서로", `<ol><li>3 way 가 무엇인지 — SYN, SYN+ACK, ACK 로 <b>서로의 시작 번호</b>를 맞춘다</li><li>왜 3번인지 — 양쪽 방향을 확인하고 <b>옛 SYN</b> 을 걸러 낸다</li><li>왜 끊기는 4번인지 — 길이 두 개이고, FIN 은 <b>프로그램이 close() 할 때</b> 나간다</li><li>TIME_WAIT 는 왜 있는지 — <b>마지막 ACK 유실</b>과 <b>옛 패킷</b></li><li>실무 — CLOSE_WAIT 는 누수 의심, TIME_WAIT 는 연결 재사용</li></ol>`],
    ["참고한 자료", `<ul><li><a target="_blank" rel="noopener" href="https://www.rfc-editor.org/rfc/rfc9293.html">RFC 9293</a> — TCP 표준. 그림의 번호와 상태는 Figure 5 · 6 · 8 · 12 를 따랐습니다</li><li><a target="_blank" rel="noopener" href="https://www.rfc-editor.org/rfc/rfc6298.html">RFC 6298</a> — 재전송 타이머</li><li><a target="_blank" rel="noopener" href="https://www.kernel.org/doc/html/latest/networking/ip-sysctl.html">리눅스 커널 ip-sysctl 문서</a> — 재전송 횟수와 시간</li><li><a target="_blank" rel="noopener" href="https://github.com/gyoogle/tech-interview-for-developer">gyoogle/tech-interview-for-developer</a> — 주제를 고를 때 참고</li></ul>`],
  ],
  sum: "handshake 는 운영체제가 한다. 내 코드가 정하는 것은 언제 연결하고 언제 닫느냐다" },
];

// 선택 버튼이 있는 섹션에 설명 글을 붙인다
function picker2(name, options, start, doc) { return { ...picker(name, options, start), ...doc }; }
