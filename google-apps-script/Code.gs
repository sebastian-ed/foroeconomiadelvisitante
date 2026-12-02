// Ejecutar configurar una vez desde el editor, con la cuenta Gmail del Foro.
function configurar() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('FORO_SECRET')) p.setProperty('FORO_SECRET', Utilities.getUuid() + Utilities.getUuid());
  console.log('FORO_SECRET: ' + p.getProperty('FORO_SECRET'));
  console.log('Destinatarios restantes hoy: ' + MailApp.getRemainingDailyQuota());
}
function respuesta_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function iguales_(a,b) { if(typeof a !== 'string' || a.length !== b.length) return false; let d=0; for(let i=0;i<b.length;i++) d |= a.charCodeAt(i)^b.charCodeAt(i); return d===0; }
function doPost(e) {
  const p=PropertiesService.getScriptProperties();
  let b; try { b=JSON.parse(e.postData.contents); } catch (_) { return respuesta_({ok:false,error:'Solicitud inválida'}); }
  const secret=p.getProperty('FORO_SECRET');
  if(!secret || !iguales_(b.secret,secret)) return respuesta_({ok:false,error:'No autorizado'});
  if(typeof b.id !== 'string' || !/^foro\/[a-zA-Z0-9-]+\/[a-zA-Z0-9-]+$/.test(b.id) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(b.to||'') || typeof b.subject!=='string' || !b.subject.trim() || b.subject.length>500 || /[\r\n]/.test(b.subject) || typeof b.html!=='string' || b.html.length>180000) return respuesta_({ok:false,error:'Datos de correo inválidos'});
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000)) return respuesta_({ok:false,error:'Envío ocupado; reintentar'});
  try {
    const key='delivery:'+b.id, old=p.getProperty(key);
    if(old==='sent') return respuesta_({ok:true,id:b.id,deduplicated:true});
    if(old==='pending') return respuesta_({ok:false,error:'Envío previo incierto: revisar Gmail antes de reenviar'});
    if(MailApp.getRemainingDailyQuota()<1) return respuesta_({ok:false,error:'Cuota diaria de Gmail agotada'});
    // Reservar antes de enviar: si hay un corte, no duplicar automáticamente.
    p.setProperty(key,'pending');
    try {
      MailApp.sendEmail({to:b.to,subject:b.subject,body:(typeof b.text==='string'&&b.text.trim()?b.text:b.html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim())||'Boletín del Foro',htmlBody:b.html,name:'Foro Economía del Visitante'});
      p.setProperty(key,'sent');
      return respuesta_({ok:true,id:b.id});
    } catch (_) { return respuesta_({ok:false,error:'Envío incierto: revisar Gmail y ejecuciones antes de reenviar'}); }
  } catch (_) { return respuesta_({ok:false,error:'Error de almacenamiento o cuota de Apps Script'}); }
  finally { lock.releaseLock(); }
}
