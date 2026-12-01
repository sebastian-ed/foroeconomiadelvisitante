import { corsHeaders } from '../_shared/cors.ts';
Deno.serve(req=>req.method==='OPTIONS'?new Response('ok',{headers:corsHeaders}):new Response(JSON.stringify({error:'Esta función fue reemplazada por send-newsletter-v55. Actualizá el panel.'}),{status:409,headers:{...corsHeaders,'Content-Type':'application/json'}}));
