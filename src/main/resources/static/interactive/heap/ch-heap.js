// 최대 힙을 배열 하나로 다룬다. i 의 부모는 (i - 1) / 2, 자식은 2i + 1 · 2i + 2
const up = (i) => (i - 1) >> 1;
const swap = (a, i, j) => a.map((v, k) => (k === i ? a[j] : k === j ? a[i] : v));
const slots = (n, i = 0) => (i < n ? [...slots(n, 2 * i + 1), i, ...slots(n, 2 * i + 2)] : []);
const BLANK = group("배열", cells([cell("빔", "empty")]));
// 트리와 배열을 함께 그린다. cap 을 넘기면 값이 늘고 줄어도 자리가 그대로다
function heapView(a, color = {}, cap = a.length) {
  if (!a.length) return BLANK;
  const order = slots(cap);
  return drawTree(a.map((v, i) => ({ id: i, t: v, d: Math.floor(Math.log2(i + 1)), x: cap > 1 ? order.indexOf(i) / (cap - 1) : 0.5, cls: color[i] || "" })), a.slice(1).map((_, k) => [up(k + 1), k + 1]))
    + group("배열", cells(a.map((v, i) => cell(v, color[i] || "", i))));
}
// 올리기 · 내리기. 한 번 견줄 때마다 한 줄씩 남긴다
function rise(a, i) {
  if (!i) return [];
  const p = up(i), move = a[i] > a[p], next = move ? swap(a, i, p) : a;
  return [{ a, i, p, move, next }, ...(move ? rise(next, p) : [])];
}
function sink(a, i, pick = Math.max) {
  const kids = [2 * i + 1, 2 * i + 2].filter((k) => k < a.length);
  if (!kids.length) return [];
  const best = kids.find((k) => a[k] === pick(...kids.map((x) => a[x]))), move = a[best] > a[i], next = move ? swap(a, i, best) : a;
  return [{ a, i, kids, best, move, next }, ...(move ? sink(next, best, pick) : [])];
}
const push = (a, v) => rise([...a, v], a.length).at(-1)?.next ?? [...a, v];
const moveLast = (a) => (a.length > 1 ? [a.at(-1), ...a.slice(1, -1)] : []);
const pop = (a) => { const b = moveLast(a); return sink(b, 0).at(-1)?.next ?? b; };

// 1. 들어온 순서와 급한 순서
const EVENTS = [3, 5, null, 9, 7, null, null, null];
function waitRoom(urgent, events = EVENTS) {
  let wait = [], out = [];
  return events.map((v) => {
    if (v !== null) { wait = [...wait, v]; return { v, wait, out }; }
    const who = urgent ? Math.max(...wait) : wait[0];
    wait = wait.filter((x) => x !== who); out = [...out, who];
    return { v: null, who, wait, out };
  });
}
function waitFrames(urgent) {
  const row = (name, list, last) => group(name, cells(list.length ? list.map((v, i) => cell(v, last && i === list.length - 1 ? "good" : "")) : [cell("없음", "empty")]));
  const log = waitRoom(urgent);
  return [{ html: row("기다리는 환자 · 급한 정도", []) + row("진료한 순서", []), text: `응급실에 환자가 옵니다. 숫자가 클수록 급합니다. ${urgent ? "가장 급한 환자부터" : "먼저 온 환자부터"} 진료합니다.` },
    ...log.map((e, k) => ({ label: e.v === null ? "진료하기" : `환자 ${e.v} 도착`, html: row("기다리는 환자 · 급한 정도", e.wait) + row("진료한 순서", e.out, e.v === null),
      text: e.v !== null ? `급한 정도가 ${e.v}인 환자가 왔습니다.` : `${josa(e.who, "을", "를")} 진료합니다. ${e.wait.some((x) => x > e.who) ? `더 급한 ${josa(Math.max(...e.wait), "이", "가")} 기다리고 있는데도 먼저 왔기 때문입니다.` : e.wait.length ? "기다리는 환자 가운데 가장 급합니다." : "이제 기다리는 환자가 없습니다."}${k === log.length - 1 ? ` 진료한 순서는 ${e.out.join(", ")}입니다.` : ""}` }))];
}

// 2. 규칙 검사
const LOOK = { yes: [90, 50, 80, 30, 40, 70], no: [90, 50, 80, 30, 60, 70], sorted: [90, 80, 70, 50, 40, 30] };
const breaks = (a) => a.findIndex((v, i) => i && v > a[up(i)]);
function ruleFrames(key) {
  const a = LOOK[key], bad = breaks(a), seen = a.slice(1, bad < 0 ? a.length : bad + 1).map((_, k) => k + 1);
  return [{ html: heapView(a), text: "모든 자식이 부모보다 크지 않은지 확인합니다. 아래 배열의 작은 숫자는 칸 번호입니다." },
    ...seen.map((i) => ({ label: `${josa(a[i], "과", "와")} 부모 견주기`, html: heapView(a, { [i]: i === bad ? "bad" : "good", [up(i)]: "on" }) + score(`${i}번 칸의 부모 (${i} - 1) ÷ 2 → <b>${up(i)}번 칸</b>`),
      text: i === bad ? `${josa(a[i], "이", "가")} 부모 ${a[up(i)]}보다 큽니다. 규칙이 깨졌으니 힙이 아닙니다.` : `${josa(a[i], "은", "는")} 부모 ${a[up(i)]}보다 작습니다.` })),
    ...(bad < 0 ? [{ label: "결과 보기", html: heapView(a, { 0: "good" }) + score("<b>최대 힙</b>이 맞음"), text: { yes: "모두 통과했으니 힙입니다. 70이 한 층 위의 50보다 크지만 부모와 자식 사이가 아니라 괜찮습니다.", sorted: "큰 것부터 정렬한 배열도 힙입니다. 하지만 힙이라고 해서 모두 정렬돼 있는 것은 아닙니다." }[key] }] : [])];
}

// 3. 넣기
const HEAP6 = [90, 70, 80, 30, 60, 50];
function pushFrames(v) {
  const first = [...HEAP6, v], steps = rise(first, HEAP6.length), end = push(HEAP6, v), stay = end.indexOf(v), moved = steps.filter((s) => s.move).length;
  return [{ html: heapView(HEAP6, {}, 7), text: `${josa(v, "을", "를")} 넣겠습니다.` },
    { label: "맨 끝에 놓기", html: heapView(first, { 6: "on" }), text: "먼저 맨 끝 칸에 놓습니다. 그래야 빈칸 없이 채워진 모양이 지켜집니다." },
    ...steps.map((s) => ({ label: "부모와 견주기", html: heapView(s.next, s.move ? { [s.p]: "on", [s.i]: "done" } : { [s.i]: "on", [s.p]: "done" }) + score(`자리를 바꾼 횟수 <b>${steps.slice(0, steps.indexOf(s) + 1).filter((x) => x.move).length}번</b>`),
      text: s.move ? `${josa(v, "이", "가")} 부모 ${s.a[s.p]}보다 크니 자리를 바꿉니다.` : `${josa(v, "이", "가")} 부모 ${s.a[s.p]}보다 작으니 여기서 멈춥니다.` })),
    { label: "끝", html: heapView(end, { [stay]: "good" }) + score(`견준 횟수 <b>${steps.length}번</b> · 자리를 바꾼 횟수 <b>${moved}번</b>`), text: stay === 0 ? `맨 위까지 올라갔습니다. 아무리 멀리 가도 층수를 넘지 않습니다.` : `${josa(v, "은", "는")} ${stay}번 칸에 자리 잡았습니다. ${moved ? "올라가는 길에 있는 값만 움직였습니다." : "다른 값은 움직이지 않았습니다."}` }];
}

// 4. 꺼내기
const HEAP7 = [90, 70, 80, 30, 60, 50, 20];
function popFrames(key) {
  if (key === "all") {
    let a = HEAP7, out = [];
    return [{ html: heapView(a, { 0: "on" }), text: "빌 때까지 맨 위를 꺼내 보겠습니다." }, ...HEAP7.map(() => {
      const top = a[0]; a = pop(a); out = [...out, top];
      return { label: `${top} 꺼내기`, html: heapView(a, { 0: "on" }, 7) + group("꺼낸 순서", cells(out.map((v, i) => cell(v, i === out.length - 1 ? "good" : "")))), text: a.length ? `${josa(top, "이", "가")} 나오고 ${josa(a[0], "이", "가")} 맨 위로 왔습니다.` : "모두 꺼냈습니다. 큰 것부터 나왔으니 정렬이 된 셈입니다. 이것이 힙 정렬의 생각입니다." };
    })];
  }
  const wrong = key === "small", start = moveLast(HEAP7), v = start[0], all = sink(start, 0, wrong ? Math.min : Math.max), steps = wrong ? all.slice(0, 1) : all, end = steps.at(-1).next, bad = breaks(end);
  return [{ html: heapView(HEAP7, { 0: "on" }), text: `가장 큰 값은 늘 맨 위에 있습니다. ${josa(HEAP7[0], "을", "를")} 꺼내겠습니다.` },
    { label: "마지막 값 올리기", html: heapView(start, { 0: "on" }, 7) + score(`꺼낸 값 <b>${HEAP7[0]}</b>`), text: `빈 맨 위에 마지막 값 ${josa(v, "을", "를")} 가져옵니다. 빈칸 없는 모양은 지켰지만 크기 규칙이 깨졌습니다.` },
    ...steps.map((s) => ({ label: "자식과 견주기", html: heapView(s.next, { [s.best]: "on", [s.i]: "done" }, 7) + score(`꺼낸 값 <b>${HEAP7[0]}</b>`),
      text: s.kids.length === 1 ? `자식이 ${s.a[s.kids[0]]} 하나뿐입니다. ${v}보다 크니 자리를 바꿉니다.` : `자식 ${josa(s.a[s.kids[0]], "과", "와")} ${s.a[s.kids[1]]} 가운데 ${wrong ? "작은" : "큰"} ${josa(s.a[s.best], "과", "와")} 자리를 바꿉니다.` })),
    wrong ? { label: "규칙 확인", html: heapView(end, { [bad]: "bad", [up(bad)]: "bad" }, 7), text: `${josa(end[bad], "이", "가")} 부모 ${end[up(bad)]}보다 큽니다. 작은 자식을 올리면 남은 큰 자식이 그 아래에 놓여 규칙이 깨집니다.` }
      : { label: "끝", html: heapView(end, { [end.indexOf(v)]: "good" }, 7) + score(`꺼낸 값 <b>${HEAP7[0]}</b> · 자리를 바꾼 횟수 <b>${steps.filter((s) => s.move).length}번</b>`), text: `더 내려갈 자식이 없습니다. 이제 맨 위에는 다음으로 큰 ${josa(end[0], "이", "가")} 있습니다.` }];
}

// 5. 한꺼번에 만들기
const RAW = [20, 30, 40, 50, 60, 70, 80];
function buildSteps(list, whole) {
  let a = whole ? list : list.slice(0, 1), swaps = 0;
  const at = whole ? list.map((_, i) => i).filter((i) => 2 * i + 1 < list.length).reverse() : list.map((_, i) => i).slice(1);
  return at.map((i) => {
    const steps = whole ? sink(a, i) : rise([...a, list[i]], i), before = whole ? a : [...a, list[i]], moves = steps.filter((s) => s.move);
    a = steps.at(-1)?.next ?? before; swaps += moves.length;
    return { i, v: before[i], a, moves: moves.length, swaps, end: a.indexOf(before[i]) };
  });
}
function buildFrames(whole) {
  const log = buildSteps(RAW, whole), n = RAW.length;
  return [{ html: whole ? heapView(RAW, paint(RAW.map((_, i) => i).filter((i) => 2 * i + 1 >= n), "done")) : heapView(RAW.slice(0, 1), {}, n) + group("넣을 값", cells(RAW.slice(1).map((v) => cell(v)))), text: whole ? "배열을 그대로 두고 트리로 봅니다. 맨 아래 넷은 자식이 없으니 이미 규칙을 지킵니다. 자식이 있는 마지막 값부터 거꾸로 내려보냅니다." : `${josa(RAW[0], "은", "는")} 넣었습니다. 나머지를 하나씩 넣습니다.` },
    ...log.map((s, k) => ({ label: whole ? `${s.v} 내려보내기` : `${s.v} 넣기`, html: heapView(s.a, { [s.end]: "good" }, n) + score(`자리를 바꾼 횟수 모두 <b>${s.swaps}번</b>`),
      text: (s.moves ? `${josa(s.v, "이", "가")} ${s.moves}층 ${whole ? "내려갔습니다" : "올라갔습니다"}.` : `${josa(s.v, "은", "는")} 그대로 둡니다.`) + (k === log.length - 1 ? (whole ? ` 끝났습니다. 많은 값이 조금만 움직여 모두 ${s.swaps}번입니다.` : ` 끝났습니다. 많은 값이 멀리 올라가 모두 ${s.swaps}번입니다.`) : "") }))];
}

// 6. 직접 세기. n 개를 모두 넣고 모두 꺼내며, 값을 견주거나 옮길 때마다 1 씩 센다
const mixed = (n) => { let s = 7; const a = Array.from({ length: n }, (_, i) => i + 1); for (let i = n - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WAYS = {
  plain: { name: "정렬하지 않은 배열", run(list) {
    const a = [], out = []; let put = 0, take = 0;
    for (const v of list) { a.push(v); put++; }
    while (a.length) { let m = 0; for (let i = 1; i < a.length; i++) { take++; if (a[i] > a[m]) m = i; } out.push(a[m]); a[m] = a.at(-1); a.pop(); take++; }
    return { put, take, out };
  } },
  sorted: { name: "정렬된 배열", run(list) {
    const a = [], out = []; let put = 0, take = 0;
    for (const v of list) { let lo = 0, hi = a.length; while (lo < hi) { const mid = (lo + hi) >> 1; put++; if (a[mid] < v) lo = mid + 1; else hi = mid; } put += a.length - lo + 1; a.splice(lo, 0, v); }
    while (a.length) { out.push(a.pop()); take++; }
    return { put, take, out };
  } },
  heap: { name: "힙", run(list) {
    const a = [], out = []; let put = 0, take = 0;
    for (const v of list) { let i = a.push(v) - 1; put++; while (i) { put++; if (a[i] <= a[up(i)]) break; [a[i], a[up(i)]] = [a[up(i)], a[i]]; put += 2; i = up(i); } }
    while (a.length) {
      out.push(a[0]); const last = a.pop(); take++; if (!a.length) break; a[0] = last;
      for (let i = 0; 2 * i + 1 < a.length;) { let k = 2 * i + 1; if (k + 1 < a.length) { take++; if (a[k + 1] > a[k]) k++; } take++; if (a[i] >= a[k]) break; [a[i], a[k]] = [a[k], a[i]]; take += 2; i = k; }
    }
    return { put, take, out };
  } },
};
function countFrames(n) {
  const list = mixed(n), rows = Object.values(WAYS).map((w) => ({ name: w.name, ...w.run(list) })), num = (x) => x.toLocaleString("ko-KR"), sum = (r) => r.put + r.take;
  const least = Math.min(...rows.map(sum));
  const table = (k) => `<div class="scroll"><table class="mx"><tr><th></th><th>넣기</th><th>꺼내기</th><th>모두</th></tr>${rows.map((r, i) => `<tr><th>${r.name}</th>${i < k ? `<td>${num(r.put)}</td><td>${num(r.take)}</td><td class="${k === 3 && sum(r) === least ? "on" : ""}">${num(sum(r))}</td>` : "<td>-</td><td>-</td><td>-</td>"}</tr>`).join("")}</table></div>`;
  const why = ["넣을 때는 끝에 놓기만 하지만, 꺼낼 때마다 전부 훑어 가장 큰 값을 찾습니다.", "꺼낼 때는 끝에서 떼기만 하지만, 넣을 때마다 뒤의 값을 밀어냅니다.", ""];
  const [a, b, h] = rows.map(sum), times = (x) => (x / h).toFixed(1);
  why[2] = h === least ? `넣을 때도 꺼낼 때도 한 줄기만 오르내립니다. 정렬하지 않은 배열은 힙의 ${times(a)}배, 정렬된 배열은 ${times(b)}배를 일했습니다.` : `값이 ${n}개뿐이면 힙이 오히려 더 많이 일합니다. 개수를 늘려 보세요.`;
  return [{ html: table(0), text: `섞인 값 ${num(n)}개를 모두 넣고, 큰 것부터 모두 꺼냅니다. 값을 견주거나 옮길 때마다 1씩 셉니다.` },
    ...rows.map((r, i) => ({ label: `${r.name} 세기`, html: table(i + 1), text: why[i] }))];
}

const HEAP = [
{ name: "급한 것부터",
  head: "먼저 온 것이 아니라 가장 급한 것이 먼저 나온다",
  sub: "응급실은 온 순서대로 진료하지 않습니다. 이렇게 우선순위가 높은 것부터 꺼내는 자료구조를 우선순위 큐라고 하고, 힙은 그것을 빠르게 만드는 방법입니다.",
  show: () => choose([["온 순서대로", false], ["급한 순서대로", true]], (k) => play(waitFrames(k))),
  items: [
    ["우선순위 큐와 힙은 같은 말일까", `<p>우선순위 큐는 "가장 급한 것을 꺼낸다"는 <b>약속</b>이고, 힙은 그 약속을 지키는 <b>구현 방법</b>입니다. 배열이나 연결 리스트로도 만들 수 있지만 보통 힙을 씁니다.</p>`],
    ["어디에 쓰일까", `<ul><li>운영체제가 우선순위 높은 작업을 고를 때</li><li>예약 시각이 가장 이른 작업을 꺼내는 타이머</li><li>가장 가까운 곳부터 넓혀 가는 다익스트라 알고리즘</li></ul>`],
    ["메모리의 힙과는 다르다", `<p>객체가 놓이는 메모리 영역도 힙이라고 부릅니다. 이름만 같을 뿐 이 자료구조와는 관계가 없습니다.</p>`],
  ],
  sum: "우선순위 큐는 가장 급한 것을 꺼내는 약속이고, 힙은 그것을 만드는 방법이다" },

{ name: "힙의 규칙",
  head: "부모가 자식보다 크거나 같기만 하면 된다",
  sub: "힙은 두 가지만 지킵니다. 위에서부터 왼쪽으로 빈칸 없이 채우고, 부모는 자식보다 작지 않아야 합니다. 토너먼트에서 이긴 사람이 위로 올라간 모양과 비슷합니다.",
  show: () => choose([["힙", "yes"], ["규칙이 깨진 것", "no"], ["정렬된 배열", "sorted"]], (k) => play(ruleFrames(k))),
  items: [
    ["배열 하나로 충분하다", `<p>빈칸이 없으니 칸 번호만으로 부모와 자식을 찾습니다.</p><table><tr><th></th><th>0번부터 쓸 때</th><th>1번부터 쓸 때</th></tr><tr><td>왼쪽 자식</td><td>2i + 1</td><td>2i</td></tr><tr><td>오른쪽 자식</td><td>2i + 2</td><td>2i + 1</td></tr><tr><td>부모</td><td>(i - 1) / 2</td><td>i / 2</td></tr></table><p>나눗셈은 소수점 아래를 버립니다. 1번부터 쓰면 식이 간단해질 뿐, 꼭 그래야 하는 것은 아닙니다. 자바의 <code>PriorityQueue</code>는 0번부터 씁니다.</p>`],
    ["최대 힙과 최소 힙", `<p>부모가 크거나 같으면 최대 힙, 작거나 같으면 최소 힙입니다. 맨 위에 최대 힙은 가장 큰 값이, 최소 힙은 가장 작은 값이 있습니다. 이 페이지는 최대 힙으로 보여 줍니다.</p>`],
    ["왼쪽과 오른쪽은 상관없다", `<p>형제끼리는 순서가 없습니다. 왼쪽이 작고 오른쪽이 커야 하는 이진 탐색 트리와 다른 점입니다. 같은 값이 여럿 있어도 됩니다.</p>`],
  ],
  sum: "힙은 빈칸 없이 채운 트리에서 부모와 자식 사이의 크기만 지킨다" },

{ name: "넣기",
  head: "맨 끝에 놓고 부모보다 크면 올라간다",
  sub: "새로 온 사람이 줄 끝에 섰다가 바로 위 사람보다 급하면 자리를 바꾸는 것과 같습니다. 세 값을 넣어 보세요.",
  show: () => choose([["85 넣기", 85], ["95 넣기", 95], ["20 넣기", 20]], (v) => play(pushFrames(v))),
  items: [
    ["왜 맨 끝에 놓을까", `<p>빈칸 없는 모양을 먼저 지키기 위해서입니다. 모양을 지켜 두면 고칠 것은 크기 규칙 하나뿐이고, 새 값에서 맨 위까지의 한 줄기만 보면 됩니다.</p>`],
    ["코드로 보면", `<pre>void push(int value) {
    int i = size++;
    heap[i] = value;
    while (i &gt; 0 &amp;&amp; heap[i] &gt; heap[(i - 1) / 2]) {
        swap(i, (i - 1) / 2);
        i = (i - 1) / 2;
    }
}</pre><p>배열이 꽉 찼을 때 늘리는 일은 뺐습니다.</p>`],
    ["걸리는 시간", `<p>올라가는 횟수는 트리의 높이를 넘지 않습니다. 빈칸 없이 채운 트리는 값이 100만 개여도 20층이라 O(log N)입니다.</p>`],
  ],
  sum: "끝에 놓고 부모보다 큰 동안 자리를 바꾼다" },

{ name: "꺼내기",
  head: "마지막 값을 맨 위로 옮기고 큰 자식과 바꾸며 내려간다",
  sub: "사장 자리가 비면 우선 맨 끝 사람을 앉히고, 더 알맞은 아랫사람과 차례로 바꾸는 식입니다. 작은 자식과 바꾸면 어떻게 되는지도 눌러 보세요.",
  show: () => choose([["하나 꺼내기", "one"], ["작은 자식과 바꾸면", "small"], ["모두 꺼내기", "all"]], (k) => play(popFrames(k))),
  items: [
    ["왜 큰 자식일까", `<p>올라간 값은 남은 형제의 부모가 됩니다. 둘 가운데 큰 쪽이 올라가야 형제보다 작지 않습니다. 최소 힙이라면 반대로 작은 자식과 바꿉니다.</p>`],
    ["코드로 보면", `<pre>int pop() {
    int top = heap[0];
    heap[0] = heap[--size];
    int i = 0;
    while (2 * i + 1 &lt; size) {
        int child = 2 * i + 1;
        if (child + 1 &lt; size &amp;&amp; heap[child + 1] &gt; heap[child]) child++;
        if (heap[i] &gt;= heap[child]) break;
        swap(i, child);
        i = child;
    }
    return top;
}</pre><p>비어 있을 때의 처리는 뺐습니다. <code>child + 1 &lt; size</code>가 없으면 오른쪽 자식이 없을 때 힙 밖의 값을 읽습니다.</p>`],
    ["보기만 하면 O(1)", `<p>가장 큰 값은 늘 0번 칸에 있으니 보기만 하는 일은 O(1)입니다. 꺼내면 자리를 다시 맞춰야 해서 O(log N)입니다.</p>`],
  ],
  sum: "맨 끝 값을 맨 위에 놓고, 더 큰 자식과 바꾸며 내려보낸다" },

{ name: "한꺼번에 만들기",
  head: "이미 있는 배열은 뒤에서부터 내려보내면 더 빠르다",
  sub: "값이 다 모여 있다면 하나씩 넣지 않아도 됩니다. 같은 일곱 개로 두 방법의 자리 바꾼 횟수를 견주어 보세요.",
  show: () => choose([["하나씩 넣기", false], ["뒤에서부터 내려보내기", true]], (k) => play(buildFrames(k))),
  items: [
    ["왜 차이가 날까", `<p>트리의 값은 절반쯤이 맨 아래층에 있습니다. 하나씩 넣으면 많은 아래층 값이 멀리 올라갈 수 있습니다. 내려보내는 방법에서는 아래층 값은 할 일이 없고, 멀리 갈 수 있는 것은 위층의 몇 개뿐입니다.</p>`],
    ["시간 복잡도", `<p>하나씩 넣으면 가장 나쁠 때 O(N log N), 뒤에서부터 내려보내면 O(N)입니다. 이렇게 배열을 힙으로 바꾸는 일을 <b>힙 만들기(heapify)</b>라고 합니다.</p>`],
    ["자바에서는", `<p><code>new PriorityQueue&lt;&gt;(list)</code>처럼 정렬되지 않은 목록을 통째로 넘기면 안에서 뒤에서부터 내려보내는 방법을 씁니다. 하나씩 <code>add</code>하면 매번 올라갑니다.</p>`],
  ],
  sum: "한꺼번에 만들 때는 뒤에서부터 내려보내 O(N)에 끝낸다" },

{ name: "얼마나 빠를까",
  head: "값이 많아질수록 차이가 벌어진다",
  sub: "같은 값을 모두 넣고 큰 것부터 모두 꺼내며, 견주거나 옮긴 횟수를 직접 셉니다. 개수를 바꿔 보세요.",
  show: () => choose([["10개", 10], ["100개", 100], ["1,000개", 1000]], (n) => play(countFrames(n))),
  items: [
    ["한 번씩의 시간", `<table><tr><th></th><th>넣기</th><th>가장 큰 값 꺼내기</th></tr><tr><td>정렬하지 않은 배열</td><td>O(1)</td><td>O(N)</td></tr><tr><td>정렬된 배열</td><td>O(N)</td><td>O(1)</td></tr><tr><td>힙</td><td>O(log N)</td><td>O(log N)</td></tr></table>`],
    ["힙이 못하는 일", `<p>힙은 맨 위만 압니다. 아무 값이나 찾으려면 모두 봐야 해서 O(N)이고, 범위로 찾거나 차례로 훑는 일도 할 수 없습니다. 그런 일에는 이진 탐색 트리가 맞습니다.</p>`],
    ["자바의 PriorityQueue", `<p>기본이 <b>최소 힙</b>이라 <code>poll()</code>은 가장 작은 값을 꺼냅니다. 큰 값부터 꺼내려면 <code>new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code>로 만듭니다. <code>for</code>문으로 훑으면 정렬된 순서가 아니라 배열에 놓인 순서로 나옵니다.</p>`],
    ["큰 값 10개만 뽑기", `<p>100만 개에서 큰 값 10개만 필요하면 크기 10짜리 <b>최소 힙</b>을 씁니다. 새 값이 맨 위보다 크면 맨 위를 빼고 넣습니다. 맨 위가 "뽑힌 10개 가운데 가장 작은 값"이라 바로 견줄 수 있습니다. 전체를 정렬하지 않아도 됩니다.</p>`],
  ],
  sum: "넣기와 꺼내기가 둘 다 O(log N)이라 섞여 일어날 때 빠르다" },
];
