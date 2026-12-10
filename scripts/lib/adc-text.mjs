// Reads the positioned text of a Naviair aerodrome chart PDF, in page space (origin top-left, y down):
// the taxiway names printed on the chart and its TAXIWAYS table.
import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

// `cacheFile` keeps the downloaded PDF, so repeated runs do not fetch it again.
export async function readChart(url, cacheFile) {
  let data = cacheFile && await readFile(cacheFile).catch(() => null);
  if (!data) {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Chart download failed: ${url}`);
    data = Buffer.from(await response.arrayBuffer());
    if (cacheFile) await writeFile(cacheFile, data);
  }
  const pdf = await getDocument({ data: new Uint8Array(data), verbosity: 0 }).promise;
  const page = await pdf.getPage(1);
  const [, , width, height] = page.view;
  const text = (await page.getTextContent()).items.filter(item => item.str.trim()).map(item => ({ text: item.str.trim(), width: item.width, x: item.transform[4], y: height - item.transform[5], size: Math.hypot(item.transform[2], item.transform[3]), angle: Math.atan2(item.transform[1], item.transform[0]) }));
  return { width, height, text };
}
