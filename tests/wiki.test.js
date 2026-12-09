import test from 'node:test';
import assert from 'node:assert/strict';
import { isWikiUrl, summarizeBriefings } from '../src/lib/wiki.js';

const base = 'https://wiki.vatsim-scandinavia.org';
const book = {
  name: 'Danish Airports & Charts', slug: 'danish-airports-charts',
  contents: [
    { type: 'chapter', name: 'EKDK Airport Briefings & Charts', slug: 'ekdk-airport-briefings-charts', pages: [
      { name: 'EKCH - Copenhagen/Kastrup', slug: 'ekch-copenhagenkastrup', updated_at: '2026-11-26T08:55:42.000000Z', url: `${base}/books/danish-airports-charts/page/ekch-copenhagenkastrup` },
      { name: 'EKBI - Billund Airport', slug: 'ekbi-billund-airport', url: 'https://evil.example/books/x/page/y' },
      { name: 'EKKA - Karup', slug: 'ekka-karup' },
      { name: 'EKYT - Aalborg', slug: 'ekyt-aalborg', draft: true },
      { name: 'EKCH - Old briefing', slug: 'ekch-old' },
    ] },
    { type: 'page', name: 'Copenhagen ACC Sectors', slug: 'copenhagen-acc-sectors', updated_at: '2026-01-02T00:00:00.000000Z' },
    { type: 'page', name: 'Template', slug: 'template', template: true },
  ],
};

test('wiki briefings match supported airports by the ICAO code in the page name', () => {
  const result = summarizeBriefings(book, ['EKCH', 'EKBI', 'EKYT', 'EKSP'], `${base}/`);
  assert.deepEqual(result.book, { title: 'Danish Airports & Charts', url: `${base}/books/danish-airports-charts` });
  assert.deepEqual(Object.keys(result.briefings), ['EKCH', 'EKBI']);
  assert.deepEqual(result.briefings.EKCH, { title: 'EKCH - Copenhagen/Kastrup', url: `${base}/books/danish-airports-charts/page/ekch-copenhagenkastrup`, updatedAt: '2026-11-26T08:55:42.000000Z' });
  assert.deepEqual(result.general.map(page => page.title), ['Copenhagen ACC Sectors']);
});
test('wiki links never leave the configured wiki origin', () => {
  const result = summarizeBriefings(book, ['EKBI'], base);
  assert.equal(result.briefings.EKBI.url, `${base}/books/danish-airports-charts/page/ekbi-billund-airport`);
  assert.equal(isWikiUrl(`${base}/books/a/page/b`, base), true);
  for (const url of ['http://wiki.vatsim-scandinavia.org/books/a', 'https://wiki.vatsim-scandinavia.org.evil.example/books/a', 'https://user:pass@wiki.vatsim-scandinavia.org/books/a', 'javascript:alert(1)', undefined]) assert.equal(isWikiUrl(url, base), false);
});
test('a book without contents yields no links', () => {
  assert.deepEqual(summarizeBriefings({ name: 'Empty', slug: 'empty' }, ['EKCH'], base), { book: { title: 'Empty', url: `${base}/books/empty` }, briefings: {}, general: [] });
});
