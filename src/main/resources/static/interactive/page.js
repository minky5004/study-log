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

// 트리 그림. 노드 { id, t 글자, x 0~1, d 층, cls 칸 색 } · 선 [위 id, 아래 id, 색, 선 위에 적을 값]
const PAINT = { "": ["--canvas", "--line-strong"], on: ["--sky", "--blue"], good: ["--mint", "--green-deep"], bad: ["--peach", "--orange"], done: ["--surface", "--line-strong"] };
function drawTree(nodes, links, name = "트리") {
  const at = (id) => nodes.find((n) => n.id === id), px = (n) => 38 + n.x * 264, py = (n) => 24 + n.d * 58;
  const wide = (n) => Math.max(34, [...String(n.t)].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 14 : 8), 14));
  const h = 48 + Math.max(...nodes.map((n) => n.d)) * 58;
  return `<svg viewBox="0 0 340 ${h}" width="100%" style="max-width:460px" role="img" aria-label="${name} 그림: ${nodes.map((n) => n.t).join(", ")}">
    ${links.map(([a, b, cls = ""]) => `<line x1="${px(at(a))}" y1="${py(at(a))}" x2="${px(at(b))}" y2="${py(at(b))}" style="stroke:var(${PAINT[cls][1]});stroke-width:${cls ? 3 : 1.5}"/>`).join("")}
    ${links.filter((l) => l[3] !== undefined).map(([a, b, , w]) => { const x = (px(at(a)) + px(at(b))) / 2, y = (py(at(a)) + py(at(b))) / 2; return `<rect x="${x - 11}" y="${y - 10}" width="22" height="20" rx="6" style="fill:var(--surface)"/><text x="${x}" y="${y + 5}" text-anchor="middle" style="font-size:14px;fill:var(--text)">${w}</text>`; }).join("")}
    ${nodes.map((n) => `<rect x="${px(n) - wide(n) / 2}" y="${py(n) - 17}" width="${wide(n)}" height="34" rx="17" style="fill:var(${PAINT[n.cls || ""][0]});stroke:var(${PAINT[n.cls || ""][1]});stroke-width:1.5"/><text x="${px(n)}" y="${py(n) + 5}" text-anchor="middle" style="font-size:14px;font-weight:600;fill:var(--ink)">${n.t}</text>`).join("")}</svg>`;
}
// 여러 노드에 같은 색: paint(["A", "B"], "done") → { A: "done", B: "done" }
const paint = (ids, cls) => Object.fromEntries(ids.map((i) => [i, cls]));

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
