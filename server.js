import express from 'express';
import { MyAnimeList } from './myanimelist.js';

const app = express();
const port = process.env.PORT || 3000;
const mal = new MyAnimeList({ timeout: 25000 });

app.disable('x-powered-by');
app.use(express.static('public'));
app.use(express.json());

const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < CACHE_TTL) return hit.data;
  const data = await fn();
  cache.set(key, { data, time: Date.now() });
  return data;
}

function asyncRoute(fn) {
  return (req, res) => Promise.resolve(fn(req, res)).catch(error => {
    console.error(error);
    res.status(502).json({
      success: false,
      message: error.message || 'Gagal mengambil data dari MyAnimeList.'
    });
  });
}

app.get('/api/search', asyncRoute(async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (!query) return res.status(400).json({ success: false, message: 'Parameter q wajib diisi.' });
  if (query.length > 100) return res.status(400).json({ success: false, message: 'Kata pencarian terlalu panjang.' });
  const data = await cached(`search:${query.toLowerCase()}`, () => mal.search(query));
  res.json({ success: true, results: data });
}));

app.get('/api/top', asyncRoute(async (req, res) => {
  const allowed = ['all', 'airing', 'upcoming', 'tv', 'movie', 'ova', 'ona', 'special', 'bypopularity', 'favorite'];
  const type = allowed.includes(String(req.query.type || 'all')) ? String(req.query.type || 'all') : 'all';
  const data = await cached(`top:${type}`, () => mal.getTop(type));
  res.json({ success: true, results: data });
}));

app.get('/api/detail', asyncRoute(async (req, res) => {
  const url = String(req.query.url || '');
  let parsed;
  try { parsed = new URL(url); } catch { return res.status(400).json({ success: false, message: 'URL anime tidak valid.' }); }
  if (parsed.hostname !== 'myanimelist.net' || !parsed.pathname.startsWith('/anime/')) {
    return res.status(400).json({ success: false, message: 'Hanya URL anime MyAnimeList yang diperbolehkan.' });
  }
  const data = await cached(`detail:${url}`, () => mal.getDetail(url));
  res.json({ success: true, result: data });
}));

app.get('/api/health', (_req, res) => res.json({ success: true, status: 'ok' }));

app.listen(port, () => console.log(`MAL Anime Explorer berjalan di http://localhost:${port}`));
