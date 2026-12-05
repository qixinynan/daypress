const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8'};
const dist=path.resolve(__dirname,'../dist'),port=Number(process.env.PORT||4173);
if(!fs.existsSync(path.join(dist,'index.html')))throw Error('先 npm run build。');
http.createServer((req,res)=>{
 let key;try{key=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 let file=path.resolve(dist,'.'+key);
 if(file!==dist&&!file.startsWith(dist+path.sep)){res.writeHead(404).end();return;}
 if(key.endsWith('/'))file=path.join(file,'index.html');
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end('Not found');return;}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});fs.createReadStream(file).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
