const grid = document.getElementById('animeGrid');
const statusEl = document.getElementById('status');
const titleEl = document.getElementById('sectionTitle');
const modal = document.getElementById('detailModal');
const detailContent = document.getElementById('detailContent');

const FALLBACK_IMAGE = 'https://placehold.co/420x560/171a22/9295a0?text=No+Cover';

let currentRequest = 0;

function escapeHTML(value = '') {
return String(value).replace(/[&<>"']/g, char => ({
'&': '&',
'<': '<',
'>': '>',
'"': '"',
"'": '''
})[char]);
}

// Mengambil URL cover dari berbagai format scraper
function getCover(item = {}) {
const candidates = [
item.thumbnail,
item.image,
item.image_url,
item.poster,
item.cover,
item.picture,
item.img,
item.images?.webp?.image_url,
item.images?.jpg?.image_url,
item.images?.jpg?.large_image_url,
item.images?.webp?.large_image_url
];

const image = candidates.find(value =>
typeof value === 'string' &&
value.trim() &&
!value.includes('data:image')
);

if (!image) return FALLBACK_IMAGE;

if (image.startsWith('//')) {
return 'https:' + image;
}

return image;
}

function setImageFallback(img) {
img.onerror = () => {
img.onerror = null;
img.src = FALLBACK_IMAGE;
};
}

// Skeleton loading
function showSkeleton(count = 10) {
statusEl.textContent = 'DISCOVERING ANIME...';

grid.innerHTML = Array.from({ length: count }, () => "<div class="anime-card skeleton-card"> <div class="poster-wrap skeleton"></div> <div class="skeleton-line"></div> <div class="skeleton-line short"></div> </div>").join('');
}

// Render anime cards
function renderCards(items, mode = 'top') {
grid.innerHTML = '';

if (!Array.isArray(items) || items.length === 0) {
statusEl.textContent = 'Tidak ada anime ditemukan.';
grid.innerHTML = "<div style="grid-column:1/-1;text-align:center;padding:55px 15px;color:#9295a0"> <div style="font-size:35px;margin-bottom:12px">✦</div> <h3 style="color:#fff">No anime found</h3> <p style="font-size:12px">Coba gunakan kata kunci lainnya.</p> </div>";
return;
}

statusEl.textContent = "${items.length} TITLES FOUND";

grid.innerHTML = items.map((item, index) => {
const cover = getCover(item);

const title = item.title || item.name || 'Unknown Anime';

const rank = item.rank
  ? `#${item.rank}`
  : '';

const score = item.score || item.rating || '—';

const meta = mode === 'search'
  ? [
      item.type,
      item.episodes ? `${item.episodes} eps` : ''
    ].filter(Boolean).join(' · ')
  : item.info || item.type || 'MyAnimeList';

return `
  <article
    class="anime-card"
    data-index="${index}"
    style="animation-delay:${Math.min(index * 45, 450)}ms"
  >
    <div class="poster-wrap">
      <img
        src="${escapeHTML(cover)}"
        alt="${escapeHTML(title)}"
        loading="${index < 5 ? 'eager' : 'lazy'}"
        referrerpolicy="no-referrer"
      >

      ${rank ? `<span class="rank">${escapeHTML(rank)}</span>` : ''}

      <span class="score">
        ★ ${escapeHTML(score)}
      </span>
    </div>

    <div class="card-title">
      ${escapeHTML(title)}
    </div>

    <div class="card-meta">
      ${escapeHTML(meta)}
    </div>
  </article>
`;

}).join('');

// Image fallback
grid.querySelectorAll('.poster-wrap img').forEach(setImageFallback);

// Click detail
grid.querySelectorAll('.anime-card').forEach((card, index) => {
card.addEventListener('click', () => {
const item = items[index];

  if (item.url) {
    openDetail(item.url);
  }
});

});
}

// API request
async function requestJSON(url) {
const response = await fetch(url, {
headers: {
Accept: 'application/json'
}
});

if (!response.ok) {
throw new Error("Server error: ${response.status}");
}

const data = await response.json();

if (data.success === false || data.status === false) {
throw new Error(data.message || 'Permintaan API gagal.');
}

return data;
}

// Load top anime
async function loadTop(type = 'all') {
const requestId = ++currentRequest;

titleEl.innerHTML = type === 'all'
? 'The top collection<span>.</span>'
: "Top ${escapeHTML(type[0].toUpperCase() + type.slice(1))}<span>.</span>";

showSkeleton();

try {
const data = await requestJSON(
"/api/top?type=${encodeURIComponent(type)}"
);

if (requestId !== currentRequest) return;

renderCards(data.results || data.result || []);

} catch (error) {
if (requestId !== currentRequest) return;

grid.innerHTML = '';
statusEl.textContent = error.message;

}
}

// Search anime
async function searchAnime(query) {
query = query.trim();

if (!query) return;

const requestId = ++currentRequest;

titleEl.textContent = "Search results: ${query}";

showSkeleton(8);

try {
const data = await requestJSON(
"/api/search?q=${encodeURIComponent(query)}"
);

if (requestId !== currentRequest) return;

renderCards(data.results || data.result || [], 'search');

} catch (error) {
if (requestId !== currentRequest) return;

grid.innerHTML = '';
statusEl.textContent = error.message;

}
}

// Detail anime
async function openDetail(url) {
modal.classList.add('open');
modal.setAttribute('aria-hidden', 'false');

document.body.style.overflow = 'hidden';

detailContent.innerHTML = "<div class="status"> Loading anime details... </div>";

try {
const data = await requestJSON(
"/api/detail?url=${encodeURIComponent(url)}"
);

const anime = data.result || data.results || {};

const cover = getCover(anime);

const details = anime.details || {};

const detailEntries = Object.entries(details).slice(0, 24);

detailContent.innerHTML = `
  <div class="detail-head">

    <img
      src="${escapeHTML(cover)}"
      alt="${escapeHTML(anime.title || 'Anime cover')}"
      referrerpolicy="no-referrer"
      class="detail-cover"
    >

    <div class="detail-main">

      <div class="eyebrow small">
        ANIME DETAILS
      </div>

      <h2>${escapeHTML(anime.title || 'Untitled')}</h2>

      <div class="alt-title">
        ${escapeHTML(anime.alternate_title || '')}
      </div>

      <div class="detail-stats">
        <span class="stat">
          ★ Score <b>${escapeHTML(anime.score || '—')}</b>
        </span>

        <span class="stat">
          Rank <b>${escapeHTML(anime.rank || '—')}</b>
        </span>

        <span class="stat">
          Popularity <b>${escapeHTML(anime.popularity || '—')}</b>
        </span>

        <span class="stat">
          Members <b>${escapeHTML(anime.members || '—')}</b>
        </span>
      </div>

    </div>
  </div>

  <h3 class="synopsis-title">
    Synopsis
  </h3>

  <p class="synopsis">
    ${escapeHTML(anime.synopsis || 'Sinopsis tidak tersedia.')}
  </p>

  ${
    detailEntries.length
      ? `
        <div class="detail-info">
          ${detailEntries.map(([key, value]) => `
            <div class="info-item">
              <b>${escapeHTML(key.replaceAll('_', ' '))}</b>
              ${escapeHTML(
                Array.isArray(value)
                  ? value.join(', ')
                  : typeof value === 'object' && value !== null
                    ? JSON.stringify(value)
                    : value ?? '—'
              )}
            </div>
          `).join('')}
        </div>
      `
      : ''
  }
`;

const detailImage = detailContent.querySelector('.detail-cover');

if (detailImage) {
  setImageFallback(detailImage);
}

} catch (error) {
detailContent.innerHTML = "<div class="status"> ${escapeHTML(error.message)} </div>";
}
}

// Search form
document.getElementById('searchForm').addEventListener('submit', event => {
event.preventDefault();

searchAnime(
document.getElementById('searchInput').value
);
});

// Filter
document.getElementById('topType').addEventListener('change', event => {
loadTop(event.target.value);
});

// Quick search
document.querySelectorAll('[data-query]').forEach(button => {
button.addEventListener('click', () => {
const query = button.dataset.query;

document.getElementById('searchInput').value = query;

searchAnime(query);

document.getElementById('catalog').scrollIntoView({
  behavior: 'smooth'
});

});
});

// Close modal
function closeModal() {
modal.classList.remove('open');

modal.setAttribute('aria-hidden', 'true');

document.body.style.overflow = '';
}

document.querySelectorAll('[data-close]').forEach(element => {
element.addEventListener('click', closeModal);
});

document.addEventListener('keydown', event => {
if (event.key === 'Escape') {
closeModal();
}
});

// Start
loadTop();