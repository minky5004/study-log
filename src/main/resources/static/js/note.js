// 글 화면. 노트 본문은 새니타이즈를 거친 HTML 이라 목차와 접기를 여기서 붙인다.
// 스크립트가 없으면 본문이 그대로 펼쳐져 있을 뿐 빠지는 내용은 없다.

document.addEventListener('DOMContentLoaded', () => {
    const note = document.querySelector('.note');
    if (!note) {
        return;
    }
    foldQuestions(note);
    embedInteractive(note);
    buildToc([...note.querySelectorAll('h2, h3')], document.querySelector('.toc'));
});

/**
 * "Q." 로 시작하는 인용을 누르면 답이 나오는 상자로 바꾼다. 답은 인용 안의 나머지 문단이고,
 * 인용이 질문 하나뿐이면 다음 인용이나 제목 앞까지다.
 * 그 밖의 인용은 건드리지 않는다 — 예전 기록은 인용을 진짜 인용으로 쓴다.
 */
function foldQuestions(note) {
    note.querySelectorAll(':scope > blockquote').forEach(quote => {
        const [first, ...answer] = quote.children;
        if (!/^Q\.\s/.test(first?.textContent.trim() ?? '')) {
            return;
        }
        // 질문 바로 아랫줄의 답은 같은 문단으로 묶여 온다. 굵은 글씨가 질문의 끝이다
        const bold = first.firstElementChild;
        if (bold?.tagName === 'STRONG' && /^Q\.\s+\S/.test(bold.textContent)) {
            const rest = document.createElement('p');
            while (bold.nextSibling) {
                rest.append(bold.nextSibling);
            }
            if (rest.textContent.trim()) {
                answer.unshift(rest);
            }
        }
        const question = first.textContent.trim();

        const box = document.createElement('details');
        const summary = document.createElement('summary');
        box.className = 'qa';
        summary.textContent = question.replace(/^Q\.\s*/, '');
        box.append(summary, ...answer);
        quote.before(box);
        while (answer.length === 0 && quote.nextElementSibling
                && !/^(BLOCKQUOTE|H[1-6])$/.test(quote.nextElementSibling.tagName)) {
            box.append(quote.nextElementSibling);
        }
        quote.remove();
    });
}

/**
 * /interactive/ 아래 페이지로 가는 링크가 문단 하나를 혼자 쓰면 그 자리에 페이지를 펼친다.
 * 새니타이즈가 iframe 을 지우므로 노트에는 링크만 적는다. 스크립트가 없어도 링크로 남는다.
 */
function embedInteractive(note) {
    note.querySelectorAll(':scope > p > a:only-child').forEach(link => {
        const paragraph = link.parentElement;
        if (link.origin !== location.origin || !link.pathname.startsWith('/interactive/')
                || paragraph.textContent.trim() !== link.textContent.trim()) {
            return;
        }

        const frame = document.createElement('iframe');
        frame.className = 'interactive';
        frame.title = link.textContent;
        frame.src = link.href;
        // 안쪽 내용이 버튼을 누를 때마다 길어진다. 높이를 맞춰 두면 스크롤이 둘로 갈리지 않는다
        frame.addEventListener('load', () => {
            const content = frame.contentDocument.querySelector('main');
            new ResizeObserver(() => {
                frame.style.height = `${Math.ceil(content.getBoundingClientRect().height)}px`;
            }).observe(content);
        });
        paragraph.replaceWith(frame);
    });
}

function buildToc(headings, toc) {
    if (headings.length < 2) {
        return;
    }

    const list = document.createElement('ul');
    const links = headings.map((heading, index) => {
        heading.id = `section-${index + 1}`;
        const link = document.createElement('a');
        link.href = `#${heading.id}`;
        link.textContent = heading.textContent;
        link.className = `toc-${heading.tagName.toLowerCase()}`;
        const item = document.createElement('li');
        item.append(link);
        list.append(item);
        return link;
    });
    const title = document.createElement('b');
    title.textContent = '이 글의 목차';
    toc.append(title, list);
    toc.hidden = false;

    const mark = () => {
        const page = document.documentElement;
        // 마지막 절이 짧으면 끝까지 내려도 제목이 기준선에 닿지 않는다
        const atEnd = scrollY > 0 && innerHeight + scrollY >= page.scrollHeight - 2;
        const passed = headings.filter(heading => heading.getBoundingClientRect().top < 120).length;
        const current = atEnd ? headings.length - 1 : Math.max(0, passed - 1);
        links.forEach((link, index) => link.classList.toggle('on', index === current));
        // 절이 많으면 목차 자체가 화면보다 길다. 지금 위치가 목차 안에서 늘 보이게 한다
        toc.scrollTop = links[current].offsetTop - toc.clientHeight / 2;
    };
    addEventListener('scroll', mark, { passive: true });
    mark();

    // 제목의 id 는 방금 생겼다. 절 주소로 바로 들어온 경우 브라우저는 이미 이동을 포기한 뒤다
    if (location.hash) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
}
