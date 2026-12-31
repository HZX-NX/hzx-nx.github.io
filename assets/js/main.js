// 导航栏滚动高亮
window.addEventListener('scroll', () => {
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('.nav-menu a');
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if(pageYOffset >= sectionTop - 150) {
            current = section.getAttribute('id');
        }
    });
    navLinks.forEach(link => {
        link.classList.remove('active');
        if(link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
});

// 平滑滚动跳转
function scrollToSection(id) {
    document.getElementById(id).scrollIntoView({behavior: 'smooth'});
}

// 自动加载最新论文
window.addEventListener('load', async () => {
    try {
        const res = await fetch('./papers.json?t=' + Date.now());
        if(res.ok) {
            const papers = await res.json();
            const paperListDom = document.getElementById('paperList');
            paperListDom.innerHTML = '';
            papers.forEach(paper => {
                const item = document.createElement('div');
                item.className = 'paper-item';
                item.innerHTML = `
                <div class="paper-title">${paper.title}</div>
                <div class="paper-meta">${paper.date} | ${paper.authors}</div>
                <div class="paper-abstract">${paper.abstract}</div>
                `;
                paperListDom.appendChild(item);
            });
        }
    } catch (e) {
        console.log('使用本地预设论文兜底');
    }
})
