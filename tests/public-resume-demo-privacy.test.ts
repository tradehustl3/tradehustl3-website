import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { sampleResume, sampleCoverLetter, SAMPLE_RESUME_LABEL } from '../docs/pr186/sample-resume';
import { TEMPLATE_KEYS, defaultStyle, trackForTemplate } from '../worker/resume-templates';
import { createResumePdf } from '../worker/resume-documents';
import { createCoverLetterPdf } from '../worker/cover-letter-documents';

const expected = 'Sample Resume — For Demonstration Purposes Only';
const squash = (value:string) => value.replace(/\s+/g,' ').trim();
function checkText(text:string) {
  const t=squash(text);
  // Do not print potentially private text or contacts on failure.
  assert.ok(/\bJohn Doe\b/i.test(t),'approved fictional name missing');
  assert.ok(t.includes('john.doe@example.com'),'approved fictional email missing');
  assert.ok(t.includes('202-555-0101'),'approved fictional phone missing');
  assert.ok(t.includes(expected),'exact demonstration label missing');
  assert.ok((t.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g)??[]).every(v=>v==='john.doe@example.com'),'unapproved email');
  assert.ok((t.match(/(?<!\d)(?:\+1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?!\d)/g)??[]).every(v=>v==='202-555-0101'),'unapproved phone');
}
async function checkPdf(bytes:Uint8Array) {
  const doc=await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(),1);
  const metadata=[doc.getAuthor(),doc.getTitle(),doc.getSubject(),doc.getCreator(),doc.getProducer(),doc.getKeywords()].filter(Boolean).join(' ');
  assert.ok(!/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(metadata),'unexpected contact in PDF metadata');
  const task=getDocument({data:Uint8Array.from(bytes),isEvalSupported:false});
  try {
    const page=await (await task.promise).getPage(1);const contents=await page.getTextContent();
    checkText(contents.items.map(item=>'str'in item?item.str:'').join(' '));
  } finally{await task.destroy();}
}
test('canonical public fixture exact identity, placeholder employers, no credential identifiers',()=>{
  assert.equal(SAMPLE_RESUME_LABEL,expected);
  assert.equal(sampleResume.basics.fullName,'John Doe');
  assert.equal(sampleResume.basics.email,'john.doe@example.com');
  assert.equal(sampleResume.basics.phone,'202-555-0101');
  assert.equal(sampleResume.basics.location,'Example City, USA');
  assert.ok(sampleResume.experience.every(x=>x.employer?.includes('(fictional)')));
  assert.ok(sampleResume.education.every(x=>x.institution.includes('(fictional)')));
  assert.ok(sampleResume.certifications.every(x=>Object.keys(x).length===1&&x.name.includes('(illustrative)')));
  assert.equal(sampleCoverLetter.basics,sampleResume.basics);
  assert.ok(sampleCoverLetter.companyName?.includes('(fictional)'));
});
for(const path of ['public/sample-hvac-resume.pdf','public/resume-templates/plain-sample.pdf',...['plain','navy','lead'].flatMap(theme=>[`docs/pr186/samples/${theme}.pdf`,`docs/pr186/samples/${theme}-cover.pdf`])]){
  test('committed PDF demo privacy: '+path,async()=>checkPdf(await readFile(path)));
}
for(const path of ['plain','navy','lead'].flatMap(theme=>[`docs/pr186/samples/${theme}.docx`,`docs/pr186/samples/${theme}-cover.docx`])){
  test('committed DOCX demo privacy: '+path,async()=>{
    const zip=await JSZip.loadAsync(await readFile(path));
    const xml=await zip.file('word/document.xml')!.async('string');
    const text=[...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(x=>x[1]).join(' ');
    checkText(text);
    for(const key of ['docProps/core.xml','docProps/app.xml']){
      const meta=await zip.file(key)?.async('string')??'';
      assert.ok(!/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(meta),'unexpected contact in DOCX metadata');
    }
  });
}
for(const theme of TEMPLATE_KEYS){
  test('actual renderer fictional demo '+theme,async()=>{
    const style=defaultStyle(theme);
    await checkPdf(await createResumePdf(sampleResume,false,theme,trackForTemplate(theme,null),style));
    await checkPdf(await createCoverLetterPdf(sampleCoverLetter,theme,false,style));
  });
}
test('raster assets match reviewed demo manifest (no unreviewed substitute)',async()=>{
  const manifest=JSON.parse(await readFile('docs/pr186/public-demo-raster-sha256.json','utf8')) as Record<string,string>;
  const paths=[...TEMPLATE_KEYS.map(key=>`public/resume-templates/${key}.png`),'public/resume-templates/plain-2x.webp','public/sample-hvac-resume.webp','public/sample-hvac-cover-letter.webp'];
  assert.deepEqual(Object.keys(manifest).sort(),paths.sort());
  for(const path of paths)assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),manifest[path],path+' was changed without reviewed regeneration');
});
test('trade landing public examples all standard contact fields and label',async()=>{
  const root='app/resume-builder';
  let examples=0;
  for(const name of (await readdir(root)).filter(n=>n.endsWith('content.ts'))){
    const text=await readFile(root+'/'+name,'utf8');
    for(const match of text.matchAll(/resumeExample:\s*\{[\s\S]*?\bcontact:\s*"[^"]+"/g)){
      examples++;
      assert.ok(/\bname:\s*"John Doe"/.test(match[0]),'public example name not approved');
      assert.ok(/\bcontact:\s*"Example City, USA · john\.doe@example\.com · 202-555-0101"/.test(match[0]),'public example contact not approved');
    }
  }
  assert.ok(examples>=8);
  for(const path of ['app/resume-builder/trade-landing.tsx','app/home-template-carousel.tsx','app/resume-builder/review/style-carousel.tsx','app/resume-examples/page.tsx','app/resume-examples/skilled-trades/page.tsx','app/resume-examples/maintenance-resume-tips/page.tsx']){
    assert.ok((await readFile(path,'utf8')).includes(expected),'demo label missing: '+path);
  }
});
