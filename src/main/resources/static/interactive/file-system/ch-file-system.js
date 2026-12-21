const clone = (x) => JSON.parse(JSON.stringify(x));
// 1. inode 와 디렉터리. 디렉터리 블록은 이름 → inode 번호 표, 파일 블록은 글자 조각
const BLOCKS = 10;
function disk() {
  return {
    inodes: { 1: { type: "dir", blocks: [0], links: 1 }, 2: { type: "dir", blocks: [1], links: 1 }, 7: { type: "file", blocks: [3, 4, 5, 6], links: 1 } },
    data: { 0: { home: 2 }, 1: { "memo.txt": 7 }, 3: "hel", 4: "lo ", 5: "wor", 6: "ld" },
    gone: [],
  };
}
const used = (d) => Object.values(d.inodes).flatMap((x) => x.blocks);
// 경로를 따라가며 읽은 것을 차례로 적는다. 디스크를 읽은 횟수 = 적은 수
function lookup(d, path) {
  const reads = [];
  let ino = 1;
  for (const name of path.split("/").filter(Boolean)) {
    reads.push({ kind: "inode", n: ino });
    const b = d.inodes[ino].blocks[0];
    reads.push({ kind: "block", n: b, find: name });
    ino = d.data[b][name];
    if (ino === undefined) return { reads, ino: null };
  }
  reads.push({ kind: "inode", n: ino });
  if (d.inodes[ino].type === "file") d.inodes[ino].blocks.forEach((b) => reads.push({ kind: "block", n: b }));
  return { reads, ino, text: d.inodes[ino].blocks.map((b) => d.data[b]).join("") };
}
function create(d, dir, name, text) {
  const ino = Math.max(...Object.keys(d.inodes).map(Number)) + 1, taken = used(d), parts = text.match(/.{1,3}/g);
  const blocks = [...Array(BLOCKS).keys()].filter((b) => !taken.includes(b)).slice(0, parts.length);
  blocks.forEach((b, i) => { d.data[b] = parts[i]; d.gone = d.gone.filter((x) => x !== b); });
  d.inodes[ino] = { type: "file", blocks, links: 1 };
  d.data[d.inodes[lookup(d, dir).ino].blocks[0]][name] = ino;
  return { ino, blocks };
}
function remove(d, dir, name) {
  const b = d.inodes[lookup(d, dir).ino].blocks[0], ino = d.data[b][name];
  delete d.data[b][name];
  if (--d.inodes[ino].links === 0) { d.gone.push(...d.inodes[ino].blocks); delete d.inodes[ino]; }
  return ino;
}
const blockText = (v) => (typeof v === "object" ? Object.entries(v).map(([k, n]) => `${k}→${n}`).join(" ") || "빔" : v.replaceAll(" ", "␣"));
function diskView(d, hot = {}) {
  const inos = Object.entries(d.inodes).map(([n, x]) => cell(`${x.type === "dir" ? "폴더" : "파일"} ${x.blocks.join(",")}`, hot.inode == n ? "on" : "", `inode ${n}`));
  const taken = used(d), blocks = [...Array(BLOCKS).keys()].map((b) => (taken.includes(b) ? cell(blockText(d.data[b]), hot.block === b ? "on" : hot.fresh?.includes(b) ? "good" : "", b)
    : d.gone.includes(b) ? cell(blockText(d.data[b]), "bad", `${b} 빈칸`) : cell("·", "empty", b)));
  return group("inode 표 · 파일마다 하나", cells(inos)) + group("데이터 블록", cells(blocks));
}
function metaFrames(key) {
  const d = disk(), fr = [{ html: diskView(d), text: "디스크에는 파일마다 정보를 적은 inode와, 내용을 담는 데이터 블록이 따로 있습니다. 폴더도 이름과 inode 번호를 적은 파일입니다." }];
  if (key === "read") {
    const r = lookup(d, "/home/memo.txt");
    r.reads.forEach((x, i) => {
      const end = i === r.reads.length - 1, n = i + 1;
      const t = x.kind === "inode" ? `inode ${josa(x.n, "을", "를")} 읽습니다. ${d.inodes[x.n].type === "dir" ? `폴더이고 내용은 ${d.inodes[x.n].blocks[0]}번 블록에 있습니다.` : `파일이고 내용은 ${d.inodes[x.n].blocks.join(", ")}번 블록에 있습니다.`}`
        : x.find ? `${x.n}번 블록에서 이름 ${x.find}의 번호를 찾으니 inode ${d.data[x.n][x.find]}번입니다.` : `${x.n}번 블록에서 내용 "${d.data[x.n]}" 부분을 읽습니다.`;
      fr.push({ label: "디스크 읽기", html: diskView(d, x.kind === "inode" ? { inode: x.n } : { block: x.n }) + (end ? score(`읽은 내용 <b>${r.text}</b> · 디스크를 읽은 횟수 ${n}번`) : ""), text: (i === 0 ? "/home/memo.txt를 엽니다. 맨 위 폴더(/)의 inode 1부터 시작합니다. " : "") + t });
    });
  }
  if (key === "make") {
    const r = create(d, "/home", "todo.txt", "buy milk");
    fr.push({ label: "빈 블록 찾기", html: diskView(d, { fresh: r.blocks }), text: `"buy milk"를 담을 빈 블록 ${r.blocks.join(", ")}번을 찾아 내용을 씁니다.` });
    fr.push({ label: "inode 만들기", html: diskView(d, { inode: r.ino, fresh: r.blocks }), text: `새 inode ${josa(r.ino, "을", "를")} 만들어 블록 번호와 크기를 적습니다.` });
    fr.push({ label: "폴더에 이름 적기", html: diskView(d, { block: 1 }) + score(`새 파일 inode <b>${r.ino}</b> · 블록 <b>${r.blocks.join(", ")}</b>`), text: `home 폴더의 블록에 ${josa(`todo.txt → ${r.ino}`, "을", "를")} 적습니다. 이제 경로로 찾을 수 있습니다.` });
  }
  if (key === "del") {
    remove(d, "/home", "memo.txt");
    const gone = d.gone.join(", ");
    fr.push({ label: "이름 지우기", html: diskView(d, { block: 1 }) + score(`빈칸이 된 블록 <b>${gone}</b> · 내용은 남아 있음`), text: `home 폴더에서 memo.txt를 지우고, 이 이름만 가리키던 inode 7도 없앤 뒤 블록 ${gone}번을 빈칸으로 표시합니다. 내용을 지우지는 않아서 새 파일이 덮어쓰기 전까지는 남아 있습니다.` });
  }
  return fr;
}

// 2. 레코드 찾기. 이름 순으로 놓인 레코드 8개
const RECS = ["ahn", "baek", "choi", "jung", "kang", "kim", "lee", "park"];
function access(kind, key) {
  const t = RECS.indexOf(key);
  if (kind === "seq") return [...Array(t + 1).keys()];
  if (kind === "direct") return [t];
  return ["색인", t];
}
function accessFrames(kind, key = "lee") {
  const reads = access(kind, key), t = RECS.indexOf(key);
  const view = (upto) => (kind === "index" ? group("색인 · 이름 → 번호", cells(RECS.map((r, i) => cell(r, upto >= 1 && i === t ? "on" : "", i)))) : "")
    + group("파일 · 레코드 8개", cells(RECS.map((r, i) => cell(r, reads.slice(0, upto).includes(i) ? (i === t ? "good" : "on") : "", i))));
  const intro = { seq: `"${key}"의 레코드를 처음부터 하나씩 읽으며 찾습니다. 테이프처럼 앞에서부터만 읽을 수 있는 방식입니다.`, direct: `${t}번 레코드라는 것을 알고 있습니다. 레코드 크기가 같으니 ${t} × 크기 위치로 바로 갑니다.`, index: `"${key}"가 몇 번인지 모르니, 이름과 번호를 적은 색인을 먼저 봅니다.` }[kind];
  const fr = [{ html: view(0), text: intro }];
  reads.forEach((x, i) => {
    const end = i === reads.length - 1;
    const text = x === "색인" ? `색인에서 "${key}"를 찾으니 ${t}번입니다.` : x === t ? `${x}번 레코드가 "${key}"입니다. 찾았습니다.` : `${x}번은 "${RECS[x]}"입니다. 다음으로 넘어갑니다.`;
    fr.push({ label: "한 번 읽기", html: view(i + 1) + (end ? score(`읽은 횟수 <b>${reads.length}번</b>`) : ""), text });
  });
  return fr;
}

// 3. 블록 할당. 디스크 16칸 중 다른 파일이 쓰는 칸이 있다
const SIZE = 16, TAKEN = [1, 2, 6, 9, 10], NEED = 4;
function alloc(kind, taken = TAKEN, need = NEED, size = SIZE) {
  const free = [...Array(size).keys()].filter((b) => !taken.includes(b));
  if (kind === "contig") {
    for (let s = 0; s + need <= size; s++) { const run = [...Array(need)].map((_, i) => s + i); if (run.every((b) => free.includes(b))) return { data: run, index: null }; }
    return null;
  }
  if (kind === "linked") { const data = free.slice(0, need); return { data, index: null, next: Object.fromEntries(data.map((b, i) => [b, data[i + 1] ?? null])) }; }
  return { index: free[0], data: free.slice(1, need + 1) };
}
// k 번째 블록(0부터)을 읽으려고 디스크를 읽는 차례
function readPath(kind, a, k) {
  if (kind === "contig") return [a.data[0] + k];
  if (kind === "linked") { const path = [a.data[0]]; while (path.length <= k) path.push(a.next[path.at(-1)]); return path; }
  return [a.index, a.data[k]];
}
function allocFrames(kind) {
  const a = alloc(kind), k = NEED - 1, path = readPath(kind, a, k);
  const mark = (b, hot) => {
    const i = a.data.indexOf(b), cls = hot.includes(b) ? "on" : "";
    if (b === a.index) return cell("색인", cls || "good", b);
    if (i >= 0) return cell(`파일 ${i}${kind === "linked" ? `→${a.next[b] ?? "끝"}` : ""}`, cls || "good", b);
    return TAKEN.includes(b) ? cell("다른 파일", "done", b) : cell("·", "empty", b);
  };
  const view = (hot) => group("디스크 블록 16칸", cells([...Array(SIZE).keys()].map((b) => mark(b, hot))));
  const how = { contig: `빈칸이 ${NEED}개 이어진 곳을 찾아 ${a.data[0]}번부터 ${a.data.at(-1)}번에 둡니다.`, linked: `빈칸 아무 데나 ${a.data.join(", ")}번에 두고, 블록마다 다음 블록 번호를 적습니다.`, index: `빈칸 ${a.data.join(", ")}번에 두고, ${a.index}번 블록에 블록 번호 목록(색인)을 적습니다.` }[kind];
  const fr = [{ html: group("디스크 블록 16칸", cells([...Array(SIZE).keys()].map((b) => (TAKEN.includes(b) ? cell("다른 파일", "done", b) : cell("·", "empty", b))))), text: `${NEED}블록짜리 파일을 저장합니다. 회색 칸은 다른 파일이 쓰고 있습니다.` },
    { label: "저장하기", html: view([]), text: how }];
  path.forEach((b, i) => {
    const end = i === path.length - 1;
    const text = kind === "contig" ? `파일의 ${k}번 블록은 시작 ${a.data[0]} + ${k} = ${b}번입니다. 계산만으로 바로 읽습니다.`
      : kind === "index" ? (b === a.index ? `색인 블록 ${josa(b, "을", "를")} 읽어 파일의 ${k}번 블록이 ${a.data[k]}번인 것을 알아냅니다.` : `${b}번 블록을 읽습니다.`)
        : end ? `${b}번 블록에 도착했습니다. 파일의 ${k}번 블록입니다.` : `${b}번 블록을 읽어야 다음이 ${a.next[b]}번인 것을 압니다.`;
    fr.push({ label: "디스크 읽기", html: view(path.slice(0, i + 1)) + (end ? score(`${k}번 블록까지 디스크를 읽은 횟수 <b>${path.length}번</b>`) : ""), text: (i === 0 ? `이제 파일의 ${k}번 블록을 읽습니다. ` : "") + text });
  });
  return fr;
}

// 4. 디렉터리 구조. [누가, 만들 경로]
const MAKE = [["amy", "a.txt"], ["lee", "a.txt"], ["amy", "work/b.txt"]];
function mkfiles(kind, make = MAKE) {
  const tree = kind === "one" ? {} : { amy: {}, lee: {} }, out = [];
  for (const [user, path] of make) {
    const parts = path.split("/"), full = kind === "one" ? parts : [user, ...parts];
    if (kind !== "tree" && parts.length > 1) { out.push({ user, path, ok: false, why: "folder", tree: clone(tree) }); continue; }
    let node = tree;
    for (const p of full.slice(0, -1)) node = node[p] ??= {};
    if (full.at(-1) in node) { out.push({ user, path, ok: false, why: "dup", tree: clone(tree) }); continue; }
    node[full.at(-1)] = null;
    out.push({ user, path, ok: true, at: "/" + full.join("/"), tree: clone(tree) });
  }
  return out;
}
// [맨 위에서부터의 경로, 화면에 보일 줄]
const treeRows = (t, pre = "/", depth = 0) => Object.entries(t).flatMap(([k, v]) => [[pre + k, `${"&nbsp;&nbsp;".repeat(depth)}${v ? k + "/" : k}`], ...(v ? treeRows(v, pre + k + "/", depth + 1) : [])]);
function dirFrames(kind) {
  const r = mkfiles(kind), name = { one: "모든 파일을 한 폴더에", two: "사용자마다 폴더를 하나씩", tree: "폴더 안에 폴더를 얼마든지" }[kind];
  const view = (t, hot) => { const rows = treeRows(t).map((x) => x[1]); return group("/", code(rows.length ? rows : ["(비어 있음)"], hot)); };
  const fr = [{ html: view(kind === "one" ? {} : { amy: {}, lee: {} }), text: `${name} 두는 구조입니다. amy와 lee가 차례로 파일을 만듭니다.` }];
  r.forEach((x, i) => {
    const end = i === r.length - 1, who = josa(x.user, "이", "가");
    const text = x.ok ? `${who} ${x.path}를 만듭니다. 경로는 ${x.at}입니다.` : x.why === "dup" ? `${who} ${x.path}를 만들려는데, 같은 이름이 이미 있어 실패합니다. 다른 사람의 파일과도 이름이 겹치면 안 됩니다.` : `${who} ${x.path}를 만들려는데, 폴더 안에 폴더를 만들 수 없어 실패합니다.`;
    fr.push({ label: `${who} 만들기`, html: view(x.tree, x.ok ? treeRows(x.tree).findIndex((row) => row[0] === x.at) : []) + (end ? score(`만든 파일 <b>${r.filter((y) => y.ok).length}개</b> · 실패 ${r.filter((y) => !y.ok).length}개`) : ""), text });
  });
  return fr;
}

// 5. 링크. 폴더에는 이름 → inode, inode 에는 링크 수와 내용
const LINKS = {
  hard: [["ln", "memo.txt", "copy.txt"], ["rm", "memo.txt"], ["cat", "copy.txt"]],
  soft: [["ln -s", "memo.txt", "short"], ["rm", "memo.txt"], ["cat", "short"]],
  edit: [["ln", "memo.txt", "copy.txt"], ["write", "copy.txt", "bye"], ["cat", "memo.txt"]],
};
function links(ops) {
  const fs = { dir: { "memo.txt": 7 }, inodes: { 7: { links: 1, data: "hello" } } }, out = [];
  const open = (name) => { const n = fs.dir[name], x = fs.inodes[n]; return !x ? null : x.path ? open(x.path) : x; };
  for (const [op, a, b] of ops) {
    const ev = { op, a, b };
    if (op === "ln") { fs.dir[b] = fs.dir[a]; fs.inodes[fs.dir[a]].links++; }
    if (op === "ln -s") { fs.inodes[8] = { links: 1, path: a }; fs.dir[b] = 8; }
    if (op === "rm") { const n = fs.dir[a]; delete fs.dir[a]; ev.left = --fs.inodes[n].links; if (!ev.left) delete fs.inodes[n]; }
    if (op === "write") open(a).data = b;
    if (op === "cat") ev.got = open(a)?.data ?? null;
    out.push({ ...ev, fs: clone(fs) });
  }
  return out;
}
function linkFrames(key) {
  const r = links(LINKS[key]);
  const view = (fs, hot) => group("폴더 · 이름 → inode", cells(Object.entries(fs.dir).map(([k, n]) => cell(k, k === hot ? "on" : "", `→ ${n}`))))
    + group("inode", cells(Object.entries(fs.inodes).map(([n, x]) => cell(x.path ? `"${x.path}" 경로` : `"${x.data}"`, "", `${n} · 링크 ${x.links}`))));
  const say = (e) => ({
    ln: `${e.b}라는 이름을 하나 더 만들어 같은 inode 7을 가리키게 합니다. 링크 수가 2가 됩니다.`,
    "ln -s": `${e.b}라는 새 파일을 만들고, 내용에 "${e.a}"라는 경로만 적습니다.`,
    rm: e.left ? `${e.a}라는 이름을 지웁니다. 링크 수가 ${josa(e.left, "이", "가")} 되었을 뿐 inode는 남습니다.` : `${e.a}라는 이름을 지웁니다. 링크 수가 0이 되어 inode와 내용이 사라집니다.`,
    write: `${e.a}에 "${e.b}"를 씁니다.`,
    cat: e.got === null ? `${e.a}를 엽니다. 적힌 경로 memo.txt를 따라가니 그런 파일이 없습니다.` : `${e.a}를 여니 "${e.got}"입니다.${key === "edit" ? " 이름만 둘일 뿐 같은 파일이라 한쪽에서 고친 것이 보입니다." : ""}`,
  })[e.op];
  const fr = [{ html: view({ dir: { "memo.txt": 7 }, inodes: { 7: { links: 1, data: "hello" } } }), text: "memo.txt는 inode 7을 가리키고, inode 7에는 \"hello\"가 들어 있습니다." }];
  r.forEach((e, i) => {
    const end = i === r.length - 1;
    fr.push({ label: { ln: "하드 링크 만들기", "ln -s": "심볼릭 링크 만들기", rm: `${e.a} 지우기`, write: "고쳐 쓰기", cat: "열어 보기" }[e.op], html: view(e.fs, e.op === "rm" ? null : e.b && e.op !== "write" ? e.b : e.a) + (end ? score(e.got === null ? "<b>열 수 없음</b> — 가리키던 파일이 사라짐" : `읽은 내용 <b>${e.got}</b>`) : ""), text: say(e) });
  });
  return fr;
}

const FILE_SYSTEM = [
{ name: "inode와 폴더",
  head: "이름과 정보와 내용은 따로 적혀 있다",
  sub: "도서관에는 책장과 따로 색인 카드가 있습니다. 파일 시스템도 내용을 담는 블록과, 파일의 정보를 적은 inode와, 이름을 적은 폴더를 나눠 둡니다.",
  show: () => choose([["경로로 열기", "read"], ["새 파일 만들기", "make"], ["지우면", "del"]], (k) => play(metaFrames(k))),
  items: [
    ["파일 시스템", `<p>디스크의 블록 위에 파일과 폴더를 만들어 이름으로 찾고, 읽고, 쓰고, 지울 수 있게 해 주는 운영체제의 부분입니다. 리눅스의 ext4, 윈도우의 NTFS가 대표적입니다.</p>`],
    ["메타데이터와 데이터", `<p>inode에는 크기 · 권한 · 시간 · 내용이 있는 블록 번호 같은 정보(메타데이터)가 있고, 데이터 블록에는 내용이 있습니다. 파일 이름은 inode가 아니라 폴더에 적혀 있습니다.</p>`],
    ["지워도 남는 이유", `<p>파일을 지우면 이름과 inode를 치우고 블록을 빈칸으로 표시할 뿐, 내용을 0으로 덮지는 않습니다. 그래서 복구 프로그램이 되살릴 수 있고, 완전히 지우려면 덮어써야 합니다.</p>`],
    ["저널링", `<p>파일 하나를 만들 때도 블록 · inode · 폴더를 차례로 고칩니다. 중간에 전원이 나가면 어긋날 수 있어서, 할 일을 먼저 저널에 적고 고칩니다. 다시 켜지면 저널을 보고 마저 하거나 되돌립니다.</p>`],
  ],
  sum: "폴더는 이름을 inode 번호로 바꾸고, inode는 내용이 있는 블록을 가리킨다" },

{ name: "접근 방법",
  head: "처음부터 읽을까, 바로 갈까",
  sub: "카세트테이프는 앞에서부터 감아야 하지만, CD는 원하는 곡으로 바로 갑니다. 파일에서 원하는 부분을 찾는 방법도 이렇게 나뉩니다.",
  show: () => choose([["순차 접근", "seq"], ["직접 접근", "direct"], ["색인으로 찾기", "index"]], (k) => play(accessFrames(k))),
  items: [
    ["순차 접근", `<p>현재 위치에서 읽고 쓰면 위치가 그만큼 앞으로 갑니다. 로그 파일이나 동영상처럼 처음부터 차례로 다루는 데이터에 맞습니다.</p>`],
    ["직접 접근", `<p>위치를 지정해 바로 읽고 씁니다(<code>lseek</code>). 레코드 크기가 같으면 번호 × 크기로 위치를 계산할 수 있습니다. 데이터베이스가 쓰는 방식입니다.</p>`],
    ["색인", `<p>번호를 모르고 이름 같은 값으로 찾을 때는, 값과 위치를 적은 색인을 먼저 봅니다. 데이터베이스의 인덱스가 같은 생각이고, 색인이 크면 B-트리 같은 구조로 만듭니다.</p>`],
  ],
  sum: "순차 접근은 앞에서부터, 직접 접근은 위치를 계산해 바로, 색인은 값으로 위치를 찾아 간다" },

{ name: "블록 할당",
  head: "파일의 블록을 디스크 어디에 둘까",
  sub: "같은 4블록짜리 파일이라도 어떻게 흩어 두느냐에 따라, 중간을 읽을 때 디스크를 읽는 횟수가 달라집니다.",
  show: () => choose([["연속 할당", "contig"], ["연결 할당", "linked"], ["색인 할당", "index"]], (k) => play(allocFrames(k))),
  items: [
    ["연속 할당", `<p>블록을 이어 붙여 둡니다. 시작 위치만 알면 어디든 바로 읽지만, 이어진 빈칸이 있어야 하고 파일이 커지면 뒤가 막힐 수 있습니다. 지웠다 만들기를 되풀이하면 작은 빈칸이 흩어집니다(외부 단편화).</p>`],
    ["연결 할당", `<p>블록마다 다음 블록 번호를 적어 사슬처럼 잇습니다. 빈칸 어디든 쓸 수 있지만, 중간을 읽으려면 앞에서부터 따라가야 하고 한 블록이 깨지면 뒤를 잃습니다. 윈도우의 FAT는 이 번호들을 표 하나에 모아 둔 방식입니다.</p>`],
    ["색인 할당", `<p>블록 번호 목록을 따로 한 곳에 적어 둡니다. 목록만 읽으면 어디든 바로 갑니다. ext2 · ext3의 inode가 이 방식이고, 큰 파일은 목록의 목록을 써서 늘립니다. ext4는 이어진 블록 묶음을 목록에 적어 연속 할당의 장점을 더했습니다.</p>`],
  ],
  sum: "연속은 빠르지만 자리 찾기가 어렵고, 연결은 자리는 쉽지만 따라가야 하며, 색인은 목록 한 번만 더 읽으면 된다" },

{ name: "디렉터리 구조",
  head: "폴더를 어떻게 나눌까",
  sub: "사람이 여럿이고 파일이 많아질수록, 이름이 겹치지 않고 정리할 수 있는 구조가 필요합니다.",
  show: () => choose([["한 단계", "one"], ["사용자별 두 단계", "two"], ["트리", "tree"]], (k) => play(dirFrames(k))),
  items: [
    ["한 단계", `<p>모든 파일이 한 폴더에 있습니다. 가장 단순하지만 모든 사람의 파일 이름이 서로 달라야 합니다.</p>`],
    ["두 단계", `<p>사용자마다 자기 폴더가 있어 이름이 겹쳐도 됩니다. 하지만 자기 폴더 안에서 다시 나눌 수 없습니다.</p>`],
    ["트리", `<p>폴더 안에 폴더를 둘 수 있어 지금의 운영체제가 쓰는 구조입니다. 파일은 맨 위에서부터의 절대 경로나, 지금 폴더에서부터의 상대 경로로 찾습니다.</p>`],
    ["그래프", `<p>링크를 쓰면 한 파일이 여러 폴더에 보여 트리가 아니게 됩니다. 폴더에 하드 링크를 허용하면 고리가 생겨 순회가 끝나지 않을 수 있으므로, 리눅스는 폴더의 하드 링크를 막습니다.</p>`],
  ],
  sum: "한 단계는 이름이 겹치고, 두 단계는 더 나눌 수 없으며, 트리는 폴더 안에 폴더를 두어 둘 다 푼다" },

{ name: "링크",
  head: "이름을 하나 더 만들까, 길을 적어 둘까",
  sub: "하드 링크는 같은 파일에 이름을 하나 더 붙이고, 심볼릭 링크는 다른 파일의 경로를 적은 작은 파일입니다. 원본을 지우면 차이가 드러납니다.",
  show: () => choose([["하드 링크", "hard"], ["심볼릭 링크", "soft"], ["링크로 고치면", "edit"]], (k) => play(linkFrames(k))),
  items: [
    ["하드 링크", `<p>폴더에 같은 inode를 가리키는 이름을 하나 더 적습니다. inode는 몇 개의 이름이 가리키는지 세고, 0이 되어야 실제로 지웁니다. 같은 파일 시스템 안에서만 만들 수 있습니다.</p>`],
    ["심볼릭 링크", `<p>경로를 적은 별도의 파일이라 다른 파일 시스템이나 폴더도 가리킬 수 있습니다. 원본이 사라지면 가리킬 곳이 없는 링크가 남습니다. 윈도우의 바로 가기와 비슷합니다.</p>`],
    ["배포에서 쓰는 예", `<p>새 버전을 다른 폴더에 풀어 두고, <code>current</code>라는 심볼릭 링크만 새 폴더로 바꾸면 한 번에 전환되고 되돌리기도 쉽습니다.</p>`],
  ],
  sum: "하드 링크는 같은 inode의 다른 이름이라 원본을 지워도 남고, 심볼릭 링크는 경로라 원본이 사라지면 끊긴다" },
];
