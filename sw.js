/* ============================================================
   BioResearch — sw.js
   策略：network-first（网络优先），失败才用缓存。
   每次发布新版本时，把 CACHE_VERSION 改成新值即可强制清理旧缓存。
   ============================================================ */

const CACHE_VERSION = "bioresearch-v20270101";
const CACHE_NAME = CACHE_VERSION;

// 安装：立即激活，不等待旧 SW
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

// 激活：删除所有旧版本缓存，接管现有页面
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 请求：网络优先，成功则缓存副本；失败回退缓存
self.addEventListener("fetch", (event) => {
  const request = event.request;

  // 只处理 GET
  if (request.method !== "GET") return;

  // 不拦截跨域第三方请求（arXiv API、Giscus 等）
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        // 只缓存成功响应
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, copy);
          });
        }
        return response;
      })
      .catch(() => {
        // 网络失败时回退缓存
        return caches.match(request).then((cached) => {
          if (cached) return cached;
          // 连缓存都没有，返回一个简单离线提示
          return new Response(
            "<h1>离线状态</h1><p>当前网络不可用，且该资源没有缓存。</p>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" }
            }
          );
        });
      })
  );
});