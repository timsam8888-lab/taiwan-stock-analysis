import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = path => readFile(path, 'utf8');
const output = 'dist/pages';
const { apiOrigin } = JSON.parse(await read('pages.config.json'));
const apiUrl = new URL(apiOrigin);
if (apiUrl.protocol !== 'https:' || apiOrigin !== apiUrl.origin) {
  throw new Error('pages.config.json must specify an HTTPS API origin without a path.');
}

function connectMarketApi(html) {
  const fetchCall = 'await fetch(path';
  if (html.split(fetchCall).length !== 2) {
    throw new Error('Expected exactly one market API fetch call in the page.');
  }
  return html.replace(fetchCall, `await fetch(new URL(path, ${JSON.stringify(apiUrl.origin)})`);
}

const [page, history, backup, otcNames, chart] = await Promise.all(
  ['page.html', 'history.html', 'otc-roster.json', 'otc-names.json', 'chart.js'].map(read)
);
const mainPage = page
  .replace('OTC_ROSTER_BACKUP', () => JSON.stringify(JSON.parse(backup)))
  .replace('STOCK_CHART_SCRIPT', () => chart)
  .replace('href="/history"', 'href="./history.html"');
const baseCss = mainPage.match(/<style>([\s\S]+?)<\/style>/)[1];
const historyPage = history
  .replace('HISTORY_OTC_NAMES', () => otcNames)
  .replace('BASE_CSS', () => baseCss)
  .replace('href="/"', 'href="./"');

await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(output + '/index.html', connectMarketApi(mainPage)),
  writeFile(output + '/history.html', connectMarketApi(historyPage)),
  writeFile(output + '/.nojekyll', ''),
]);
