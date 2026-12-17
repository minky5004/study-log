// 메모리 16KB. 같은 요청을 통째로(연속 할당) 넣을 때와 2KB 페이지로 잘라 넣을 때를 견준다
const UNITS = 16, FRAME = 2;
// [이름, 크기 KB]. 크기 0 은 끝나서 나감
const OPS = [["A", 4], ["B", 3], ["C", 5], ["D", 2], ["B", 0], ["D", 0], ["E", 5]];

const holes = (mem) => {
  const h = [];
  let s = -1;
  mem.forEach((x, i) => { if (x === null) { if (s < 0) s = i; } else if (s >= 0) { h.push([s, i - s]); s = -1; } });
  if (s >= 0) h.push([s, mem.length - s]);
  return h;
};

// 연속 할당. 앞에서부터 처음 맞는 빈 자리에 넣는다(최초 적합). compact 면 자리가 없을 때 모아 붙인다
function contig(ops, compact) {
  let mem = Array(UNITS).fill(null);
  const steps = [];
  for (const [p, n] of ops) {
    if (!n) { mem = mem.map((x) => (x === p ? null : x)); steps.push({ p, out: true, mem: [...mem], holes: holes(mem).length }); continue; }
    let h = holes(mem).find(([, len]) => len >= n), moved = false;
    const free = mem.filter((x) => x === null).length, big = Math.max(0, ...holes(mem).map((x) => x[1]));
    if (!h && compact && free >= n) {
      const live = mem.filter((x) => x !== null);
      mem = [...live, ...Array(UNITS - live.length).fill(null)];
      steps.push({ p, n, compact: true, free, big, mem: [...mem] });
      h = holes(mem).find(([, len]) => len >= n);
      moved = true;
    }
    if (!h) { steps.push({ p, n, fail: true, free, big, mem: [...mem] }); continue; }
    for (let i = h[0]; i < h[0] + n; i++) mem[i] = p;
    steps.push({ p, n, at: h[0], moved, mem: [...mem] });
  }
  return steps;
}

// 페이징. 크기를 FRAME 씩 잘라 빈 프레임 아무 데나 넣고, 페이지 테이블에 적는다
function paging(ops) {
  const fr = Array(UNITS / FRAME).fill(null), tables = {}, steps = [];
  for (const [p, n] of ops) {
    if (!n) { (tables[p] || []).forEach((f) => (fr[f] = null)); delete tables[p]; steps.push({ p, out: true, fr: fr.map((x) => x && { ...x }) }); continue; }
    const need = Math.ceil(n / FRAME), free = fr.flatMap((x, i) => (x ? [] : [i]));
    if (free.length < need) { steps.push({ p, n, need, fail: true, fr: fr.map((x) => x && { ...x }) }); continue; }
    tables[p] = free.slice(0, need);
    tables[p].forEach((f, k) => (fr[f] = { p, k, used: Math.min(FRAME, n - k * FRAME) }));
    steps.push({ p, n, need, table: [...tables[p]], waste: need * FRAME - n, fr: fr.map((x) => x && { ...x }), apart: tables[p].some((f, k) => k && f !== tables[p][k - 1] + 1) });
  }
  return steps;
}

const kb = (p, n) => `${p} ${n}KB`;
const bar = (mem, hi) => group(`메모리 ${UNITS}KB — 한 칸 1KB`, cells(mem.map((x) => (x === null ? cell("빔", "empty") : cell(x, x === hi ? "good" : "")))));

function contigFrames(compact) {
  const frames = [{ html: bar(Array(UNITS).fill(null)), text: `메모리 ${UNITS}KB가 비어 있습니다. 프로세스는 통째로, 이어진 빈 칸에만 들어갈 수 있습니다.` }];
  contig(OPS, compact).forEach((s, i, all) => {
    let text, label = s.out ? `${s.p} 나감` : `${kb(s.p, s.n)} 들어옴`;
    if (s.out) text = `${josa(s.p, "이", "가")} 끝나서 자리를 비웠습니다. 빈 자리가 ${holes(s.mem).length}군데로 나뉘어 있습니다.`;
    else if (s.fail) text = `빈 칸은 모두 ${s.free}KB로 ${s.n}KB보다 많습니다. 그런데 가장 큰 빈 자리가 ${s.big}KB라 ${josa(s.p, "이", "가")} 들어갈 수 없습니다. 이것이 외부 단편화입니다.`;
    else if (s.compact) text = `${josa(s.p, "이", "가")} ${s.n}KB를 요청했지만 가장 큰 빈 자리가 ${s.big}KB입니다. 빈 칸은 모두 ${s.free}KB라 모으면 들어갑니다. 프로세스들을 앞으로 옮겨 빈 칸을 하나로 모읍니다(압축). 옮기는 동안 그 프로세스들은 멈춰야 합니다.`;
    else if (s.moved) { label = "모은 자리에 넣기"; text = `모은 빈 자리의 ${s.at}KB 칸부터 ${josa(s.p, "을", "를")} 넣습니다.`; }
    else text = `${josa(s.p, "이", "가")} ${s.n}KB를 요청합니다. 앞에서부터 찾아 처음 맞는 빈 자리, ${s.at}KB 칸부터 넣습니다.`;
    frames.push({ label, text, html: bar(s.mem, s.out ? null : s.p) + (i === all.length - 1 ? score(`남은 빈 칸 <b>${s.mem.filter((x) => x === null).length}KB</b> · 빈 자리 <b>${holes(s.mem).length}군데</b>`) : "") });
  });
  return frames;
}

function pagingFrames() {
  const view = (s) => {
    const fr = group(`프레임 ${UNITS / FRAME}개 — 한 프레임 ${FRAME}KB`, cells(s.fr.map((x, i) => (x ? cell(`${x.p}${x.k}`, x.p === s.p && !s.out ? "good" : "", x.used < FRAME ? `${FRAME - x.used}KB 빔` : `프레임 ${i}`) : cell("빔", "empty", `프레임 ${i}`)))));
    const tb = s.table ? group(`${s.p}의 페이지 테이블`, cells(s.table.map((f, k) => cell(`${k} → ${f}`, "", `페이지 ${k}`)))) : "";
    return groups([fr, tb].filter(Boolean));
  };
  const steps = paging(OPS);
  const frames = [{ html: view({ fr: Array(UNITS / FRAME).fill(null) }), text: `같은 요청을 이번에는 ${FRAME}KB짜리 페이지로 잘라 넣습니다. 메모리도 같은 크기의 프레임 ${UNITS / FRAME}개로 나눠 둡니다.` }];
  let waste = 0;
  steps.forEach((s, i) => {
    const say2 = [];
    if (s.out) say2.push(`${josa(s.p, "이", "가")} 끝나서 프레임을 돌려줍니다.`);
    else if (s.fail) say2.push(`빈 프레임이 모자라 ${josa(s.p, "이", "가")} 들어갈 수 없습니다.`);
    else {
      waste += s.waste;
      say2.push(`${s.p}의 ${s.n}KB를 ${s.need}페이지로 자릅니다. 빈 프레임이면 어디든 넣고, 페이지마다 어느 프레임에 넣었는지 페이지 테이블에 적습니다.`);
      if (s.apart) say2.push("이어져 있지 않은 프레임에 흩어져 들어갔지만 문제없습니다.");
      if (s.waste) say2.push(`마지막 페이지는 ${FRAME - s.waste}KB만 써서 ${s.waste}KB가 남습니다(내부 단편화).`);
    }
    const end = i === steps.length - 1;
    if (end) say2.push(`통째로 넣을 때는 못 들어가던 ${josa(s.p, "이", "가")} 들어갔습니다.`);
    frames.push({ label: s.out ? `${s.p} 나감` : `${kb(s.p, s.n)} 들어옴`, text: say2.join(" "), html: view(s) + (end ? score(`외부 단편화 <b>없음</b> · 내부 단편화 <b>${waste}KB</b>`) : "") });
  });
  return frames;
}

// 주소 바꾸기. 페이지 16바이트, 논리 주소 6비트(위 2비트 페이지 번호 · 아래 4비트 오프셋)
const PAGE = 16, OFF_BITS = 4, TABLE = [5, 1, 6];
function translate(addr) {
  const page = addr >> OFF_BITS, off = addr & (PAGE - 1);
  return page < TABLE.length ? { page, off, frame: TABLE[page], phys: TABLE[page] * PAGE + off } : { page, off, trap: true };
}
const bin = (n, w) => n.toString(2).padStart(w, "0");
function addrFrames(addr) {
  const r = translate(addr);
  const bits = (n, w, cut, cls) => {
    const all = [...bin(n, w)].map((b, i) => cell(b, i < w - cut ? cls : ""));
    return groups([group(w > 6 ? "프레임 번호" : "페이지 번호", cells(all.slice(0, w - cut))), group("오프셋", cells(all.slice(w - cut)))]);
  };
  const table = (on) => group("페이지 테이블", cells(TABLE.map((f, k) => cell(`${k} → ${f}`, k === on ? "good" : "", `페이지 ${k}`))));
  const f = [
    { html: groups([group(`논리 주소 ${addr}`, bits(addr, 6, OFF_BITS, "")), table()]), text: `CPU가 논리 주소 ${josa(addr, "을", "를")} 씁니다. 페이지가 ${PAGE}바이트라 아래 ${OFF_BITS}비트는 페이지 안의 위치(오프셋)이고, 나머지 위쪽 비트가 페이지 번호입니다.` },
    { label: "둘로 나누기", html: groups([group(`논리 주소 ${addr}`, bits(addr, 6, OFF_BITS, "on")), table()]), text: `위 ${josa(bin(r.page, 2), "은", "는")} 페이지 ${r.page}, 아래 ${josa(bin(r.off, OFF_BITS), "은", "는")} 오프셋 ${r.off}입니다. 나누기를 하지 않고 비트를 자르기만 하면 됩니다.` },
  ];
  if (r.trap) {
    f.push({ label: "페이지 테이블 보기", html: groups([group(`논리 주소 ${addr}`, bits(addr, 6, OFF_BITS, "on")), table(-1)]) + score("<b>트랩</b> — 이 프로세스의 페이지가 아님"), text: `페이지 테이블에는 페이지 0~${TABLE.length - 1}만 있습니다. 페이지 ${josa(r.page, "은", "는")} 이 프로세스의 것이 아니라서 MMU가 트랩을 일으키고 운영체제가 넘겨받습니다. 보통은 프로그램이 멈춥니다.` });
    return f;
  }
  f.push({ label: "페이지 테이블 보기", html: groups([group(`논리 주소 ${addr}`, bits(addr, 6, OFF_BITS, "on")), table(r.page)]), text: `페이지 테이블에서 페이지 ${josa(r.page, "을", "를")} 찾으면 프레임 ${r.frame}입니다.` });
  f.push({ label: "물리 주소 만들기", html: groups([group(`물리 주소 ${r.phys}`, bits(r.phys, 7, OFF_BITS, "good")), table(r.page)]) + score(`논리 ${addr} → 물리 <b>${r.phys}</b>`),
    text: `프레임 번호 ${bin(r.frame, 3)} 뒤에 오프셋 ${josa(bin(r.off, OFF_BITS), "을", "를")} 그대로 붙이면 물리 주소 ${r.phys}입니다. ${r.frame} × ${PAGE} + ${josa(r.off, "과", "와")} 같습니다.` });
  return f;
}

// TLB: 최근에 바꾼 페이지 번호 → 프레임 번호를 몇 개만 들고 있는 작은 하드웨어 표. 꽉 차면 가장 오래 안 쓴 것을 뺀다
const TLB_REFS = [0, 0, 1, 1, 0, 2, 2, 2, 1, 0, 0, 2];
function tlb(refs, size) {
  const t = [], steps = [];
  let reads = 0;
  refs.forEach((p) => {
    const at = t.indexOf(p), hit = at !== -1;
    let out = null;
    if (hit) t.splice(at, 1);
    else if (size && t.length === size) out = t.shift();
    if (size) t.push(p);
    reads += hit ? 1 : 2;
    steps.push({ p, hit, out, t: [...t], reads });
  });
  return steps;
}
function tlbFrames(size) {
  const steps = tlb(TLB_REFS, size);
  const line = (k) => group("쓰는 페이지 차례", cells(TLB_REFS.map((p, i) => (i < k ? cell(p, steps[i].hit ? "good" : "bad", steps[i].hit ? "적중" : "표 읽음") : i === k ? cell(p, "on", "지금") : cell(p)))));
  const box = (s) => (size ? group(`TLB ${size}칸`, cells(Array.from({ length: size }, (_, i) => (s && s.t[i] !== undefined ? cell(s.t[i], s.t[i] === s.p ? "good" : "", i === s.t.length - 1 ? "최근" : "") : cell("빔", "empty"))))) : "");
  const frames = [{ html: groups([line(-1), box()].filter(Boolean)), text: size ? `페이지 ${TLB_REFS.length}번을 차례로 씁니다. 최근에 바꾼 주소를 TLB ${size}칸에 적어 두고 먼저 봅니다.` : `페이지 ${TLB_REFS.length}번을 차례로 씁니다. 페이지 테이블도 메모리에 있어서, 주소를 바꾸려면 메모리를 한 번 더 읽어야 합니다.` }];
  steps.forEach((s, i) => {
    let text;
    if (!size) text = "페이지 테이블을 한 번 읽고, 데이터를 한 번 더 읽습니다. 메모리를 두 번 읽습니다.";
    else if (s.hit) text = `페이지 ${josa(s.p, "은", "는")} TLB에 있습니다. 바로 프레임을 알아서 데이터만 한 번 읽습니다.`;
    else text = `페이지 ${josa(s.p, "은", "는")} TLB에 없어 페이지 테이블을 읽은 뒤 TLB에 적어 둡니다.${s.out !== null ? ` 칸이 꽉 차서 가장 오래 안 쓴 페이지 ${josa(s.out, "을", "를")} 뺍니다.` : ""}`;
    const end = i === steps.length - 1;
    if (end) text += ` 모두 끝났습니다. 메모리를 ${s.reads}번 읽었습니다.`;
    const hits = steps.filter((x) => x.hit).length;
    frames.push({ label: `페이지 ${s.p}`, text, html: groups([line(end ? TLB_REFS.length : i), box(s)].filter(Boolean)) + score(`메모리 읽기 <b>${s.reads}번</b>${size ? ` · TLB 적중 <b>${steps.slice(0, i + 1).filter((x) => x.hit).length}번</b>` : ""}`) + (end && size ? score(`적중률 <b>${Math.round((hits / steps.length) * 100)}%</b>`) : "") });
  });
  return frames;
}

// 세그먼테이션. 의미 단위로 크기가 다른 조각. 표에 시작(base)과 길이(limit)를 적는다
const MEMORY = 7000;
const SEGS = [{ name: "코드", base: 1000, limit: 800 }, { name: "데이터", base: 6000, limit: 500 }, { name: "힙", base: 4000, limit: 700 }, { name: "스택", base: 2500, limit: 1000 }];
function segAddr(seg, off) {
  const s = SEGS[seg];
  return off < s.limit ? { phys: s.base + off } : { trap: true };
}
// 메모리 지도: 세그먼트와 그 사이 빈 자리. 0~1000 은 운영체제
function segMap() {
  const used = [{ name: "운영체제", base: 0, limit: 1000 }, ...SEGS].sort((a, b) => a.base - b.base), out = [];
  let at = 0;
  for (const s of used) { if (s.base > at) out.push({ hole: true, base: at, limit: s.base - at }); out.push(s); at = s.base + s.limit; }
  if (at < MEMORY) out.push({ hole: true, base: at, limit: MEMORY - at });
  return out;
}
function segFrames([seg, off]) {
  const s = SEGS[seg], r = segAddr(seg, off);
  const table = (on, cls = "good") => group("세그먼트 테이블", cells(SEGS.map((x, i) => cell(x.name, i === on ? cls : "", `시작 ${x.base} · 길이 ${x.limit}`))));
  const map = (on) => group(`메모리 ${MEMORY}바이트`, cells(segMap().map((x) => (x.hole ? cell("빔", "empty", `${x.limit}`) : cell(x.name, x.name === on ? "good" : "", `${x.base}~${x.base + x.limit}`)))));
  const f = [
    { html: groups([table(), map()]), text: `프로그램을 코드 · 데이터 · 힙 · 스택처럼 뜻이 있는 조각으로 나눕니다. 조각마다 크기가 달라서, 표에 시작 주소와 길이를 함께 적습니다. 주소는 (세그먼트, 오프셋) 둘로 씁니다.` },
    { label: `${s.name} 찾기`, html: groups([table(seg), map()]), text: `CPU가 (${s.name}, ${josa(off, "을", "를").replace(/(을|를)$/, ")$1")} 씁니다. 세그먼트 테이블에서 ${s.name}의 시작 ${s.base}, 길이 ${josa(s.limit, "을", "를")} 읽습니다.` },
  ];
  if (r.trap) f.push({ label: "길이와 견주기", html: groups([table(seg, "bad"), map()]) + score("<b>트랩</b> — 세그먼트 밖"), text: `오프셋 ${josa(off, "이", "가")} 길이 ${s.limit}보다 크거나 같아서 ${s.name} 밖을 가리킵니다. MMU가 트랩을 일으켜 운영체제가 넘겨받습니다. 흔히 말하는 세그멘테이션 폴트입니다.` });
  else f.push({ label: "길이와 견주기", html: groups([table(seg), map(s.name)]) + score(`(${s.name}, ${off}) → 물리 <b>${r.phys}</b>`), text: `오프셋 ${josa(off, "이", "가")} 길이 ${s.limit}보다 작아서 안쪽입니다. 시작 ${s.base}에 ${josa(off, "을", "를")} 더하면 물리 주소 ${r.phys}입니다.` });
  const holes2 = segMap().filter((x) => x.hole);
  f.at(-1).text += ` 세그먼트 사이에 빈 자리가 ${holes2.length}군데, 가장 큰 것이 ${Math.max(...holes2.map((x) => x.limit))}바이트입니다. 크기가 제각각이라 외부 단편화가 다시 생깁니다.`;
  return f;
}

const PAGING_SEGMENTATION = [
{ name: "통째로 넣으면",
  head: "빈 칸이 충분해도 못 들어갈 수 있다",
  sub: "프로세스를 메모리의 이어진 한 덩어리에 넣는 방식을 연속 할당이라고 합니다. 들어오고 나가기를 되풀이하면 빈 칸이 여기저기 흩어집니다.",
  show: () => choose([["그대로 두면", 0], ["모아 붙이면", 1]], (c) => play(contigFrames(c))),
  items: [
    ["외부 단편화", `<p>빈 칸을 다 더하면 충분한데, 이어진 자리가 없어 못 들어가는 것을 <b>외부 단편화</b>라고 합니다. 빈 칸이 프로세스 <b>바깥</b>에 흩어져 남는다는 뜻입니다.</p>`],
    ["압축", `<p>프로세스들을 한쪽으로 옮겨 빈 칸을 모으는 것을 <b>압축</b>(compaction)이라고 합니다. 단편화는 풀리지만 옮기는 동안 프로세스를 멈추고 메모리를 통째로 복사해야 해서 비쌉니다.</p>`],
    ["어느 빈 자리에 넣을까", `<p>처음 맞는 자리(최초 적합), 맞는 것 중 가장 작은 자리(최적 적합), 가장 큰 자리(최악 적합)가 있습니다. 그림은 최초 적합입니다. 어느 것을 써도 외부 단편화를 없애지는 못합니다.</p>`],
    ["고정 크기로 미리 나누면", `<p>메모리를 정해진 크기의 칸으로 미리 나눠 두면 외부 단편화는 줄지만, 칸보다 작은 프로세스가 들어가면 칸 <b>안</b>에 남는 공간이 생깁니다. 이것이 <b>내부 단편화</b>입니다.</p>`],
  ],
  sum: "이어진 자리에만 넣으면 빈 칸이 흩어져 외부 단편화가 생기고, 모아 붙이는 압축은 비싸다" },

{ name: "같은 크기로 자르면",
  head: "잘게 잘라 아무 빈 칸에나 넣으면 외부 단편화가 사라진다",
  sub: "페이징은 프로세스를 같은 크기의 페이지로, 메모리를 같은 크기의 프레임으로 나눕니다. 앞 탭과 같은 순서로 같은 요청이 들어옵니다.",
  show: () => play(pagingFrames()),
  items: [
    ["페이지와 프레임", `<p>프로세스 쪽 조각이 <b>페이지</b>, 메모리 쪽 칸이 <b>프레임</b>입니다. 크기가 같아서 어느 페이지든 어느 빈 프레임에나 넣을 수 있습니다. 실제 운영체제에서는 보통 4KB입니다.</p>`],
    ["페이지 테이블", `<p>프로세스마다 "페이지 몇 번이 프레임 몇 번에 있는지" 적은 표가 있습니다. 이 표가 있어서 프로세스는 자기가 이어진 메모리를 쓴다고 여기고, 실제로는 흩어져 있어도 됩니다.</p>`],
    ["남는 것은 내부 단편화", `<p>크기가 페이지의 배수가 아니면 마지막 페이지가 덜 찹니다. 평균으로 프로세스마다 반 페이지쯤입니다. 외부 단편화와 달리 크기가 정해져 있어 부담이 작습니다.</p>`],
    ["페이지 크기 고르기", `<p>페이지가 크면 마지막 페이지에서 버리는 공간이 늘고, 작으면 페이지 테이블이 커집니다. 둘 사이의 타협이라 요즘은 4KB를 기본으로 하고 큰 페이지(2MB 등)를 함께 씁니다.</p>`],
  ],
  sum: "페이징은 외부 단편화를 없애는 대신 조금의 내부 단편화와 페이지 테이블이라는 비용을 낸다" },

{ name: "주소를 바꾸는 법",
  head: "번호는 표에서 바꾸고 오프셋은 그대로 붙인다",
  sub: "프로그램이 쓰는 주소는 논리 주소이고, 실제 메모리의 주소는 물리 주소입니다. CPU 안의 MMU가 메모리를 쓸 때마다 이 둘을 바꿉니다. 이 프로세스의 페이지는 3개입니다.",
  show: () => choose([["주소 11", 11], ["주소 43", 43], ["주소 50", 50]], (a) => play(addrFrames(a))),
  items: [
    ["MMU", `<p>주소 바꾸기는 운영체제가 아니라 하드웨어인 <b>MMU</b>(메모리 관리 장치)가 메모리를 쓸 때마다 합니다. 운영체제는 페이지 테이블을 만들어 두고, 문제가 생겼을 때만 나섭니다.</p>`],
    ["왜 2의 거듭제곱일까", `<p>페이지 크기가 2의 거듭제곱이면 주소를 페이지 크기로 나누는 일이 비트를 자르는 일이 됩니다. 4KB 페이지라면 아래 12비트가 오프셋입니다.</p>`],
    ["표에 함께 적는 것", `<p>페이지 테이블의 한 줄에는 프레임 번호와 함께 지금 메모리에 있는지(유효 비트), 읽기만 되는지 같은 보호 비트도 들어 있습니다. 읽기 전용 페이지에 쓰려 하면 MMU가 트랩을 일으킵니다.</p>`],
    ["base와 limit", `<p>페이징 이전에는 프로세스마다 시작 주소(base)와 크기(limit) 두 레지스터로 주소를 바꾸고 범위를 지켰습니다. base 이상, base+limit 미만만 쓸 수 있습니다. 이 두 레지스터는 커널 모드에서만 바꿀 수 있습니다.</p>`],
  ],
  sum: "논리 주소의 페이지 번호는 페이지 테이블에서 프레임 번호로 바꾸고, 오프셋은 그대로 붙인다" },

{ name: "표를 볼 때마다",
  head: "주소를 바꾸느라 메모리를 두 번 읽지 않게 TLB를 둔다",
  sub: "페이지 테이블도 메모리에 있어서, 그냥 두면 데이터를 한 번 읽을 때마다 메모리를 두 번 읽게 됩니다. 최근에 바꾼 결과를 적어 두는 작은 하드웨어 표가 TLB입니다.",
  show: () => choose([["TLB 없이", 0], ["TLB 2칸", 2]], (n) => play(tlbFrames(n))),
  items: [
    ["TLB", `<p><b>TLB</b>(Translation Lookaside Buffer)는 MMU 안에 있는 주소 변환 전용 캐시입니다. 칸 수는 수십~수천 개로 작지만, 프로그램은 같은 페이지를 이어서 쓰는 일이 많아서 대부분 TLB에서 끝납니다.</p>`],
    ["문맥 교환과 TLB", `<p>프로세스가 바뀌면 페이지 테이블도 바뀝니다. 그래서 TLB를 비우거나, 칸마다 어느 프로세스의 것인지 표시(ASID)해 둡니다. 비우면 바뀐 직후 한동안 TLB에서 계속 놓칩니다.</p>`],
    ["페이지 테이블이 너무 크면", `<p>32비트 주소에 4KB 페이지면 페이지가 2<sup>20</sup>개라 표가 프로세스마다 4MB입니다. 그래서 표를 다시 페이지로 나눠 쓰는 부분만 두는 <b>다단계 페이지 테이블</b>을 씁니다. 64비트 x86은 4단계입니다.</p>`],
  ],
  sum: "TLB는 주소 변환 결과를 기억해 두어, 대부분의 접근을 메모리 한 번 읽기로 끝낸다" },

{ name: "의미대로 자르면",
  head: "뜻대로 자르면 다루기 쉽지만 외부 단편화가 돌아온다",
  sub: "세그먼테이션은 프로그램을 같은 크기가 아니라 코드 · 데이터 · 힙 · 스택처럼 뜻이 있는 조각으로 나눕니다. 주소 세 개를 바꿔 보세요.",
  show: () => choose([["(코드, 300)", "0,300"], ["(데이터, 620)", "1,620"], ["(스택, 950)", "3,950"]], (k) => play(segFrames(k.split(",").map(Number)))),
  items: [
    ["세그먼트 테이블", `<p>세그먼트마다 시작 주소(base)와 길이(limit)를 적습니다. 오프셋이 길이보다 작으면 시작 주소에 더하고, 아니면 트랩을 일으킵니다. 프로세스 하나에 base · limit 쌍이 여러 개 있는 셈입니다.</p>`],
    ["좋은 점", `<p>조각이 뜻과 맞아서 "코드는 읽기만", "스택은 쓰기도" 처럼 보호를 걸기 쉽고, 여러 프로세스가 같은 코드 세그먼트를 나눠 쓰기도 쉽습니다.</p>`],
    ["외부 단편화", `<p>세그먼트 하나는 메모리에 이어서 들어가야 하고 크기가 제각각이라, 첫 탭의 연속 할당과 같은 외부 단편화가 생깁니다. 내부 단편화는 없습니다.</p>`],
    ["요즘은", `<p>세그먼트를 다시 페이지로 나누는 방식(페이지화된 세그먼테이션)으로 둘의 장점을 합치기도 했습니다. 지금의 64비트 x86은 세그먼테이션을 거의 쓰지 않고 페이징으로 메모리를 관리합니다.</p>`],
  ],
  sum: "세그먼테이션은 보호와 공유가 쉽지만, 조각 크기가 달라 외부 단편화가 생긴다" },
];
