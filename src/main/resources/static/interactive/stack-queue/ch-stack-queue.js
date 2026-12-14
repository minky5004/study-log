const line = (list, cls = () => "") => cells(list.length ? list.map((x, i) => cell(x, cls(i))) : [cell("빔", "empty")]);

// 1. 직접 넣고 빼기
function tryPlay(isStack) {
  let list = [], out = [], n = 1;
  $("#actions").innerHTML = "";
  button("넣기", () => { list.push(n); draw(`${n++}번을 넣었습니다.`); }, true);
  const take = button("빼기", () => {
    const x = isStack ? list.pop() : list.shift();
    out.push(x);
    draw(`${x}번이 나왔습니다. ${isStack ? "가장 나중에 넣은 것입니다." : "가장 먼저 넣은 것입니다."}`);
  });
  button("처음부터", () => { list = []; out = []; n = 1; draw(); });
  function draw(text) {
    $("#scene").innerHTML = group(isStack ? "스택 — 오른쪽 끝이 맨 위" : "큐 — 왼쪽이 맨 앞", line(list, (i) => (i === (isStack ? list.length - 1 : 0) ? "on" : ""))) + group("나온 순서", line(out, () => "done"));
    take.disabled = !list.length;
    say(text || "세 개를 넣고 세 개를 빼 보세요. 파란 칸이 다음에 나올 값입니다.");
  }
  draw();
}

// 2. 배열로 만든 큐 — 크기 4, A B C 넣고 두 번 빼고 D E 넣기
const JOB = ["+A", "+B", "+C", "-", "-", "+D", "+E"];
function ringFrames(ring) {
  const a = Array(4).fill(null);
  let head = 0, size = 0, moved = 0;
  const draw = (on) => cells(a.map((x, i) => cell(x ?? "·", i === on ? "good" : x ? "" : "empty", ring ? `${i}번${i === head ? " 앞" : ""}` : `${i}번`))) + score(`들어 있는 값 <b>${size}</b> · 당긴 값 <b>${moved}</b>`);
  return [{ html: draw(-1), text: ring ? "앞이 몇 번 칸인지를 기억해 둡니다. 값은 움직이지 않습니다." : "맨 앞은 늘 0번 칸이라고 정했습니다." }, ...JOB.map((job) => {
    if (job === "-") {
      const x = a[head];
      a[head] = null; size--;
      if (ring) head = (head + 1) % 4;
      else { for (let i = 0; i < size; i++) a[i] = a[i + 1]; a[size] = null; moved += size; }
      return { label: "빼기", html: draw(-1), text: ring ? `${x}가 나왔습니다. 앞 위치만 ${head}번으로 옮겼습니다.` : `${x}가 나왔습니다. 빈 앞자리를 메우려고 남은 값 ${size}개를 한 칸씩 당겼습니다.` };
    }
    const at = (head + size) % 4, wrap = ring && at < head;
    a[at] = job[1]; size++;
    return { label: `${job[1]} 넣기`, html: draw(at), text: wrap ? `3번 다음 칸은 (3 + 1) % 4 = 0번입니다. 비어 있던 앞쪽 칸을 다시 씁니다.` : `${at}번 칸에 넣었습니다.` };
  })];
}

// 3. 괄호 짝 맞추기
const PAIR = { ")": "(", "]": "[", "}": "{" };
function bracketFrames(text) {
  const st = [], frames = [];
  const draw = (i, cls) => cells([...text].map((c, k) => cell(c, k === i ? cls : k < i ? "done" : ""))) + group("스택", line(st, (i) => (i === st.length - 1 ? "on" : "")));
  frames.push({ html: draw(-1), text: "여는 괄호는 넣고, 닫는 괄호를 만나면 맨 위를 꺼내 짝인지 봅니다." });
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (!PAIR[c]) { st.push(c); frames.push({ label: "다음 글자", html: draw(i, "on"), text: "여는 괄호입니다. 스택에 넣습니다." }); continue; }
    const top = st.pop();
    if (top !== PAIR[c]) {
      frames.push({ label: "다음 글자", html: draw(i, "bad"), text: top ? `맨 위는 ${top} 인데 ${c} 가 왔습니다. 짝이 맞지 않습니다.` : "꺼낼 것이 없습니다. 여는 괄호보다 닫는 괄호가 먼저 왔습니다." });
      return frames;
    }
    frames.push({ label: "다음 글자", html: draw(i, "good"), text: "맨 위와 짝이 맞습니다. 꺼냅니다." });
  }
  frames.push({ label: "끝났는지 확인", html: draw(text.length), text: st.length ? "글자는 끝났는데 스택에 남은 괄호가 있습니다. 닫지 않은 괄호입니다." : "글자가 끝났고 스택도 비었습니다. 짝이 모두 맞습니다." });
  return frames;
}

// 4. 스택 두 개로 만든 큐
const STEPS = ["+1", "+2", "-", "+3", "-", "-"];
function twoFrames(careful) {
  const inn = [], out = [], got = [];
  let moved = 0;
  const draw = () => groups([group("받는 스택", line(inn)), group("꺼내는 스택", line(out))]) + group("나온 순서", line(got, (i) => (got[i] === i + 1 ? "good" : "bad"))) + score(`옮긴 횟수 <b>${moved}</b>`);
  return [{ html: draw(), text: "넣을 때는 받는 스택에, 뺄 때는 꺼내는 스택에서 합니다. 두 스택 모두 오른쪽이 맨 위입니다." }, ...STEPS.map((s) => {
    if (s !== "-") { inn.push(Number(s[1])); return { label: `${s[1]} 넣기`, html: draw(), text: "받는 스택에 넣었습니다." }; }
    const move = inn.length && (!careful || !out.length), left = out.length;
    if (move) while (inn.length) { out.push(inn.pop()); moved++; }
    got.push(out.pop());
    const right = got.at(-1) === got.length;
    return { label: "빼기", html: draw(), text: !right ? (left ? "꺼내는 스택에 값이 남아 있는데 그 위에 옮겨 담아서, 나중에 넣은 값이 먼저 나왔습니다." : "앞에서 순서가 섞여 늦게 나왔습니다.")
      : move ? "꺼내는 스택이 비어 있어 모두 옮겼습니다. 옮기면서 순서가 뒤집혀 먼저 넣은 값이 맨 위로 왔습니다." : "꺼내는 스택에 남은 값이 있어 옮기지 않고 바로 뺐습니다." };
  })];
}

// 5. 되돌리기와 다시 하기
function undoPlay() {
  const WORDS = "가나다라마바사아자차";
  let done = [], undone = [], n = 0;
  stage.innerHTML = `<div id="scene"></div>`;
  const write = button("글자 쓰기", () => { const lost = undone.length; done.push(WORDS[n++ % WORDS.length]); undone = []; draw(lost ? "새로 쓰면 다시 하기에 쌓인 것은 사라집니다. 이미 다른 길로 갔기 때문입니다." : "한 일을 '되돌리기 스택'에 쌓았습니다."); }, true);
  const undo = button("되돌리기", () => { undone.push(done.pop()); draw("가장 최근에 한 일을 꺼내 '다시 하기 스택'으로 옮겼습니다."); });
  const redo = button("다시 하기", () => { done.push(undone.pop()); draw("방금 되돌린 일을 꺼내 다시 했습니다."); });
  function draw(text) {
    $("#scene").innerHTML = `<b style="font-size:24px;min-height:36px">${done.join("") || "&nbsp;"}</b>` + groups([group("되돌리기 스택", line(done)), group("다시 하기 스택", line(undone))]);
    undo.disabled = !done.length; redo.disabled = !undone.length; write.disabled = done.length > 7;
    say(text);
  }
  draw("글자를 몇 개 쓰고 되돌려 보세요. 문서 편집기의 Ctrl+Z와 같습니다.");
}

const STACK_QUEUE = [
{ name: "넣고 빼기",
  head: "나중 것이 먼저, 먼저 것이 먼저",
  sub: "스택은 접시 쌓기입니다. 위에 올리고 위에서 꺼냅니다. 큐는 식당 앞 줄입니다. 뒤에 서고 앞에서 들어갑니다.",
  show: () => choose([["스택", 1], ["큐", 0]], tryPlay),
  items: [
    ["두 규칙의 이름", `<table><tr><th></th><th>규칙</th><th>넣기</th><th>빼기</th></tr><tr><td><b>스택</b></td><td>LIFO — 나중에 넣은 것이 먼저</td><td>push</td><td>pop</td></tr><tr><td><b>큐</b></td><td>FIFO — 먼저 넣은 것이 먼저</td><td>enqueue</td><td>dequeue</td></tr></table><p>빼지 않고 다음에 나올 값을 보기만 하는 것은 peek이라고 합니다.</p>`],
    ["일부러 불편하게 만든 자료구조", `<p>배열로도 다 할 수 있는 일입니다. 스택과 큐는 오히려 <b>넣고 빼는 곳을 끝으로 제한</b>합니다.</p><p>제한이 있으면 코드를 읽는 사람이 '여기서는 순서대로 처리하는구나'를 바로 알 수 있고, 중간을 잘못 건드리는 실수도 막아 줍니다.</p>`],
    ["배열로 만든 스택", `<p>배열 하나와 맨 위 위치만 있으면 됩니다. 끝에서만 넣고 빼니 밀거나 당길 값이 없어 모두 <b>O(1)</b>입니다.</p><pre>넣기: 배열[위] = 값, 위 = 위 + 1
빼기: 위 = 위 − 1, 배열[위]를 돌려주기</pre><p>'위'를 <b>다음에 넣을 칸</b>으로 정하면 0에서 시작하고, <b>지금 맨 위 칸</b>으로 정하면 −1에서 시작합니다. 둘을 섞으면 한 칸씩 어긋납니다.</p>`],
  ],
  sum: "스택은 가장 최근 것부터, 큐는 온 순서대로 꺼낸다" },

{ name: "둥근 큐",
  head: "값을 당기지 말고 '앞'을 옮긴다",
  sub: "배열로 큐를 만들면 앞에서 뺄 때마다 빈자리가 생깁니다. 값을 당겨 메우는 방법과, 앞의 위치를 옮기는 방법을 비교해 보세요.",
  show: () => choose([["값을 당기기", 0], ["앞 위치 옮기기", 1]], (r) => play(ringFrames(r))),
  items: [
    ["원형 큐", `<p>끝에 닿으면 0번 칸으로 돌아가 배열을 고리처럼 쓰는 것을 <b>원형 큐</b>라고 합니다. 돌아가는 계산은 나머지 하나로 됩니다.</p><pre>다음 칸 = (지금 칸 + 1) % 칸 수</pre><p>값이 움직이지 않으니 넣기와 빼기가 모두 O(1)입니다. 당기는 방법은 빼기 한 번이 O(n)입니다.</p>`],
    ["비었을 때와 꽉 찼을 때", `<p>앞 위치와 다음에 넣을 위치만 기억하면, 비었을 때도 꽉 찼을 때도 <b>둘이 같은 칸</b>을 가리켜 구별할 수 없습니다. 그래서 개수를 따로 세거나, 한 칸을 일부러 비워 둡니다. 이 그림은 개수를 셉니다.</p>`],
    ["직접 재 보았습니다", `<p>값 10만 개를 앞에서부터 모두 뺐습니다(2026년 11월, 제 PC, 자바 25).</p><table><tr><th>방법</th><th>걸린 시간</th></tr><tr><td>뺄 때마다 당기기</td><td>약 100ms</td></tr><tr><td>원형 배열</td><td>1ms 미만</td></tr></table>`],
  ],
  sum: "배열을 고리처럼 쓰면 큐의 넣기와 빼기가 모두 O(1)이 된다" },

{ name: "괄호 짝 맞추기",
  head: "가장 최근에 연 것부터 닫는다",
  sub: "코드 편집기는 괄호가 빠진 것을 어떻게 알까요? 스택 하나로 왼쪽부터 한 글자씩 확인합니다.",
  show: () => choose(["(()[])", "([)]", "())(", "(()"].map((x) => [x, x]), (x) => play(bracketFrames(x))),
  items: [
    ["개수만 세면 안 되는 이유", `<p><code>([)]</code>는 여는 괄호와 닫는 괄호의 수가 같지만 틀렸습니다. 가장 <b>최근에 연 괄호가 무엇인지</b>를 알아야 해서 스택이 어울립니다.</p>`],
    ["틀린 경우는 세 가지", `<ul><li>꺼냈는데 짝이 다르다</li><li>꺼낼 것이 없다 (닫는 괄호가 더 많다)</li><li>끝났는데 남아 있다 (여는 괄호가 더 많다)</li></ul><p>마지막 경우를 확인하지 않는 실수가 흔합니다.</p>`],
  ],
  sum: "'가장 최근 것과 짝짓기'가 필요하면 스택을 떠올린다" },

{ name: "스택 두 개로 큐",
  head: "두 번 뒤집으면 원래 순서가 된다",
  sub: "스택만 두 개 있을 때 큐를 만들 수 있을까요? 언제 옮기느냐가 중요합니다. 두 방법으로 1, 2, 3이 순서대로 나오는지 확인해 보세요.",
  show: () => choose([["비었을 때만 옮기기", 1], ["뺄 때마다 옮기기", 0]], (c) => play(twoFrames(c))),
  items: [
    ["왜 되는 걸까", `<p>스택은 순서를 뒤집습니다. 한 번 더 뒤집으면 원래 순서로 돌아옵니다. 다만 꺼내는 스택에 값이 남아 있을 때 옮기면 새 값이 그 위에 올라가 순서가 깨집니다.</p>`],
    ["빼기가 느려지지 않을까", `<p>옮기는 순간의 빼기는 O(n)입니다. 하지만 값 하나가 옮겨지는 것은 <b>평생 한 번</b>뿐입니다. 값 n개를 모두 넣고 빼도 옮기는 횟수는 n번이라, 빼기 한 번은 <b>분할 상환 O(1)</b>입니다.</p>`],
  ],
  sum: "꺼내는 스택이 비었을 때만 옮긴다. 값마다 한 번씩만 옮겨지니 평균은 O(1)이다" },

{ name: "되돌리기",
  head: "Ctrl+Z는 스택 두 개로 만든다",
  sub: "글자를 쓰고, 되돌리고, 다시 해 보세요. 되돌린 뒤에 새 글자를 쓰면 무슨 일이 생기는지도 확인해 보세요.",
  show: undoPlay,
  items: [
    ["어디에 쓰일까", `<table><tr><th>스택 — 가장 최근 것부터</th><th>큐 — 온 순서대로</th></tr><tr><td>함수 호출(콜 스택)</td><td>프린터 대기열</td></tr><tr><td>되돌리기, 브라우저 뒤로 가기</td><td>서버가 요청을 차례로 처리하기</td></tr><tr><td>깊이 우선 탐색(DFS)</td><td>너비 우선 탐색(BFS)</td></tr></table>`],
    ["양쪽 끝을 다 쓰는 덱", `<p>앞뒤 어디서든 넣고 뺄 수 있는 것을 <b>덱</b>(deque)이라고 합니다. 한쪽만 쓰면 스택, 반대쪽으로 빼면 큐가 됩니다. 그래서 많은 언어가 덱 하나로 둘을 모두 제공합니다.</p>`],
  ],
  sum: "'가장 최근 것부터 취소'가 필요하면 스택, '온 순서대로 처리'가 필요하면 큐다" },
];
