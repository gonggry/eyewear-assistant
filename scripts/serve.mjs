import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {extname} from 'node:path';
const root = new URL('../', import.meta.url);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.gz':'application/gzip'};
const port = Number(process.env.PORT || 4173);
createServer(async (req,res)=>{
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    const file = path==='/' ? 'index.html' : path.slice(1);
    if(!/^(index\.html|version\.json|(?:js|assets)\/[\w./-]+)$/.test(file) || file.includes('..') || !types[extname(file)]) throw Error();
    const unzip=['js/data/products.json','js/data/kb.json'].includes(file);
    const b = await readFile(new URL(file+(unzip?'.gz':''),root));
    res.writeHead(200,{'Content-Type':types[extname(file)],'X-Content-Type-Options':'nosniff'});
    res.end(unzip?gunzipSync(b):b);
  } catch {res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));

