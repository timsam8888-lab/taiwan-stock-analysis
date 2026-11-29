import {readFile,writeFile} from 'node:fs/promises';
const read=p=>readFile(p,'utf8');
const backup=JSON.parse(await read('otc-roster.json'));
const chartScript=await read('chart.js');
const page=(await read('page.html')).replace('OTC_ROSTER_BACKUP',()=>JSON.stringify(backup)).replace('STOCK_CHART_SCRIPT',()=>chartScript);
const otcNames=await read('otc-names.json');
const historyPage=(await read('history.html')).replace('HISTORY_OTC_NAMES',()=>otcNames).replace('BASE_CSS',()=>page.match(/<style>([\s\S]+?)<\/style>/)[1]);
const worker=['const OTC_NAMES='+otcNames+';','const PAGE='+JSON.stringify(page)+';','const HISTORY_PAGE='+JSON.stringify(historyPage)+';',(await read('rules.mjs')).replace('export function','function'),await read('historical.mjs'),await read('backend.mjs')];
await writeFile('dist/server/index.js',worker.join('\n'));
