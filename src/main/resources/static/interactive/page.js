// 누르는 페이지들이 함께 쓰는 부분. 페이지마다 탭 목록만 만들어 openPage 에 넘긴다
// 탭: { name 탭 이름, head 제목, sub 설명, items [[카드 제목, 본문 HTML]], sum 한 줄 정리, show() 그림을 그리는 함수 }
const $ = (s) => document.querySelector(s);
const stage = $("#stage");
const say = (t) => ($("#caption").textContent = t);

// 값 한 칸 · 칸 줄 · 이름 붙은 상자 · 상자 줄 · 점수
const cell = (v, cls = "", small = "") => `<span class="cell ${cls}">${v}${small === "" ? "" : `<small>${small}</small>`}</span>`;
const cells = (list) => `<div class="cells">${list.join("")}</div>`;
const group = (label, html) => `<div class="group"><span class="label">${label}</span>${html}</div>`;
const groups = (list) => `<div class="groups">${list.join("")}</div>`;
const score = (html) => `<div class="score">${html}</div>`;
// 받침에 맞는 조사를 붙인다. 숫자는 읽는 소리로 가른다: josa(3, "을", "를") → 3을
const josa = (word, closed, open) => {
  const c = String(word).at(-1);
  return word + ((/\d/.test(c) ? "013678".includes(c) : (c.charCodeAt(0) - 0xac00) % 28 > 0) ? closed : open);
};
// 코드 몇 줄. 지금 실행하는 줄(now)을 파랗게 칠한다
const code = (lines, now) => `<div class="code">${lines.map((x, i) => `<div class="${[now].flat().includes(i) ? "on" : ""}">${x}</div>`).join("")}</div>`;

function button(label, fn, main = false) {
  const b = document.createElement("button");
  b.textContent = label;
  if (main) b.className = "main";
  b.onclick = fn;
  $("#actions").append(b);
  return b;
}

// 그림 위의 선택 버튼. 첫 번째를 고른 채로 시작한다
function choose(options, pick) {
  stage.innerHTML = `<div class="chips" id="pick"></div><div id="scene"></div>`;
  options.forEach(([label, key]) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = label;
    b.onclick = () => {
      document.querySelectorAll("#pick button").forEach((x) => { x.classList.toggle("blue", x === b); x.setAttribute("aria-pressed", x === b); });
      pick(key);
    };
    $("#pick").append(b);
  });
  $("#pick button").click();
}

// 버튼을 누를 때마다 한 장면씩 넘긴다. 장면: { label 이 장면으로 넘어오는 버튼 이름, html, text }
function play(frames) {
  let n = 0;
  if (!$("#scene")) stage.innerHTML = `<div id="scene"></div>`;
  $("#actions").innerHTML = "";
  const next = button("", () => { n++; draw(); }, true);
  button("처음부터", () => { n = 0; draw(); });
  function draw() {
    $("#scene").innerHTML = frames[n].html;
    say(frames[n].text);
    next.disabled = !frames[n + 1];
    next.textContent = frames[n + 1] ? frames[n + 1].label : "끝";
  }
  draw();
}

function openPage(tabs) {
  // 노트 안에 끼워 넣었을 때는 바깥 화면이 제목과 길 안내를 이미 갖고 있다
  if (parent !== window) {
    document.documentElement.className = "embedded";
    // 탭 이동이 바깥 화면의 방문 기록에 쌓이면 뒤로 가기가 글을 떠나지 못한다
    $("#tabs").onclick = (e) => {
      if (!e.target.hash) return;
      e.preventDefault();
      location.replace(e.target.hash);
    };
  }
  function go(hash) {
    const now = tabs[hash.slice(1)] ? Number(hash.slice(1)) : 0, tab = tabs[now];
    $("#tabs").innerHTML = tabs.map((x, i) => `<a href="#${i}"${i === now ? ' aria-current="page"' : ""}>${x.name}</a>`).join("");
    stage.innerHTML = $("#actions").innerHTML = "";
    $("#head").innerHTML = `<h2>${tab.head}</h2><p>${tab.sub}</p>`;
    $("#detail").innerHTML = "<h3>자세히 알아보기</h3>" + tab.items.map(([t, body]) => `<div class="card"><h4>${t}</h4>${body}</div>`).join("") + `<div class="sum"><b>정리하면</b> — ${tab.sum}</div>`;
    tab.show();
  }
  addEventListener("hashchange", () => { go(location.hash); scrollTo(0, 0); });
  go(location.hash);
}
