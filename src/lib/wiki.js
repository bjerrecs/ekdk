/** The VATSIM Scandinavia wiki book that holds the Danish airport briefings and charts. */
export const briefingBook = 'danish-airports-charts';

/** Only links on the configured wiki origin are ever handed to the browser. */
export function isWikiUrl(value, base) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === new URL(base).origin && !url.username && !url.password;
  } catch {
    return false;
  }
}

/**
 * Reduces a BookStack book (as returned by GET /api/books/{id}) to the links the workspace shows:
 * one briefing per supported airport, matched on the ICAO code that starts the page name, plus the
 * book's general pages. Drafts and templates are left out.
 * @param {{ name: string, slug: string, contents?: any[] }} book
 * @param {string[]} airportIds
 * @param {string} base wiki origin, e.g. https://wiki.vatsim-scandinavia.org
 */
export function summarizeBriefings(book, airportIds, base) {
  const origin = base.replace(/\/+$/, '');
  const link = page => ({
    title: String(page.name),
    url: isWikiUrl(page.url, origin) ? page.url : `${origin}/books/${encodeURIComponent(book.slug)}/page/${encodeURIComponent(page.slug)}`,
    updatedAt: typeof page.updated_at === 'string' ? page.updated_at : null,
  });
  const published = page => page && typeof page.name === 'string' && typeof page.slug === 'string' && !page.draft && !page.template;
  /** @type {Record<string, { title: string, url: string, updatedAt: string | null }>} */
  const briefings = {};
  const general = [];
  for (const item of Array.isArray(book.contents) ? book.contents : []) {
    const pages = item.type === 'chapter' ? item.pages || [] : [item];
    for (const page of pages.filter(published)) {
      const icao = /^([A-Z]{4})\b/.exec(page.name.trim())?.[1];
      if (icao && airportIds.includes(icao)) briefings[icao] ??= link(page);
      else if (!icao && item.type !== 'chapter') general.push(link(page));
    }
  }
  return { book: { title: String(book.name), url: `${origin}/books/${encodeURIComponent(book.slug)}` }, briefings, general };
}
