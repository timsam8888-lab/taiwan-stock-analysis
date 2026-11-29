import http from 'node:http';
import worker from './dist/server/index.js';
const port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||5173;
http.createServer(async(req,res)=>{const out=await worker.fetch(new Request(new URL(req.url,'http://localhost')));res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text())}).listen(port,'0.0.0.0');
