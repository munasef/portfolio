if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function init() {
  // Initialize common elements like Navigation
  initNav();

  // Load appropriate content based on the page elements
  if (document.getElementById('blogList')) {
    loadBlogList();
  } else if (document.getElementById('postContainer')) {
    loadBlogPost();
  }
}

/* ═══════════════════════════════════════
   NAVIGATION
   ═══════════════════════════════════════ */
function initNav() {
  const toggle = document.getElementById('navToggle');
  const menu   = document.getElementById('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', () => menu.classList.toggle('open'));
    menu.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => menu.classList.remove('open'));
    });
  }
}

/* ═══════════════════════════════════════
   BLOG LIST PAGE (index.html)
   ═══════════════════════════════════════ */
async function loadBlogList() {
  const listEl = document.getElementById('blogList');
  if (!listEl) return;
  
  try {
    const res = await fetch('posts.json?t=' + Date.now());
    if (!res.ok) throw new Error('Failed to fetch posts.json');
    const posts = await res.json();
    
    if (!posts || posts.length === 0) {
      listEl.innerHTML = '<p class="blog-note">No posts yet.</p>';
      return;
    }
    
    document.getElementById('postCount').textContent = `${posts.length} posts`;
    listEl.innerHTML = posts.map(post => `
      <a class="post-row" href="post.html?post=${post.slug}">
        <time>${post.date}</time>
        <div>
          <h2>${post.title}</h2>
          <p>${post.summary}</p>
        </div>
      </a>
    `).join('');
  } catch (err) {
    console.error(err);
    listEl.innerHTML = '<p class="blog-note">The posts could not be loaded. Reload the page to try again.</p>';
  }
}

/* ═══════════════════════════════════════
   BLOG POST PAGE (post.html)
   ═══════════════════════════════════════ */
async function loadBlogPost() {
  const postContainer = document.getElementById('postContainer');
  if (!postContainer) return;
  
  const params = new URLSearchParams(window.location.search);
  const postSlug = params.get('post');
  
  if (!postSlug) {
    window.location.href = 'index.html';
    return;
  }
  
  try {
    // Fetch posts metadata
    const registryRes = await fetch('posts.json?t=' + Date.now());
    if (!registryRes.ok) throw new Error('Failed to load posts registry');
    const posts = await registryRes.json();
    // Only slugs listed in posts.json: the URL value must never reach fetch or innerHTML
    const postMeta = posts.find(p => p.slug === postSlug);
    if (!postMeta) throw new Error('Unknown post');
    
    // Fetch the markdown content
    const mdRes = await fetch(`posts/${postMeta.slug}.md?t=` + Date.now());
    if (!mdRes.ok) {
      throw new Error('Post markdown file not found');
    }
    let mdText = await mdRes.text();
    
    // Clean frontmatter if present in markdown
    if (mdText.startsWith('---')) {
      const parts = mdText.split('---');
      if (parts.length >= 3) {
        mdText = parts.slice(2).join('---').trim();
      }
    } else {
      // If no frontmatter block but has a starting # title, we can strip it since we render it in the header
      mdText = mdText.replace(/^#\s+.+$/m, '').trim();
    }
    
    const { title, date, readTime } = postMeta;
    
    document.title = `${title} — Alexander Jarosch`;
    
    // Build page content
    postContainer.innerHTML = `
      <h1 class="post-title">${title}</h1>
      <p class="post-meta">${date}, ${readTime}</p>
      <div class="post-body">
        ${marked.parse(mdText)}
      </div>
    `;
    
    // Highlight code blocks
    if (typeof Prism !== 'undefined') {
      Prism.highlightAll();
    }
  } catch (err) {
    console.error(err);
    postContainer.innerHTML = `
      <h1 class="post-title">Post not found</h1>
      <p class="post-meta">It may have been moved or removed.</p>
    `;
  }
}
