import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const esc=(s:string)=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]||m));
// Convert embedded media to email-compatible links; retain publicly hosted images.
const attr=(tag:string,name:string)=>{const m=tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'));return (m?.[1]??m?.[2]??m?.[3]??'').replace(/&amp;/gi,'&');};
const https=(raw:string)=>{try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
function emailMedia(content:string){
 const link=(url:string,label:string,poster='')=>`<div style="margin:18px 0">${poster?`<a href="${esc(url)}"><img src="${esc(poster)}" alt="${esc(label)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a>`:''}<p><a href="${esc(url)}" style="display:inline-block;background:#063e76;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px">${esc(label)} &#9654;</a></p><p style="font-size:12px;word-break:break-all"><a href="${esc(url)}">${esc(url)}</a></p></div>`;
 return String(content||'').replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi,(tag)=>{const src=https(attr(tag,'src'));if(!src)return '';const u=new URL(src);const id=u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})(?:\/|$)/)?.[1];if(id&&['youtube.com','www.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(u.hostname))return link('https://www.youtube.com/watch?v='+id,'Ver video en YouTube','https://i.ytimg.com/vi/'+id+'/hqdefault.jpg');return link(src,'Abrir contenido');}).replace(/<video\b[^>]*>[\s\S]*?<\/video\s*>/gi,(tag)=>{const src=https(attr(tag.split('>')[0],'src')||attr(tag.match(/<source\b[^>]*>/i)?.[0]||'','src'));return src?link(src,'Ver video',https(attr(tag.split('>')[0],'poster'))):'';}).replace(/<img\b[^>]*>/gi,tag=>{const src=https(attr(tag,'src'));return src?`<img src="${esc(src)}" alt="${esc(attr(tag,'alt')||'Imagen del Foro')}" style="display:block;max-width:100%;height:auto;border:0;margin:8px 0">`:'';}).replace(/<\/?figure\b[^>]*>/gi,'').replace(/<figcaption\b[^>]*>/gi,'<p>').replace(/<\/figcaption>/gi,'</p>');
}
function plainText(html:string){return html.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi,(tag,body)=>body+' ('+attr(tag,'href')+')').replace(/<(?:br\b[^>]*|\/(?:p|div|h[1-6]|li|tr))>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/\n{3,}/g,'\n\n').trim();}
const same=(a:string[],b:string[])=>JSON.stringify([...new Set(a)].sort())===JSON.stringify([...new Set(b)].sort());
type Recipient={id:string|null,email:string};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Método inválido'},405);
 const url=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, anon=Deno.env.get('SUPABASE_ANON_KEY')!;
 const gmailUrl=Deno.env.get('GMAIL_SCRIPT_URL'),gmailSecret=Deno.env.get('GMAIL_SCRIPT_SECRET'),site=(Deno.env.get('PUBLIC_SITE_URL')||'').replace(/\/$/,'');
 const admin=createClient(url,key,{auth:{persistSession:false}});
 let locked:string|null=null;
 try{
 const auth=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false}});
 const {data:u,error:ue}=await auth.auth.getUser();if(ue||!u.user)return json({error:'No autorizado'},401);
 const {data:profile,error:pe}=await admin.from('cms_profiles').select('role,enabled').eq('user_id',u.user.id).single();if(pe||!profile?.enabled||profile.role!=='admin')return json({error:'Solo administradores activos'},403);
 const b=await req.json();if(b.protocol!==55||!b.campaignId||!Array.isArray(b.expectedIds))return json({error:'Solicitud V55 inválida'},400);
 if(!gmailUrl||!gmailSecret||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(gmailUrl))return json({error:'Falta configurar Gmail: GMAIL_SCRIPT_URL y GMAIL_SCRIPT_SECRET en Supabase'},500);
 const id=b.campaignId;
 const {data:c,error:ce}=await admin.from('newsletter_campaigns').select('*').eq('id',id).single();if(ce||!c)return json({error:'Campaña no encontrada'},404);
 if(!['draft','failed'].includes(c.status))return json({error:'Campaña ya enviada o en proceso'},409);
 if(c.recipient_mode!==b.expectedMode)return json({error:'Cambió el modo de envío; recargá la campaña'},409);
 const readAll=async(table:string,columns:string,filter:(q:any)=>any)=>{const rows:any[]=[];for(let i=0;;i+=500){const {data,error}=await filter(admin.from(table).select(columns)).order('id').range(i,i+499);if(error)throw error;rows.push(...data);if(data.length<500)return rows;}};
 const active:Recipient[]=await readAll('newsletter_subscribers','id,email',q=>q.eq('status','active'));
 const mode=c.recipient_mode;
 let audience:Recipient[]=c.audience_snapshot;
 if(mode==='test'){
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.test_email||'')||c.test_email!==b.expectedEmail)return json({error:'Correo de prueba inválido o modificado'},409);
 if(!audience)audience=[{id:null,email:c.test_email}];
 }else{
 if(!['all','selected','group'].includes(mode))return json({error:'Modo de destinatarios inválido'},400);
 if(!audience)audience=mode==='all'?active:active.filter(s=>(c.recipient_ids||[]).includes(s.id));
 if(!same(audience.map(s=>s.id!),b.expectedIds))return json({error:'La audiencia cambió. Volvé a confirmar los destinatarios.'},409);
 }
 if(!audience.length)return json({error:'No hay destinatarios'},400);
 // Compare-and-set prevents two concurrent requests from acquiring this campaign.
 const {data:claim,error:le}=await admin.from('newsletter_campaigns').update({status:'sending',audience_snapshot:audience}).eq('id',id).eq('status',c.status).eq('updated_at',c.updated_at).select('id').maybeSingle();if(le)throw le;if(!claim)return json({error:'Otro proceso modificó la campaña'},409);locked=id;
 if(b.first){const {error}=await admin.from('newsletter_deliveries').update({status:'pending',error_message:null}).eq('campaign_id',id).eq('status','failed');if(error)throw error;}
 const history=await readAll('newsletter_deliveries','id,email,status',q=>q.eq('campaign_id',id));const done=new Map(history.map(r=>[r.email,r.status]));
 const activeById=new Map(active.map(s=>[s.id,s.email]));
 const pending=audience.filter(s=>!['sent','failed'].includes(done.get(s.email)||''));
 for(const sub of pending.slice(0,10)){
   const record=async(status:string,error_message:string|null,provider_id:string|null=null)=>{const {error}=await admin.from('newsletter_deliveries').upsert({campaign_id:id,subscriber_id:sub.id,email:sub.email,status,error_message,provider_id,sent_at:status==='sent'?new Date().toISOString():null},{onConflict:'campaign_id,email'});if(error)throw error;done.set(sub.email,status)};
   if(mode!=='test'){
     // Recheck consent immediately before sending, not just at audience creation.
     const {data:live,error}=await admin.from('newsletter_subscribers').select('email,status').eq('id',sub.id).maybeSingle();if(error)throw error;
     if(!live||live.status!=='active'||live.email!==sub.email||activeById.get(sub.id)!==sub.email){await record('failed','Suscripción inactiva o correo modificado; no enviado');continue;}
   }
   const html=`<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#17354d"><div style="padding:16px 0;border-bottom:2px solid #063e76"><strong>Foro para el Desarrollo de la Economía del Visitante</strong></div>${c.preheader?`<p style="font-size:12px;color:#627487">${esc(c.preheader)}</p>`:''}<div style="font-size:16px;line-height:1.65">${emailMedia(c.html_content)}</div><hr><p style="font-size:11px;color:#627487">${mode==='test'?'Mensaje de prueba.':`Recibís este mensaje porque te suscribiste al boletín del Foro. ${site?`<a href="${esc(site)}/newsletter.html?email=${encodeURIComponent(sub.email)}">Gestionar suscripción</a>`:'Para solicitar la baja podés responder este correo.'}`}</p></div>`;
   let response:Response;try{response=await fetch(gmailUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:gmailSecret,id:`foro/${id}/${sub.id||'test'}`,to:sub.email,subject:c.subject,html,text:plainText(html)}),signal:AbortSignal.timeout(10000),redirect:'follow'});}catch(e){await record('failed','Respuesta de Gmail incierta; el identificador evita reenvíos automáticos duplicados');continue;}
   const payload=await response.json().catch(()=>({}));if(response.ok&&payload.ok===true)await record('sent',null,payload.id||null);else await record('failed',typeof payload.error==='string'?payload.error.slice(0,500):'Google Apps Script no devolvió una confirmación válida');await delay(100);

 }
 const sent=audience.filter(s=>done.get(s.email)==='sent').length,failed=audience.filter(s=>done.get(s.email)==='failed').length,more=sent+failed<audience.length;
 const {error:finish}=await admin.from('newsletter_campaigns').update({status:more?'failed':failed?'failed':'sent',sent_count:sent,error_count:failed,sent_at:more?null:new Date().toISOString()}).eq('id',id).eq('status','sending');if(finish)throw finish;locked=null;
 return json({protocol:55,sent,failed,more,total:audience.length});
 }catch(e){if(locked)await admin.from('newsletter_campaigns').update({status:'failed'}).eq('id',locked).eq('status','sending');return json({error:(e as Error)?.message||'Error de servidor'},500);}
});
