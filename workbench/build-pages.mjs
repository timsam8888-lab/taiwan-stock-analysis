import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = p => readFile(p, 'utf8');

const backup = JSON.parse(await read('otc-roster.json'));
const chartScript = await read('chart.js');
const otcNames = await read('otc-names.json');
const rules = (await read('rules.mjs')).replace('export function', 'function');
const historical = await read('historical.mjs');
const backend = (await read('backend.mjs')).replace(
  'export default {',
  'globalThis.__WORKBENCH_WORKER__ = {'
);

const rawPage = (await read('page.html'))
  .replace('OTC_ROSTER_BACKUP', () => JSON.stringify(backup))
  .replace('STOCK_CHART_SCRIPT', () => chartScript);

const baseCss = rawPage.match(/<style>([\s\S]+?)<\/style>/)[1];

const indexHtml = rawPage
  .replace('href="/history"', 'href="./history.html"')
  .replace(
    '<script>',
    '<script src="./worker-bridge.js"></script><script>'
  )
  .replace(
    "async function api(path,options){const r=await fetch(path,options);if(!r.ok)throw Error('行情讀取失敗');return r.json()}",
    'async function api(path,options){return window.__WORKBENCH_API__(path,options)}'
  );

const historyHtml = (await read('history.html'))
  .replace('HISTORY_OTC_NAMES', () => otcNames)
  .replace('BASE_CSS', () => baseCss)
  .replace('href="/"', 'href="./"')
  .replace(
    '<script>',
    '<script src="./worker-bridge.js"></script><script>'
  )
  .replace(
    'async function api(path){const r=await fetch(path);if(!r.ok)throw Error();return r.json()}',
    'async function api(path,options){return window.__WORKBENCH_API__(path,options)}'
  );

const workerBridge = `(() => {
  const nativeFetch = globalThis.fetch.bind(globalThis);
  const PROXIES = [
    u => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
    u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u),
  ];

  async function fetch(url, opts = {}) {
    const target = typeof url === 'string' ? url : url.url;
    const cleanOpts = opts && opts.signal ? { signal: opts.signal } : {};
    if (target.startsWith('https://openapi.twse.com.tw/')) {
      try {
        const direct = await nativeFetch(target, cleanOpts);
        if (direct.ok) return direct;
      } catch {}
    }
    let lastErr;
    for (const make of PROXIES) {
      try {
        const res = await nativeFetch(make(target), cleanOpts);
        if (res.ok) return res;
        lastErr = new Error('HTTP ' + res.status);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('無法連線行情來源');
  }

  const OTC_NAMES = ${otcNames};
  const PAGE = '';
  const HISTORY_PAGE = '';
  ${rules}
  ${historical}
  ${backend}

  globalThis.__WORKBENCH_API__ = async function (path, options) {
    const customApi = new URLSearchParams(location.search).get('api');
    if (customApi) {
      const r = await nativeFetch(customApi.replace(/\\/$/, '') + path, options);
      if (!r.ok) throw Error('行情讀取失敗');
      return r.json();
    }
    if (options?.signal?.aborted) {
      throw options.signal.reason || new DOMException('Aborted', 'AbortError');
    }
    const req = new Request(new URL(path, 'https://workbench.local'));
    const run = globalThis.__WORKBENCH_WORKER__.fetch(req);
    const r = options?.signal
      ? await Promise.race([
          run,
          new Promise((_, reject) =>
            options.signal.addEventListener(
              'abort',
              () => reject(options.signal.reason || new DOMException('Aborted', 'AbortError')),
              { once: true }
            )
          ),
        ])
      : await run;
    if (!r.ok) throw Error('行情讀取失敗');
    return r.json();
  };
})();
`;

await mkdir('dist/pages', { recursive: true });
await Promise.all([
  writeFile('dist/pages/index.html', indexHtml),
  writeFile('dist/pages/history.html', historyHtml),
  writeFile('dist/pages/worker-bridge.js', workerBridge),
  writeFile('dist/pages/.nojekyll', ''),
]);
