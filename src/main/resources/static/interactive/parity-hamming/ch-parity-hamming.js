// 비트는 0과 1의 배열로 다룬다
const bits = (s) => [...s].map(Number);
const ones = (list) => list.filter((b) => b === 1).length;
const flip = (list, at) => list.map((b, i) => (at.includes(i) ? 1 - b : b));

// 1. 패리티 비트. 맨 앞 칸이 패리티이고, 1의 개수를 짝수로 맞춘다
const withParity = (data) => [ones(data) % 2, ...data];
const seemsOk = (word) => ones(word) % 2 === 0;
const SEND = bits("1101000"), FLIPS = { none: [], one: [3], two: [3, 6] };
function parityFrames(key) {
  const word = withParity(SEND), at = FLIPS[key], got = flip(word, at), ok = seemsOk(got);
  const view = (w, hot = [], cls = "on") => cells(w.map((b, i) => cell(b, hot.includes(i) ? cls : "", i === 0 ? "패리티" : i)));
  const verdict = ok ? (at.length ? `문제없다고 판단하지만 실제로는 ${at.length}칸이 틀렸습니다. 두 칸이 뒤집히면 짝수가 그대로라 알아채지 못합니다.` : "짝수가 맞으니 문제없다고 판단합니다.") : "홀수이니 어딘가 틀렸습니다. 하지만 어느 칸인지는 알 수 없어서 다시 보내 달라고 해야 합니다.";
  return [
    { html: group("보낼 데이터 7칸", cells(SEND.map((b, i) => cell(b, "", i + 1)))), text: `데이터 7칸에 1이 ${ones(SEND)}개 있습니다. 1의 개수를 짝수로 맞춰 보내기로 약속합니다.` },
    { label: "패리티 붙이기", html: group("보내는 8칸", view(word, [0])), text: `앞에 ${josa(word[0], "을", "를")} 붙여 1을 ${ones(word)}개로 만듭니다.` },
    { label: "보내기", html: group("받은 8칸", view(got, at, "bad")), text: at.length ? `가는 길에 잡음이 끼어 ${at.join("번과 ")}번 칸이 뒤집혔습니다. 받는 쪽은 이 사실을 모릅니다.` : "잡음 없이 그대로 도착했습니다. 받는 쪽은 이 사실을 모릅니다." },
    { label: "1의 개수 세기", html: group("받은 8칸", view(got, got.flatMap((b, i) => (b ? [i] : [])))) + score(`판단 <b>${ok ? "문제없음" : "틀림"}</b> · 실제로 틀린 칸 ${at.length}개`), text: `1이 ${ones(got)}개입니다. ${verdict}` },
  ];
}

// 2. 해밍 코드 (7,4). 자리 번호는 1부터. 1 · 2 · 4번이 패리티, 나머지가 데이터
const CHECKS = [1, 2, 4], PLACE = [3, 5, 6, 7];
const covered = (p) => [1, 2, 3, 4, 5, 6, 7].filter((i) => i & p);
function encode(data) {
  const w = Array(8).fill(0);
  PLACE.forEach((p, i) => (w[p] = data[i]));
  CHECKS.forEach((p) => (w[p] = ones(covered(p).filter((i) => i !== p).map((i) => w[i])) % 2));
  return w.slice(1);
}
// 자리 1~7을 그린다. 아직 정하지 않은 칸은 null
const seven = (w, hot = {}) => cells(w.map((b, i) => (b === null ? cell("?", "empty", `${i + 1} 패리티`) : cell(b, hot[i + 1] || "", CHECKS.includes(i + 1) ? `${i + 1} 패리티` : i + 1))));
const mark = (list, cls) => Object.fromEntries(list.map((i) => [i, cls]));
function encodeFrames(s) {
  const data = bits(s), done = encode(data), w = done.map((b, i) => (CHECKS.includes(i + 1) ? null : b));
  const fr = [{ html: group("보낼 데이터 4칸", cells(data.map((b) => cell(b)))), text: `데이터 ${josa(s, "을", "를")} 보냅니다. 이번에는 패리티를 세 개 붙입니다.` },
    { label: "자리에 놓기", html: group("7칸", seven([...w], mark(PLACE, "on"))), text: "1, 2, 4번 칸은 패리티 자리로 비워 두고 데이터를 3, 5, 6, 7번에 놓습니다." }];
  CHECKS.forEach((p, k) => {
    const others = covered(p).filter((i) => i !== p), n = ones(others.map((i) => done[i - 1]));
    w[p - 1] = done[p - 1];
    fr.push({ label: `${p}번 패리티 정하기`, html: group("7칸", seven([...w], { ...mark(others, "on"), [p]: "good" })) + (k === 2 ? score(`보내는 7칸 <b>${done.join("")}</b>`) : ""), text: `${p}번은 ${others.join(", ")}번을 맡습니다. 1이 ${n}개이니 ${josa(done[p - 1], "을", "를")} 넣어 짝수로 맞춥니다.` });
  });
  return fr;
}

// 3. 받은 7칸 검사. 틀린 검사의 번호를 더하면 틀린 자리가 나온다
const failed = (w) => CHECKS.filter((p) => ones(covered(p).map((i) => w[i - 1])) % 2);
const syndrome = (w) => failed(w).reduce((a, b) => a + b, 0);
const correct = (w) => (syndrome(w) ? flip(w, [syndrome(w) - 1]) : w);
const WORD = encode(bits("1011"));
const HITS = { data: [6], parity: [2], none: [] };
function fixFrames(key) {
  const at = HITS[key], got = flip(WORD, at.map((i) => i - 1)), bad = failed(got), pos = syndrome(got), fixed = correct(got);
  const fr = [{ html: group("보낸 7칸", seven(WORD)), text: `앞에서 만든 방법으로 7칸 ${josa(WORD.join(""), "을", "를")} 보냅니다.` },
    { label: "보내기", html: group("받은 7칸", seven(got, mark(at, "bad"))), text: at.length ? `가는 길에 ${at[0]}번 칸이 뒤집혔습니다. 받는 쪽은 이 사실을 모릅니다.` : "그대로 도착했습니다. 받는 쪽은 이 사실을 모릅니다." }];
  CHECKS.forEach((p) => {
    const n = ones(covered(p).map((i) => got[i - 1]));
    fr.push({ label: `${p}번 검사`, html: group("받은 7칸", seven(got, mark(covered(p), n % 2 ? "bad" : "on"))), text: `${covered(p).join(", ")}번에 1이 ${n}개입니다. ${n % 2 ? "홀수이니 이 안에 틀린 칸이 있습니다." : "짝수이니 이 안에는 틀린 칸이 없습니다."}` });
  });
  fr.push({ label: "틀린 자리 찾기", html: group("고친 7칸", seven(fixed, pos ? { [pos]: "good" } : {})) + score(`틀린 자리 <b>${pos ? `${bad.join(" + ")}${bad.length > 1 ? ` = ${pos}` : ""}번` : "없음"}</b> · 꺼낸 데이터 <b>${PLACE.map((i) => fixed[i - 1]).join("")}</b>`),
    text: pos ? `홀수가 나온 검사의 번호를 더하면 ${josa(pos, "이", "가")} 나옵니다. ${pos}번 칸을 뒤집어 고칩니다.${CHECKS.includes(pos) ? " 패리티 칸이 틀린 것이라 데이터는 원래 멀쩡했습니다." : ""}` : "세 검사가 모두 짝수입니다. 고칠 것이 없습니다." });
  return fr;
}

// 4. 두 칸이 틀리면. 전체 패리티(0번) 한 칸을 더하면 한 칸 오류와 두 칸 오류를 가른다
const extend = (w) => [ones(w) % 2, ...w];
function judge(w8) {
  const odd = ones(w8) % 2 === 1, pos = syndrome(w8.slice(1));
  return odd ? { kind: "fix", pos } : pos ? { kind: "double", pos } : { kind: "ok", pos };
}
const HURT = { ham: [3, 6], sec: [3, 6], one: [6] };
function doubleFrames(key) {
  const at = HURT[key], full = key !== "ham", sent = extend(WORD), got = flip(sent, at), w = got.slice(1), pos = syndrome(w), bad = failed(w);
  const view = (x, hot = {}) => cells([...(full ? [cell(x[0], hot[0] || "", "전체")] : []), ...x.slice(1).map((b, i) => cell(b, hot[i + 1] || "", CHECKS.includes(i + 1) ? `${i + 1} 패리티` : i + 1))]);
  const name = full ? "8칸" : "7칸";
  const fr = [{ html: group(`보낸 ${name}`, view(sent)), text: full ? "해밍 코드 7칸 앞에, 전체에서 1의 개수를 짝수로 맞추는 칸을 하나 더 붙였습니다." : "해밍 코드 7칸을 보냅니다. 이번에는 두 칸이 틀리는 경우입니다." },
    { label: "보내기", html: group(`받은 ${name}`, view(got, mark(at, "bad"))), text: `가는 길에 ${at.join("번과 ")}번 칸이 뒤집혔습니다. 받는 쪽은 이 사실을 모릅니다.` },
    { label: "세 검사 하기", html: group(`받은 ${name}`, view(got, mark(bad, "on"))), text: `${bad.join("번과 ")}번 검사가 홀수입니다. 번호를 더하면 ${pos}번이 틀렸다는 뜻이 됩니다.` }];
  if (!full) {
    const end = correct(w), wrong = end.flatMap((b, i) => (b !== WORD[i] ? [i + 1] : []));
    fr.push({ label: "고치기", html: group("고친 7칸", view([0, ...end], mark(wrong, "bad"))) + score(`고친 뒤 틀린 칸 <b>${wrong.length}개</b>`), text: `멀쩡하던 ${pos}번을 뒤집어 틀린 칸이 ${wrong.length}개로 늘었습니다. 해밍 코드는 한 칸만 틀렸다고 믿고 고치기 때문입니다.` });
    return fr;
  }
  const j = judge(got), n = ones(got);
  const end = j.kind === "fix" ? flip(got, [j.pos]) : got, wrong = end.filter((b, i) => b !== sent[i]).length;
  fr.push({ label: "전체 세어 보기", html: group("받은 8칸", view(end, j.kind === "fix" ? { [j.pos]: "good" } : {})) + score(`판단 <b>${j.kind === "fix" ? "한 칸 틀림 · 고침" : "두 칸 틀림 · 고치지 않고 알림"}</b> · 남은 틀린 칸 ${wrong}개`),
    text: j.kind === "fix" ? `전체의 1은 ${n}개로 홀수였습니다. 한 칸만 틀린 것이니 믿고 ${j.pos}번을 고칩니다.` : `전체의 1은 ${n}개로 짝수입니다. 한 칸만 틀렸다면 홀수여야 하니 두 칸이 틀린 것입니다. 잘못 고치는 대신 틀렸다고 알립니다.` });
  return fr;
}

// 5. 패리티가 몇 칸 필요한가. 2^r 이 (데이터 + 패리티 + 문제없음 한 가지) 이상이어야 한다
function need(m) {
  let r = 1;
  while (2 ** r < m + r + 1) r++;
  return r;
}
function needFrames(m) {
  const r = need(m), fr = [{ html: group("데이터", cells([cell(`${m}칸`)])), text: `데이터가 ${m}칸일 때, 한 칸 오류를 고치려면 패리티가 몇 칸 있어야 할까요?` }];
  for (let k = 1; k <= r; k++) {
    const can = 2 ** k, must = m + k + 1, ok = can >= must;
    fr.push({ label: `패리티 ${k}칸`, html: groups([group("검사 결과로 가를 수 있는 경우", cells([cell(can, ok ? "good" : "bad")])), group("갈라야 하는 경우", cells([cell(must, "")]))]) + (ok ? score(`데이터 ${m}칸 + 패리티 <b>${k}칸</b> · 데이터의 ${Math.round((k / m) * 1000) / 10}%를 더 씀`) : ""),
      text: `검사 ${k}개의 결과는 ${can}가지입니다. 갈라야 하는 것은 ${m + k}칸 가운데 어디가 틀렸는지와 문제없음까지 ${must}가지입니다. ${ok ? "충분합니다." : "모자랍니다."}` });
  }
  return fr;
}

// 6. 사라진 디스크 되살리기. 세로로 1의 개수를 짝수로 맞춘다
const DISKS = { A: "1011", B: "0110", C: "1100" };
const xor = (rows) => rows[0].map((_, i) => ones(rows.map((r) => r[i])) % 2);
const RAID = { ...Object.fromEntries(Object.entries(DISKS).map(([k, v]) => [k, bits(v)])), P: xor(Object.values(DISKS).map(bits)) };
function rebuild(lost, all = RAID) {
  return lost.length > 1 ? null : xor(Object.keys(all).filter((k) => !lost.includes(k)).map((k) => all[k]));
}
function raidFrames(key) {
  const lost = [...key], got = rebuild(lost), names = lost.map((k) => (k === "P" ? "패리티 디스크" : `${k} 디스크`)).join("와 ");
  const view = (gone, back) => groups(Object.keys(RAID).map((k) => group(k === "P" ? "패리티" : `디스크 ${k}`, cells(RAID[k].map((b, i) => (back && lost.includes(k) ? cell(back[i], "good") : gone && lost.includes(k) ? cell("×", "bad") : cell(b, k === "P" && !gone ? "on" : "")))))));
  return [
    { html: groups(Object.entries(DISKS).map(([k, v]) => group(`디스크 ${k}`, cells(bits(v).map((b) => cell(b)))))), text: "디스크 세 개에 서로 다른 데이터가 있습니다." },
    { label: "패리티 디스크 더하기", html: view(false), text: "디스크마다 같은 자리의 비트를 모아 1의 개수가 짝수가 되도록 네 번째 디스크에 적습니다." },
    { label: "고장 내기", html: view(true), text: `${josa(names, "이", "가")} 고장 났습니다. 이번에는 어디가 사라졌는지 알고 있습니다.` },
    { label: "되살리기", html: view(true, got) + score(got ? `되살린 내용 <b>${got.join("")}</b>` : "<b>되살릴 수 없음</b>"), text: got ? `남은 세 디스크에서 같은 자리의 1을 셉니다. 짝수면 0, 홀수면 1을 채우면 원래 내용인 ${josa(got.join(""), "이", "가")} 됩니다.` : "자리마다 모르는 비트가 두 개씩이라 짝수로 맞추는 방법이 여러 가지입니다. 패리티 하나로는 되살릴 수 없습니다." },
  ];
}

const PARITY_HAMMING = [
{ name: "패리티 비트",
  head: "한 칸만 더 보내면 틀린 것을 안다",
  sub: "데이터는 전선이나 메모리에서 잡음 때문에 0과 1이 뒤바뀔 수 있습니다. 물건을 보낼 때 개수를 함께 적듯이, 1의 개수를 약속해 두면 틀린 것을 알아챌 수 있습니다.",
  show: () => choose([["그대로 도착", "none"], ["한 칸 뒤집힘", "one"], ["두 칸 뒤집힘", "two"]], (k) => play(parityFrames(k))),
  items: [
    ["짝수 패리티와 홀수 패리티", `<p>패리티 비트까지 포함해 1의 개수를 짝수로 맞추면 짝수 패리티, 홀수로 맞추면 홀수 패리티입니다. 보내는 쪽과 받는 쪽이 같은 약속을 쓰면 됩니다.</p>`],
    ["알 수 있는 것과 없는 것", `<p>홀수 개의 칸이 뒤집히면 알아채고, 짝수 개가 뒤집히면 놓칩니다. 틀린 것을 알아도 어디인지는 모르므로 고칠 수는 없습니다.</p>`],
    ["검사만 하는 다른 방법", `<p>TCP와 UDP는 값을 더해 만드는 체크섬을, 이더넷은 CRC를 씁니다. CRC는 연달아 여러 칸이 틀리는 오류를 잘 찾습니다. 틀린 데이터는 버리고, TCP라면 다시 보냅니다.</p>`],
  ],
  sum: "패리티 비트는 한 칸으로 오류가 있는지 알려 주지만, 어디인지 모르고 두 칸이 틀리면 놓친다" },

{ name: "해밍 코드 만들기",
  head: "검사하는 범위를 겹쳐 놓는다",
  sub: "패리티 하나로는 어디가 틀렸는지 모릅니다. 그래서 서로 다른 범위를 맡은 패리티를 여러 개 두고, 어느 검사가 실패했는지로 자리를 찾습니다.",
  show: () => choose([["1011", "1011"], ["0110", "0110"], ["1000", "1000"]], (k) => play(encodeFrames(k))),
  items: [
    ["누가 어디를 맡나", `<p>자리 번호를 2진수로 적어, 1의 자리가 1이면 1번이, 2의 자리가 1이면 2번이, 4의 자리가 1이면 4번이 맡습니다.</p><table><tr><th>패리티</th><th>맡는 자리</th></tr><tr><td>1번</td><td>1, 3, 5, 7</td></tr><tr><td>2번</td><td>2, 3, 6, 7</td></tr><tr><td>4번</td><td>4, 5, 6, 7</td></tr></table>`],
    ["패리티가 1, 2, 4번인 이유", `<p>2의 거듭제곱인 자리는 2진수에 1이 하나뿐이라, 자기 말고는 아무 패리티도 맡지 않습니다. 그래서 서로 기다리지 않고 하나씩 정할 수 있습니다.</p>`],
    ["이름", `<p>데이터 4칸을 7칸으로 보내는 이 코드를 해밍(7,4) 코드라고 합니다. 1950년 리처드 해밍이 발표했습니다.</p>`],
  ],
  sum: "1, 2, 4번 자리에 패리티를 두고, 자리 번호의 2진수에 따라 맡는 범위를 나눈다" },

{ name: "틀린 자리 찾기",
  head: "실패한 검사의 번호를 더하면 자리가 나온다",
  sub: "받은 쪽은 세 검사를 다시 해 봅니다. 많아야 한 칸이 틀렸다고 보면, 어느 검사가 실패했는지로 몇 번 칸인지 바로 나옵니다.",
  show: () => choose([["데이터 칸이 틀리면", "data"], ["패리티 칸이 틀리면", "parity"], ["그대로 도착", "none"]], (k) => play(fixFrames(k))),
  items: [
    ["왜 더하면 나올까", `<p>6번 칸은 2번과 4번 검사가 맡습니다(6 = 2 + 4). 6번이 틀리면 정확히 이 두 검사만 실패합니다. 칸마다 실패하는 검사의 조합이 모두 달라서 거꾸로 찾을 수 있습니다.</p>`],
    ["신드롬", `<p>검사 결과를 4번, 2번, 1번 순서로 늘어놓은 2진수를 신드롬이라고 합니다. 000이면 문제없고, 110이면 6번이 틀린 것입니다.</p>`],
    ["고친다는 것", `<p>비트는 0 아니면 1이라, 틀린 자리만 알면 뒤집어서 고칠 수 있습니다. 다시 보내 달라고 하지 않아도 되니, 되묻기 어렵거나 급한 곳에 맞습니다.</p>`],
  ],
  sum: "실패한 검사의 번호를 더한 값이 틀린 자리이고, 그 칸을 뒤집으면 고쳐진다" },

{ name: "두 칸이 틀리면",
  head: "고치려다 더 망가뜨릴 수 있다",
  sub: "해밍 코드는 한 칸만 틀렸다고 믿습니다. 두 칸이 틀리면 엉뚱한 칸을 고칩니다. 칸 하나를 더 써서 이것을 막아 보세요.",
  show: () => choose([["해밍 코드만", "ham"], ["전체 패리티 한 칸 더", "sec"], ["한 칸 더 · 한 칸만 틀림", "one"]], (k) => play(doubleFrames(k))),
  items: [
    ["해밍 거리", `<p>길이가 같은 두 코드에서 서로 다른 칸의 수입니다. 해밍(7,4) 코드끼리는 적어도 3칸이 다릅니다. 한 칸이 틀려도 원래 코드가 가장 가까우니 고칠 수 있지만, 두 칸이 틀리면 다른 코드가 더 가까워집니다.</p>`],
    ["거리와 능력", `<p>코드 사이의 최소 거리가 d이면 d − 1칸까지 틀린 것을 알아챌 수 있고, (d − 1) ÷ 2를 내림한 칸까지 고칠 수 있습니다. 전체 패리티를 더하면 거리가 4가 되어, 한 칸은 고치고 두 칸은 알아챕니다.</p>`],
    ["SECDED", `<p>한 칸은 고치고(Single Error Correction) 두 칸은 알아챈다(Double Error Detection)는 뜻입니다. 서버용 ECC 메모리에 널리 쓰인 방식입니다.</p>`],
    ["세 칸이 틀리면", `<p>전체 1의 개수가 다시 홀수가 되어 한 칸 오류로 보이므로 잘못 고칠 수 있습니다. 어떤 코드든 믿을 수 있는 칸 수에 한계가 있습니다.</p>`],
  ],
  sum: "해밍 코드는 한 칸까지만 고칠 수 있고, 전체 패리티를 더하면 두 칸 오류를 잘못 고치지 않고 알린다" },

{ name: "몇 칸이 필요할까",
  head: "데이터가 길수록 값이 싸진다",
  sub: "4칸을 지키려고 3칸을 더 쓰는 것은 비싸 보입니다. 데이터가 길어지면 패리티가 얼마나 늘어나는지 세어 보세요.",
  show: () => choose([["4칸", "4"], ["8칸", "8"], ["64칸", "64"]], (k) => play(needFrames(Number(k)))),
  items: [
    ["식으로 쓰면", `<p>데이터가 m칸, 패리티가 r칸이면 2ʳ ≥ m + r + 1이어야 합니다. 검사 결과 2ʳ가지로, 틀린 자리 m + r가지와 문제없음 한 가지를 모두 갈라야 하기 때문입니다.</p>`],
    ["ECC 메모리의 72칸", `<p>64칸에는 7칸이 필요하고, 두 칸 오류까지 알아채려고 전체 패리티를 하나 더하면 8칸입니다. 그래서 전통적인 ECC 메모리는 64비트마다 72비트를 씁니다.</p>`],
    ["길수록 좋기만 할까", `<p>한 묶음이 길어지면 그 안에서 두 칸 이상 틀릴 가능성도 커집니다. 오류가 얼마나 잦은지에 맞춰 묶음의 길이를 정합니다.</p>`],
  ],
  sum: "패리티 r칸은 2ʳ가지를 가르므로, 데이터가 길어져도 패리티는 조금씩만 늘어난다" },

{ name: "디스크 되살리기",
  head: "어디가 사라졌는지 알면 패리티 하나로 고친다",
  sub: "패리티 하나로는 고칠 수 없다고 했습니다. 하지만 틀린 자리를 이미 안다면 이야기가 달라집니다. 디스크 고장이 바로 그런 경우입니다.",
  show: () => choose([["A가 고장", "A"], ["패리티가 고장", "P"], ["둘이 고장", "AB"]], (k) => play(raidFrames(k))),
  items: [
    ["XOR", `<p>1의 개수가 홀수면 1, 짝수면 0이 되는 계산입니다. 패리티는 모든 데이터를 XOR한 값이고, 하나를 뺀 나머지를 모두 XOR하면 빠진 것이 나옵니다.</p>`],
    ["RAID 5와 RAID 6", `<p>RAID 5는 이 방법으로 디스크 하나의 고장을 견디고, 패리티를 한 디스크에 몰지 않고 돌아가며 나눠 둡니다. RAID 6는 다른 방식으로 계산한 패리티를 하나 더 두어 두 개까지 견딥니다.</p>`],
    ["쓰기 비용", `<p>데이터 한 곳을 고치면 패리티도 고쳐야 합니다. 옛 데이터와 옛 패리티를 읽고 새 값을 두 곳에 쓰므로, 작은 쓰기가 많은 데이터베이스에서는 느려질 수 있습니다.</p>`],
    ["백업은 아니다", `<p>실수로 지운 파일은 패리티까지 지운 상태에 맞춰 바뀌므로 되살릴 수 없습니다. 고장에 대비하는 것과 백업은 다릅니다.</p>`],
  ],
  sum: "사라진 자리를 알면 나머지를 XOR해 되살릴 수 있고, 패리티 하나로는 하나까지만 되살린다" },
];
