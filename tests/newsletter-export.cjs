const assert=require('node:assert/strict');
require('../admin/newsletter-export.js');
const helper=globalThis.ForoNewsletterExport;
const rows=[{email:'A@example.invalid',name:'=1+1',status:'active'},{email:'a@example.invalid',status:'active'},{email:'b@example.invalid',name:'José & <Ana>',status:'unsubscribed'},{email:'c@example.invalid',status:'bounced'}];
assert.deepEqual(helper.emails(rows),['A@example.invalid']);
assert.deepEqual(helper.emails(rows,false),['A@example.invalid','b@example.invalid','c@example.invalid']);
(async()=>{const b=helper.workbook(rows);const data=Buffer.from(await b.arrayBuffer());assert.equal(data.readUInt32LE(0),0x04034b50);assert.ok(data.includes(Buffer.from('José &amp; &lt;Ana&gt;')));assert.ok(data.includes(Buffer.from('t="inlineStr"')));assert.ok(data.includes(Buffer.from('A1:G5')));if(process.argv[2])require('fs').writeFileSync(process.argv[2],data);console.log('OK: deduplicación, estados, texto seguro y XLSX');})().catch(e=>{console.error(e);process.exitCode=1});
