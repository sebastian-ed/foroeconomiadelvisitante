const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname,'../js/site.js'),'utf8');
const start = source.indexOf("$('#newsletterForm')?.addEventListener('submit', async e => {");
const end = source.indexOf('\n    });',start)+8;
let handler, status, button, form, fail, calls;
const $ = s => s === '#newsletterForm' ? {addEventListener: (_,fn)=>handler=fn} : status;
const db = {configured:true,subscribeNewsletter:async()=>{calls++; await Promise.resolve(); if(fail) throw {code:'PGRST202'};}};
const FormData = class {get(){return 'test@example.invalid';}};
const s = {};
eval(source.slice(start,end));
async function test(shouldFail){
 status={};button={disabled:false};calls=0;fail=shouldFail;form={resetCount:0,reset(){this.resetCount++;},querySelector(){return button;}};
 const event={currentTarget:form,preventDefault(){}};
 const promise=handler(event); assert.equal(button.disabled,true);
 const duplicate=handler(event); event.currentTarget=null;
 await Promise.all([promise,duplicate]);assert.equal(calls,1);assert.equal(button.disabled,false);
 assert.equal(form.resetCount,shouldFail?0:1);assert.match(status.textContent,shouldFail?/actualizándose/:/correctamente/);
}
(async()=>{await test(false);await test(true);console.log('OK: éxito, error RPC, referencia asíncrona y doble envío');})().catch(e=>{console.error(e);process.exitCode=1;});
