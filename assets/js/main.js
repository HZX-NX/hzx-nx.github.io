/* ============================================================
   BioResearch — main.js
   功能：导航平滑滚动与高亮、滚动渐入、分子背景、
        arXiv 论文同步（多级代理回退）、Giscus 加载、
        博客本地点赞（localStorage）
   ============================================================ */

(function () {
  "use strict";

  const $ = (selector, ctx = document) => ctx.querySelector(selector);
  const $$ = (selector, ctx = document) => Array.from(ctx.querySelectorAll(selector));

  /* ============================================================
     1. 导航栏：滚动毛玻璃、移动端菜单、当前区块高亮
     ============================================================ */
  const header = $("#site-header");
  const navLinks = $$(".nav-link");
  const navToggle = $("#nav-toggle");
  const navLinksWrap = $("#nav-links");

  function onScrollHeader() {
    if (window.scrollY > 24) {
      header.classList.add("scrolled");
    } else {
      header.classList.remove("scrolled");
    }
  }
  onScrollHeader();
  window.addEventListener("scroll", onScrollHeader, { passive: true });

  if (navToggle && navLinksWrap) {
    navToggle.addEventListener("click", () => {
      const open = navLinksWrap.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
    });

    navLinksWrap.addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        navLinksWrap.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  const sections = $$("section[id]");

  function setActiveNav() {
    const scrollPos = window.scrollY + header.offsetHeight + 80;
    let currentId = sections.length ? sections[0].id : "";

    for (const section of sections) {
      if (section.offsetTop <= scrollPos) {
        currentId = section.id;
      }
    }

    navLinks.forEach((link) => {
      link.classList.toggle(
        "active",
        link.getAttribute("href") === `#${currentId}`
      );
    });
  }

  let navTick = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!navTick) {
        window.requestAnimationFrame(() => {
          setActiveNav();
          navTick = false;
        });
        navTick = true;
      }
    },
    { passive: true }
  );
  setActiveNav();

  /* ============================================================
     2. 滚动渐入
     ============================================================ */
  const revealEls = $$(".reveal");

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ============================================================
     3. 分子动态背景
     ============================================================ */
  const canvas = $("#molecule-canvas");

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let atoms = [];
    let rafId = null;

    const CONFIG = {
      density: 0.00009,
      minAtoms: 16,
      maxAtoms: 48,
      atomRadius: [1.6, 4.2],
      linkDistance: 150,
      speed: 0.16,
      colors: [
        "rgba(78, 205, 196, 0.55)",
        "rgba(78, 205, 196, 0.3)",
        "rgba(160, 230, 220, 0.4)",
        "rgba(110, 200, 255, 0.35)"
      ]
    };

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildAtoms();
    }

    function randomBetween(min, max) {
      return min + Math.random() * (max - min);
    }

    function buildAtoms() {
      const count = Math.min(
        CONFIG.maxAtoms,
        Math.max(CONFIG.minAtoms, Math.floor(width * height * CONFIG.density))
      );

      atoms = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: randomBetween(-CONFIG.speed, CONFIG.speed),
        vy: randomBetween(-CONFIG.speed, CONFIG.speed),
        r: randomBetween(CONFIG.atomRadius[0], CONFIG.atomRadius[1]),
        color: CONFIG.colors[Math.floor(Math.random() * CONFIG.colors.length)],
        phase: Math.random() * Math.PI * 2,
        pulse: randomBetween(0.4, 1.2)
      }));
    }

    function drawAtom(atom, time) {
      const pulse = 1 + Math.sin(time * 0.001 * atom.pulse + atom.phase) * 0.12;
      const radius = atom.r * pulse;

      ctx.beginPath();
      ctx.arc(atom.x, atom.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = atom.color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(atom.x, atom.y, radius + 2.2, 0, Math.PI * 2);
      ctx.strokeStyle = atom.color.replace(/[\d.]+\)$/, "0.12)");
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function drawBonds() {
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const a = atoms[i];
          const b = atoms[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < CONFIG.linkDistance) {
            const alpha = (1 - dist / CONFIG.linkDistance) * 0.3;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(78, 205, 196, ${alpha})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }
      }
    }

    function updateAtoms() {
      for (const atom of atoms) {
        atom.x += atom.vx;
        atom.y += atom.vy;

        if (atom.x < -20) atom.x = width + 20;
        if (atom.x > width + 20) atom.x = -20;
        if (atom.y < -20) atom.y = height + 20;
        if (atom.y > height + 20) atom.y = -20;
      }
    }

    function animate(time) {
      ctx.clearRect(0, 0, width, height);
      drawBonds();
      updateAtoms();
      atoms.forEach((atom) => drawAtom(atom, time));
      rafId = window.requestAnimationFrame(animate);
    }

    function start() {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeCanvas();
      rafId = window.requestAnimationFrame(animate);
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      resizeCanvas();
      ctx.clearRect(0, 0, width, height);
      drawBonds();
      atoms.forEach((atom) => drawAtom(atom, 0));
    } else {
      start();
    }

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (reduceMotion) {
          resizeCanvas();
        } else {
          start();
        }
      }, 180);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!reduceMotion && !rafId) {
        rafId = window.requestAnimationFrame(animate);
      }
    });
  }

  /* ============================================================
     4. arXiv 论文同步（多级代理回退）
     ============================================================ */
  const paperListEl = $("#paper-list");
  const papersStatusEl = $("#papers-status");
  const papersStatusText = $("#papers-status-text");
  const papersSourceEl = $("#papers-source");
  const paperCountEl = $("#paper-count");

  const ARXIV_QUERY =
    "https://export.arxiv.org/api/query" +
    "?search_query=cat:q-bio" +
    "&start=0" +
    "&max_results=8" +
    "&sortBy=submittedDate" +
    "&sortOrder=descending";

  const ARXIV_FALLBACK_URL = "https://arxiv.org/list/q-bio/recent";

  const CORS_PROXIES = [
    (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
    (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`
  ];

  function hidePapersStatus() {
    if (papersStatusEl) papersStatusEl.hidden = true;
  }

  function showPapersMessage(messageHtml, isError) {
    if (!paperListEl) return;
    paperListEl.innerHTML = "";
    const box = document.createElement("div");
    box.className = "papers-empty";
    box.innerHTML = messageHtml;
    if (isError) {
      box.style.borderColor = "rgba(255, 120, 120, 0.35)";
    }
    paperListEl.appendChild(box);
  }

  function parseAtomXML(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "application/xml");

    if (doc.querySelector("parsererror")) {
      throw new Error("Atom XML 解析失败");
    }

    const entries = Array.from(doc.querySelectorAll("entry"));
    if (!entries.length) {
      throw new Error("未返回论文条目");
    }

    return entries.map((entry) => {
      const titleEl = entry.querySelector("title");
      const summaryEl = entry.querySelector("summary");
      const publishedEl = entry.querySelector("published");
      const idEl = entry.querySelector("id");

      const links = Array.from(entry.querySelectorAll("link"));
      const altLink = links.find(
        (link) => link.getAttribute("rel") === "alternate"
      );

      const arxivIdMatch = idEl
        ? idEl.textContent.match(/abs\/([^v]+(?:v\d+)?)/)
        : null;

      return {
        title: titleEl
          ? titleEl.textContent.replace(/\s+/g, " ").trim()
          : "Untitled",
        summary: summaryEl
          ? summaryEl.textContent.replace(/\s+/g, " ").trim()
          : "",
        published: publishedEl ? publishedEl.textContent.slice(0, 10) : "",
        url: altLink
          ? altLink.getAttribute("href")
          : idEl
          ? idEl.textContent
          : "#",
        journal: "arXiv q-bio",
        arxivId: arxivIdMatch ? arxivIdMatch[1] : ""
      };
    });
  }

  function renderPapers(papers) {
    if (!paperListEl) return;
    paperListEl.innerHTML = "";

    papers.forEach((paper) => {
      const article = document.createElement("article");
      article.className = "paper-item";

      const title = document.createElement("h3");
      title.className = "paper-title";

      const titleLink = document.createElement("a");
      titleLink.href = paper.url;
      titleLink.target = "_blank";
      titleLink.rel = "noopener noreferrer";
      titleLink.textContent = paper.title;
      title.appendChild(titleLink);

      const meta = document.createElement("p");
      meta.className = "paper-meta";

      const journalSpan = document.createElement("span");
      journalSpan.className = "journal";
      journalSpan.textContent = paper.journal;

      const dateSpan = document.createElement("span");
      dateSpan.textContent = paper.published;

      meta.appendChild(journalSpan);
      meta.appendChild(dateSpan);

      if (paper.arxivId) {
        const idSpan = document.createElement("span");
        idSpan.textContent = `arXiv:${paper.arxivId}`;
        meta.appendChild(idSpan);
      }

      const abstract = document.createElement("p");
      abstract.className = "paper-abstract";
      abstract.textContent = paper.summary || "摘要暂不可用。";

      article.appendChild(title);
      article.appendChild(meta);
      article.appendChild(abstract);

      paperListEl.appendChild(article);
    });

    if (paperCountEl) {
      paperCountEl.textContent = String(papers.length);
    }
  }

  async function fetchWithTimeout(url, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadArxivPapers() {
    if (!paperListEl) return;

    if (papersStatusEl) papersStatusEl.hidden = false;
    if (papersStatusText) papersStatusText.textContent = "正在拉取最新论文…";

    let xmlText = null;
    let lastError = null;

    try {
      xmlText = await fetchWithTimeout(ARXIV_QUERY, 10000);
    } catch (directError) {
      console.warn("直连 arXiv 失败，依次尝试 CORS 代理：", directError);
      lastError = directError;
    }

    if (!xmlText) {
      for (const proxyFn of CORS_PROXIES) {
        const proxiedUrl = proxyFn(ARXIV_QUERY);
        if (papersStatusText) {
          papersStatusText.textContent = "正在切换数据源…";
        }

        try {
          xmlText = await fetchWithTimeout(proxiedUrl, 15000);
          if (xmlText && xmlText.length > 200) {
            console.info("arXiv 数据通过代理加载成功：", proxiedUrl);
            break;
          } else {
            xmlText = null;
          }
        } catch (proxyError) {
          console.warn("代理失败：", proxiedUrl, proxyError);
          lastError = proxyError;
        }
      }
    }

    if (!xmlText) {
      console.error("arXiv 论文加载失败：", lastError);
      hidePapersStatus();
      showPapersMessage(
        `暂时无法获取 arXiv 论文（可能是网络或 CORS 限制）。` +
          `你可以直接访问 <a href="${ARXIV_FALLBACK_URL}" target="_blank" rel="noopener noreferrer">arXiv q-bio 最新论文</a>。`,
        true
      );
      if (paperCountEl) paperCountEl.textContent = "—";
      return;
    }

    try {
      const papers = parseAtomXML(xmlText);
      renderPapers(papers);
      hidePapersStatus();
      if (papersSourceEl) papersSourceEl.hidden = false;
    } catch (parseError) {
      console.error("arXiv 论文解析失败：", parseError);
      hidePapersStatus();
      showPapersMessage(
        `论文数据返回格式异常。请直接访问 <a href="${ARXIV_FALLBACK_URL}" target="_blank" rel="noopener noreferrer">arXiv q-bio 最新论文</a>。`,
        true
      );
      if (paperCountEl) paperCountEl.textContent = "—";
    }
  }

  loadArxivPapers();

  /* ============================================================
     5. Giscus 评论加载
     ------------------------------------------------------------
     对接 HZX-NX/hzx-nx.github.io 仓库。
     使用前必须：
       1) 仓库 Settings → Features 开启 Discussions
       2) 在 Discussions 中新建分类（推荐 Announcements 类型）
       3) 安装 giscus GitHub App 并授权给该仓库
       4) 打开 https://giscus.app/zh-CN，填入仓库、选择分类
       5) 把生成的 data-repo-id 和 data-category-id 填到下面
     ============================================================ */
  const GISCUS_CONFIG = {
    repo: "HZX-NX/hzx-nx.github.io",
    repoId: "YOUR_REPO_ID",         // 替换为 giscus.app 给出的 R_kgDO...
    category: "Announcements",      // 仓库 Discussions 中的分类名
    categoryId: "YOUR_CATEGORY_ID", // 替换为 giscus.app 给出的 DIC_kwDO...
    mapping: "pathname",
    strict: "0",
    reactionsEnabled: "1",
    emitMetadata: "0",
    inputPosition: "bottom",
    theme: "transparent_dark",
    lang: "zh-CN",
    loading: "lazy"
  };

  function loadGiscus() {
    const container = $("#giscus-container");
    const notice = $("#giscus-notice");
    if (!container) return;

    const isConfigured =
      GISCUS_CONFIG.repoId &&
      !GISCUS_CONFIG.repoId.startsWith("YOUR_") &&
      GISCUS_CONFIG.categoryId &&
      !GISCUS_CONFIG.categoryId.startsWith("YOUR_");

    if (!isConfigured) {
      if (notice) notice.hidden = false;
      return;
    }

    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";

    script.setAttribute("data-repo", GISCUS_CONFIG.repo);
    script.setAttribute("data-repo-id", GISCUS_CONFIG.repoId);
    script.setAttribute("data-category", GISCUS_CONFIG.category);
    script.setAttribute("data-category-id", GISCUS_CONFIG.categoryId);
    script.setAttribute("data-mapping", GISCUS_CONFIG.mapping);
    script.setAttribute("data-strict", GISCUS_CONFIG.strict);
    script.setAttribute("data-reactions-enabled", GISCUS_CONFIG.reactionsEnabled);
    script.setAttribute("data-emit-metadata", GISCUS_CONFIG.emitMetadata);
    script.setAttribute("data-input-position", GISCUS_CONFIG.inputPosition);
    script.setAttribute("data-theme", GISCUS_CONFIG.theme);
    script.setAttribute("data-lang", GISCUS_CONFIG.lang);
    script.setAttribute("data-loading", GISCUS_CONFIG.loading);

    container.appendChild(script);
  }

  loadGiscus();

  /* ============================================================
     6. 博客本地点赞（localStorage）
     ------------------------------------------------------------
     说明：GitHub Pages 是纯静态托管，没有后端数据库，
     因此点赞计数保存在用户浏览器的 localStorage 中，仅本机可见。
     如需跨设备、全局共享的真实点赞，请使用 GitHub Discussion 的 reactions。
     ============================================================ */
  const LIKE_STORAGE_KEY = "bioresearch_likes_v1";

  function readLikes() {
    try {
      const raw = window.localStorage.getItem(LIKE_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) {
      console.warn("读取本地点赞数据失败：", err);
      return {};
    }
  }

  function writeLikes(data) {
    try {
      window.localStorage.setItem(LIKE_STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn("保存本地点赞数据失败：", err);
    }
  }

  function updateLikeButton(btn, state) {
    const countEl = btn.querySelector(".like-count");
    if (countEl) {
      countEl.textContent = String(state.count || 0);
    }
    const liked = Boolean(state.liked);
    btn.classList.toggle("liked", liked);
    btn.setAttribute("aria-pressed", String(liked));
  }

  function initBlogLikes() {
    const likeButtons = $$("[data-like-id]");
    if (!likeButtons.length) return;

    const likes = readLikes();

    likeButtons.forEach((btn) => {
      const id = btn.dataset.likeId;
      const state = likes[id] || { count: 0, liked: false };
      updateLikeButton(btn, state);

      btn.addEventListener("click", () => {
        const all = readLikes();
        const current = all[id] || { count: 0, liked: false };

        if (current.liked) {
          current.count = Math.max(0, (current.count || 1) - 1);
          current.liked = false;
        } else {
          current.count = (current.count || 0) + 1;
          current.liked = true;
        }

        all[id] = current;
        writeLikes(all);
        updateLikeButton(btn, current);
      });
    });
  }

  initBlogLikes();

  /* ============================================================
     7. 页脚年份
     ============================================================ */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ============================================================
     8. 博客“阅读全文”占位处理
     ============================================================ */
  $$("[data-blog-link]").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (link.getAttribute("href") === "#blog") {
        e.preventDefault();
        console.info(
          `[BioResearch] 博客文章「${link.dataset.blogLink}」尚未绑定独立页面。` +
            `如需发布新帖，请点击「+ 发布新帖」按钮跳转到 GitHub Discussions。`
        );
      }
    });
  });
})();