import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fetch as data } from './api/data.js';
import { fetch as image } from './api/image.js';
import { fetch as auth } from './api/auth.js';
import { fetch as consult } from './api/consult.js';
const app=express();
app.use('/api',express.raw({type:()=>true,limit:'900kb'}));
function bridge(handler:(request:Request)=>Promise<Response>) {
  return async (req:express.Request,res:express.Response)=>{
    try {
      const headers=new Headers();
      for(const [key,value] of Object.entries(req.headers))if(value)headers.set(key,Array.isArray(value)?value.join(','):value);
      const scheme=process.env.RENDER ? 'https' : 'http';
      const request=new Request(`${scheme}://${req.headers.host}${req.originalUrl}`,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body:req.body})});
      const result=await handler(request);
      res.status(result.status);
      result.headers.forEach((v,k)=>{if(k!=='set-cookie')res.setHeader(k,v);});
      if(result.headers.getSetCookie().length)res.setHeader('Set-Cookie',result.headers.getSetCookie());
      res.send(Buffer.from(await result.arrayBuffer()));
    }catch{res.status(500).json({error:'Erro no servidor.'});}
  };
}
app.all('/api/data',bridge(data));
app.all('/api/image',bridge(image));
app.all('/api/auth/*',bridge(auth));
app.all('/api/consult',bridge(consult));
async function start() {
if(process.env.NODE_ENV!=='production') {
  const { createServer: createViteServer } = await import('vite');
  const vite=await createViteServer({server:{middlewareMode:true},appType:'spa'});
  app.use(vite.middlewares);
}else{
  app.use('/assets',express.static(path.join(process.cwd(),'dist/assets'),{maxAge:'1y',immutable:true}));
  app.use(express.static(path.join(process.cwd(),'dist'),{maxAge:'1d'}));
  app.get('*',(_req,res)=>res.sendFile(path.join(process.cwd(),'dist/index.html')));
}
app.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Nails server ready'));

}
void start();
