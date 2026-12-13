// 모든 화면에 실리는 스크립트. 없어도 읽는 데 지장이 없는 것만 둔다.

document.addEventListener('DOMContentLoaded', () => {
    // 상단 메뉴의 지금 위치
    document.querySelectorAll('.topbar nav a').forEach(link => {
        if (link.pathname === location.pathname) {
            link.setAttribute('aria-current', 'page');
        }
    });

    // 좁은 화면에서 접혀 있는 왼쪽 메뉴
    const toggle = document.querySelector('.side-toggle');
    const side = document.getElementById('side');
    if (toggle && side) {
        toggle.addEventListener('click', () =>
                toggle.setAttribute('aria-expanded', String(side.classList.toggle('open'))));
    }
});
