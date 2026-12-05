const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../next-web/out'),dist=path.resolve(__dirname,'../dist');
if(!fs.existsSync(path.join(out,'index.html'))||!fs.existsSync(path.join(out,'_next')))throw Error('先运行 Next.js 构建。');
fs.rmSync(dist,{recursive:true,force:true});fs.cpSync(out,dist,{recursive:true});
