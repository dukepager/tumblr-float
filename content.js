const API_KEY = "fuiKNFp9vQFvjLNvx4sUwti4Yb5yGutBN4Xh10LHpAsdzVe27V";
const BASE    = "https://api.tumblr.com/v2";

let panel, feed, currentTag = "aesthetic", offset = 0, loading = false;

// ── Build panel ───────────────────────────────────────────────────────────────
function buildPanel() {
  if (document.getElementById("tumblr-float")) return;

  panel = document.createElement("div");
  panel.id = "tumblr-float";
  panel.innerHTML = `
    <div id="tumblr-float-bar">
      <div id="tumblr-float-title">
        <span class="dot"></span> Tumblr
      </div>
      <div id="tumblr-float-controls">
        <button class="tf-btn minimize" title="Minimize">—</button>
        <button class="tf-btn close" title="Close">✕</button>
      </div>
    </div>
    <div id="tumblr-float-search">
      <input id="tf-tag-input" type="text" placeholder="Search tag… (e.g. aesthetic, jazz)" value="${currentTag}" />
      <button id="tf-search-btn">Go</button>
    </div>
    <div id="tumblr-float-feed">
      <div class="tf-spinner">Loading…</div>
    </div>
  `;

  document.body.appendChild(panel);
  feed = document.getElementById("tumblr-float-feed");

  // Controls
  panel.querySelector(".minimize").addEventListener("click", () => panel.classList.toggle("minimized"));
  panel.querySelector(".close").addEventListener("click", () => panel.remove());

  // Search
  document.getElementById("tf-search-btn").addEventListener("click", doSearch);
  document.getElementById("tf-tag-input").addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });

  // Drag
  makeDraggable(panel, document.getElementById("tumblr-float-bar"));

  // Infinite scroll
  feed.addEventListener("scroll", () => {
    if (feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 100) loadMore();
  });

  loadPosts(true);
}

function doSearch() {
  currentTag = document.getElementById("tf-tag-input").value.trim() || "aesthetic";
  offset = 0;
  loadPosts(true);
}

// ── Fetch posts ───────────────────────────────────────────────────────────────
async function loadPosts(reset = false) {
  if (loading) return;
  loading = true;

  if (reset) {
    feed.innerHTML = '<div class="tf-spinner">Loading…</div>';
    offset = 0;
  }

  try {
    const url = `${BASE}/tagged?tag=${encodeURIComponent(currentTag)}&limit=10&offset=${offset}&api_key=${API_KEY}`;
    const res  = await fetch(url);
    const data = await res.json();
    const posts = data.response || [];

    if (reset) feed.innerHTML = "";

    posts.forEach(post => {
      const el = renderPost(post);
      if (el) feed.appendChild(el);
    });

    offset += posts.length;

    // Load more button
    const existing = feed.querySelector(".tf-load-more");
    if (existing) existing.remove();
    if (posts.length > 0) {
      const btn = document.createElement("button");
      btn.className = "tf-load-more";
      btn.textContent = "Load more";
      btn.addEventListener("click", loadMore);
      feed.appendChild(btn);
    }
  } catch (e) {
    feed.innerHTML = `<div class="tf-spinner">Error loading posts. Check tag or try again.</div>`;
  }

  loading = false;
}

function loadMore() { loadPosts(false); }

// ── Render post ───────────────────────────────────────────────────────────────
function renderPost(post) {
  const el = document.createElement("div");
  el.className = "tf-post";

  let imgHtml = "";
  let textHtml = "";

  if (post.type === "photo" && post.photos?.length) {
    const photo = post.photos[0];
    const src = photo.alt_sizes?.find(s => s.width <= 400)?.url || photo.original_size?.url;
    if (src) imgHtml = `<img src="${src}" loading="lazy" />`;
    if (post.caption) textHtml = stripHtml(post.caption).slice(0, 120);
  } else if (post.type === "text") {
    textHtml = stripHtml(post.body || post.summary || "").slice(0, 180);
  } else if (post.type === "quote") {
    textHtml = `"${stripHtml(post.text || "").slice(0, 140)}"`;
  } else if (post.type === "video") {
    textHtml = post.summary || post.caption ? stripHtml(post.summary || post.caption).slice(0, 120) : "📹 Video post";
  } else if (post.type === "link") {
    textHtml = post.title || post.url || "";
  } else {
    return null;
  }

  if (!imgHtml && !textHtml) return null;

  const tags = (post.tags || []).slice(0, 5).map(t => `#${t}`).join(" ");
  const blog = post.blog_name || "";

  el.innerHTML = `
    ${imgHtml}
    <div class="tf-post-body">
      <div class="tf-post-blog">${blog}</div>
      ${textHtml ? `<div class="tf-post-text">${textHtml}</div>` : ""}
      ${tags ? `<div class="tf-post-tags">${tags}</div>` : ""}
    </div>
  `;

  el.style.cursor = "pointer";
  el.addEventListener("click", () => window.open(post.post_url, "_blank"));

  return el;
}

function stripHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return tmp.textContent || "";
}

// ── Draggable ─────────────────────────────────────────────────────────────────
function makeDraggable(el, handle) {
  let startX, startY, startL, startT;

  handle.addEventListener("mousedown", e => {
    e.preventDefault();
    const rect = el.getBoundingClientRect();
    startX = e.clientX; startY = e.clientY;
    startL = rect.left; startT = rect.top;
    el.style.right = "auto";
    el.style.bottom = "auto";
    el.style.left = startL + "px";
    el.style.top  = startT + "px";

    function onMove(e) {
      el.style.left = (startL + e.clientX - startX) + "px";
      el.style.top  = (startT + e.clientY - startY) + "px";
    }
    function onUp() {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  });
}

// ── Toggle via extension icon ─────────────────────────────────────────────────
chrome.runtime.onMessage.addListener(msg => {
  if (msg.type === "toggle") {
    const existing = document.getElementById("tumblr-float");
    if (existing) existing.remove();
    else buildPanel();
  }
});
