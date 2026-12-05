import * as cheerio from 'cheerio';

class BaseScraper {
  constructor(baseURL, options = {}) {
    this.baseURL = baseURL;
    this.options = {
      timeout: options.timeout || 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
        ...options.headers
      }
    };
  }

  async _request(url, config = {}) {
    const fullUrl = url.startsWith('http') ? url : `${this.baseURL}${url}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeout || this.options.timeout);

    try {
      const response = await fetch(fullUrl, {
        method: config.method || 'GET',
        headers: { ...this.options.headers, ...config.headers },
        signal: controller.signal,
        redirect: 'follow'
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} saat membuka ${fullUrl}`);
      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  async getText(url, config = {}) {
    const response = await this._request(url, config);
    return response.text();
  }

  async getHTML(url, config = {}) {
    return cheerio.load(await this.getText(url, config));
  }
}

export class MyAnimeList extends BaseScraper {
  constructor(options = {}) {
    super('https://myanimelist.net', options);
  }

  _formatImage(url) {
    if (!url) return '';
    return url.split('/r/')[0].split('?')[0];
  }

  async search(query) {
    if (!query) throw new Error('Query is required');
    const $ = await this.getHTML(`/anime.php?q=${encodeURIComponent(query)}`);
    const results = [];
    const rows = $('.js-categories-seasonal table tr').length
      ? $('.js-categories-seasonal table tr').slice(1)
      : $('.list table tr').slice(1);

    rows.each((_, el) => {
      const row = $(el);
      const anchor = row.find('a.hoverinfo_trigger').first();
      const title = anchor.find('strong').text().trim() || row.find('.title strong').text().trim();
      const link = anchor.attr('href') || row.find('.title a').attr('href');
      if (!title || !link) return;

      const image = row.find('.picSurround img').first();
      const img = image.attr('data-src') || image.attr('src') || row.find('img').first().attr('data-src') || row.find('img').first().attr('src');
      const desc = row.find('.pt4').text().replace('read more.', '').trim();

      results.push({
        title,
        url: link.startsWith('http') ? link : new URL(link, this.baseURL).href,
        thumbnail: this._formatImage(img),
        description: desc,
        type: row.find('td').eq(2).text().trim(),
        episodes: row.find('td').eq(3).text().trim(),
        score: (row.find('td').eq(4).text().trim() || '0.00').replace('N/A', '0.00')
      });
    });
    return results;
  }

  async getTop(type = 'all') {
    const validTypes = ['all', 'airing', 'upcoming', 'tv', 'movie', 'ova', 'ona', 'special', 'bypopularity', 'favorite'];
    const malType = validTypes.includes(type) && type !== 'all' ? type : '';
    const $ = await this.getHTML(`/topanime.php?type=${encodeURIComponent(malType)}`);
    const results = [];

    $('.ranking-list').each((_, el) => {
      const row = $(el);
      const anchor = row.find('.title h3 a').first();
      const title = anchor.text().trim();
      const link = anchor.attr('href');
      if (!title || !link) return;

      const img = row.find('img').first().attr('data-src') || row.find('img').first().attr('src');
      const info = row.find('.information').text().trim().split('\n').map(x => x.trim()).filter(Boolean);
      results.push({
        rank: Number.parseInt(row.find('.rank span').text().trim(), 10) || results.length + 1,
        title,
        url: link.startsWith('http') ? link : new URL(link, this.baseURL).href,
        score: (row.find('.score span').text().trim() || '0.00').replace('N/A', '0.00'),
        thumbnail: this._formatImage(img),
        info: info[0] || ''
      });
    });
    return results;
  }

  async getDetail(url) {
    const parsed = new URL(url);
    if (parsed.hostname !== 'myanimelist.net' || !parsed.pathname.startsWith('/anime/')) {
      throw new Error('URL anime MyAnimeList tidak valid.');
    }
    const $ = await this.getHTML(url);
    const title = $('h1.title-name').text().trim();
    const image = $("img[itemprop='image']").first();
    const thumbnail = this._formatImage(image.attr('data-src') || image.attr('src'));
    const score = $('.score-label').first().text().trim();
    const info = {};

    $('.spaceit_pad').each((_, el) => {
      const text = $(el).text().trim();
      if (!text.includes(':')) return;
      const parts = text.split(':');
      const key = parts.shift().trim().toLowerCase().replace(/\s+/g, '_');
      const value = parts.join(':').trim().replace(/\s+/g, ' ');
      if (key && value && value !== 'Unknown' && !key.includes('score')) info[key] = value;
    });

    return {
      title,
      alternate_title: $('.title-english').text().trim(),
      thumbnail,
      score: (score || '0.00').replace('N/A', '0.00'),
      rank: $('.ranked strong').text().trim().replace('#', ''),
      popularity: $('.popularity strong').text().trim().replace('#', ''),
      members: $('.members strong').text().trim(),
      synopsis: $("p[itemprop='description']").text().trim(),
      details: info
    };
  }
}

export default MyAnimeList;
