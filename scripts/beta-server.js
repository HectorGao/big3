// No account API or database. Only files listed by the static build are reachable.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist'),manifest=require('../dist/release.json');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{
 let url;
 try{url=new URL(req.url,'http://127.0.0.1');}catch{res.writeHead(400);res.end();return;}
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 if(url.pathname==='/api/health'){
  res.writeHead(200,{'Content-Type':mime['.json']});res.end(JSON.stringify({...manifest.app,instance:process.env.BIG3_INSTANCE}));return;
 }
 if(['/','/index.html','/preview/index.html'].includes(url.pathname)&&url.searchParams.get('beta')!=='1'&&url.searchParams.get('demo')!=='1'){
  res.writeHead(302,{Location:'/preview/index.html?beta=1'});res.end();return;
 }
 const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
 if(!Object.hasOwn(manifest.files,file)||file==='_headers'){res.writeHead(404);res.end();return;}
 const target=path.resolve(root,file);
 if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||fs.realpathSync(target)!==target){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});
 fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
});
server.listen(Number(process.env.PORT||4196),'127.0.0.1');
