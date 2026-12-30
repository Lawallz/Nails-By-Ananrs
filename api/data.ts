import { readJson } from '../backend/http.js';
import { catalogKey, cachedCatalog, storeCatalog, clearCatalog } from '../backend/catalogCache.js';
import { clientIp } from '../backend/ip.js';
import { pool } from '../backend/database.js';
import { identity } from '../backend/identity.js';
import { executeQuery } from '../backend/query.js';
import { listCustomers } from '../backend/customers.js';
export async function fetch(req: Request) {
  const headers={'Cache-Control':'private, no-store'};
  if(req.method!=='POST')return Response.json({error:{message:'Método inválido.'}},{status:405,headers});
  let db;
  try {
    const input=await readJson(req);
    const user=await identity(req);
    if(input.action==='session')return Response.json({data:{admin:!!user?.admin},error:null},{headers});
    if(input.action==='my_bookings'){
      // Fixed query scoped to the verified session: no client-supplied filters, no notes or payments.
      if(!user)throw Object.assign(new Error('Entre na sua conta para ver seus agendamentos.'),{status:401});
      const {rows}=await pool.query('SELECT id,service_name,price,date,time,status,client_phone FROM public.bookings WHERE user_id=$1 ORDER BY date DESC,time DESC LIMIT 100',[user.id]);
      return Response.json({data:rows,error:null},{headers});
    }
    if(input.action==='customers'){
      if(!user?.admin)throw Object.assign(new Error('Acesso restrito à administradora.'),{status:403});
      return Response.json({data:await listCustomers(),error:null},{headers});
    }
    // Every booking made on the site belongs to a verified account.
    if(input.table==='bookings'&&input.action==='insert'&&!user)throw Object.assign(new Error('Entre na sua conta para agendar.'),{status:401});
    const ip=clientIp(req);
    if(input.table==='bookings'&&input.action==='insert'&&!user?.admin&&!ip)throw Object.assign(new Error('Não foi possível validar a origem.'),{status:400});
    const key=catalogKey(input,!!user);
    const cached=cachedCatalog(key);
    if(cached!==undefined)return Response.json({data:cached,error:null},{headers});
    db=await pool.connect();
    await db.query('BEGIN');
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true), set_config('statement_timeout','8000',true)", [JSON.stringify({sub:user?.id,role:user?'authenticated':'anon'}),JSON.stringify({'cf-connecting-ip':ip})]);
    const data=await executeQuery(db,input,!!user?.admin);
    await db.query('COMMIT');
    if(input.action!=='select' && ['services','ai_color_catalog'].includes(input.table))clearCatalog();
    storeCatalog(key,data);
    return Response.json({data,error:null},{headers});
  } catch(e:any) {
    if(db)await db.query('ROLLBACK').catch(()=>{});
    const status=e.status || (/^PT\d{3}$/.test(e.code||'')?Number(e.code.slice(2)):e.code==='23505'?409:e instanceof SyntaxError?400:500);
    if(status===500)console.error('Database request failed',e.code||e.name);
    return Response.json({data:null,error:{message:status===500?'Não foi possível concluir. Tente novamente.':e.message,code:e.code||String(status)}},{status,headers});
  } finally {db?.release();}
}
