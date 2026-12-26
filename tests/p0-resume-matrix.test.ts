import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createResumePdf, createResumeDocx } from "../worker/resume-documents";
import { defaultStyle, PICKER_TEMPLATES, TEMPLATE_LABELS } from "../worker/resume-templates";
import { profiles, setup } from "./helpers/p0-resume-fixtures";

const compact = (value: string) => value.replace(/\s+/g, "").toUpperCase();
async function inspectPdf(bytes: Uint8Array, watermarked: boolean) {
  const task = getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: true });
  const pdf = await task.promise;
  try {
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), { items } = await page.getTextContent();
      const text = items.filter(item => "str" in item && item.str.trim());
      assert.ok(text.length, "Each page must carry extractable text");
      for (const item of text) {
        if (!("str" in item) || /PREVIEW.*WATERMARK/.test(item.str)) continue;
        assert.ok(item.transform[4] >= 15 && item.transform[4] + item.width < 613, "No horizontally clipped text");
        assert.ok(item.transform[5] >= 40 && item.transform[5] + item.height <= 793, "No vertically clipped text");
      }
      pages.push(text.map(item => "str" in item ? item.str : "").join(" "));
    }
    const text = pages.join(" ");
    assert.equal(compact(text).includes("PAY$9.99TOREMOVEWATERMARK"), watermarked);
    return { text, pages: pdf.numPages };
  } finally { await task.destroy(); }
}
async function inspectDocx(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  assert.match(xml, /<w:document/);
  return xml.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&");
}

for (const profile of profiles) test(`${profile.id}: all five templates, unpaid and paid files, persistent style and actual server authorization`, async () => {
  const s = await setup(profile);
  try {
    const before = await s.status();
    assert.equal(before.paid,false); assert.equal(before.downloads,null); assert.equal(before.runsUsed,1);
    if (profile.legacy) assert.equal(before.theme, profile.legacy);
    for (const path of ["/files/pdf","/files/pdf?view=1","/files/docx","/cover-letter/files/pdf","/cover-letter/files/docx"]) {
      assert.equal((await s.call("GET",path))?.status,404);
      assert.equal((await s.call("GET",path,undefined,null))?.status,401);
      assert.equal((await s.call("GET",path,undefined,s.otherCookie))?.status,404);
    }
    for (const theme of PICKER_TEMPLATES) {
      const settings = { theme, font: "Traditional", textSize: "Large", spacing: "Spacious", accent: "Forest Green" };
      const changed = await s.call("PATCH","",settings);
      assert.equal(changed?.status,200, `${TEMPLATE_LABELS[theme].label}: ${await changed?.clone().text()}`);
      const persisted = await s.status();
      assert.equal(persisted.theme,theme);
      assert.equal(persisted.generationTrack,profile.track);
      assert.equal(persisted.runsUsed,1); assert.equal(persisted.correctionsRemaining,0);
      assert.deepEqual(persisted.style, { font: "Traditional", textSize: "Large", spacing: "Spacious", accent: "Forest Green", templateVersion: 2 });
      const preview = await s.call("GET","/files/preview");
      assert.equal(preview?.status,200);
      assert.match(preview!.headers.get("cache-control") || "",/no-store/);
      const rendered = await inspectPdf(new Uint8Array(await preview!.arrayBuffer()),true);
      assert.ok(compact(rendered.text).includes(compact(profile.resume.basics.fullName)));
      assert.equal((await s.call("GET","/files/pdf"))?.status,404);
      assert.equal((await s.call("GET","/files/docx"))?.status,404);
      assert.equal((await s.call("GET","/cover-letter/files/pdf?view=1"))?.status,200);
    }
    assert.equal((await s.call("POST","/generate",{ generationTrack: "lead" }))?.status,402);
    // Seed a synthetic already-paid entitlement; this tests delivery not Stripe settlement.
    s.sqlite.exec("INSERT INTO entitlements (entitlement_id,user_id,resume_id,credits_total,credits_used,status,kind,plan) VALUES ('e','owner','r',4,1,'active','resume','one_time')");
    for (const theme of PICKER_TEMPLATES) {
      assert.equal((await s.call("PATCH","",{ theme, font: "Traditional", textSize: "Large", spacing: "Spacious", accent: "Forest Green" }))?.status,200);
      const r = await s.status();
      assert.equal(r.paid,true); assert.equal(r.generationTrack,profile.track);
      assert.equal(r.runsUsed,1); assert.equal(r.runsTotal,4); assert.equal(r.correctionsRemaining,3);
      const pdf = await s.call("GET","/files/pdf?view=1"), docx = await s.call("GET","/files/docx");
      assert.equal(pdf?.status,200); assert.equal(docx?.status,200);
      const clean = await inspectPdf(new Uint8Array(await pdf!.arrayBuffer()), false);
      const xml = await inspectDocx(new Uint8Array(await docx!.arrayBuffer()));
      if (profile.track === "lead") {
        assert.ok(compact(clean.text).includes("TECHNICAL&OPERATIONSCOMPETENCIES"), `${theme}: missing lead writing heading (PDF)`);
        assert.ok(compact(xml).includes("TECHNICAL&OPERATIONSCOMPETENCIES"), `${theme}: missing lead writing heading (DOCX)`);
      }
      for (const fact of [profile.resume.basics.fullName, ...profile.resume.certifications.map(c=>c.name), ...profile.resume.experience.flatMap(e=>[e.jobTitle,e.employer ?? ""]).filter(Boolean)]) {
        assert.ok(compact(clean.text).includes(compact(fact)), `${theme}: PDF missing fact`);
        assert.ok(compact(xml).includes(compact(fact)), `${theme}: DOCX missing fact`);
      }
      for (const path of ["/files/pdf", "/files/docx", "/files/preview","/cover-letter/files/pdf","/cover-letter/files/docx"]) {
        assert.equal((await s.call("GET",path,undefined,s.otherCookie))?.status,404);
      }
      const cp = await s.call("GET","/cover-letter/files/pdf"), cd = await s.call("GET","/cover-letter/files/docx");
      assert.equal(cp?.status,200); assert.equal(cd?.status,200);
      await inspectPdf(new Uint8Array(await cp!.arrayBuffer()),false);
      assert.ok(compact(await inspectDocx(new Uint8Array(await cd!.arrayBuffer()))).includes(compact(profile.resume.basics.fullName)));
    }
    s.sqlite.exec("UPDATE entitlements SET credits_used=4");
    assert.equal((await s.call("POST","/generate",{ generationTrack: "lead" }))?.status,409);
    assert.equal((await s.status()).correctionsRemaining,0);
  } finally { s.sqlite.close(); }
});

for (const track of ["navy","lead"] as const) test(`legacy version-one ${track}: existing look opens and generates valid documents`, async()=>{
  const profile = {...profiles[3], track, legacy:track};
  const s = await setup(profile);
  try {
    const row=await s.status(); assert.equal(row.theme,track); assert.equal(row.generationTrack,track);
    const preview=await s.call("GET","/files/preview"); assert.equal(preview?.status,200);
    const style=defaultStyle(track,1);
    const text=await inspectPdf(await createResumePdf(profile.resume,false,track,track,style),false);
    const xml=await inspectDocx(await createResumeDocx(profile.resume,track,track,style));
    assert.ok(compact(text.text).includes(compact(profile.resume.basics.fullName)));
    assert.ok(compact(xml).includes(compact(profile.resume.basics.fullName)));
    if (track==="lead") {
      // P0 requires the same current title in legacy output; does not alter stored factual content.
      assert.ok(compact(text.text).includes("TECHNICAL&OPERATIONSCOMPETENCIES"),"legacy PDF uses obsolete heading");
      assert.ok(compact(xml).includes("TECHNICAL&OPERATIONSCOMPETENCIES"),"legacy DOCX uses obsolete heading");
    }
  }finally { s.sqlite.close(); }
});

test("lead-only Executive and Sidebar heading fits normal and overflow formats across offered font and size combinations", async () => {
  const dense = { ...profiles[2].resume, skills: [...profiles[2].resume.skills, ...Array.from({ length: 60 }, (_, i) => `Illustrative trade skill number ${i + 1}`)] };
  for (const theme of ["premier", "sidebar"] as const) for (const font of ["Classic","Modern","Traditional"] as const) for (const textSize of ["Small","Standard","Large"] as const) for (const resume of [profiles[2].resume,dense]) {
    const style = { ...defaultStyle(theme), font, textSize, spacing: "Spacious" as const };
    const bytes = await createResumePdf(resume,false,theme,"lead",style);
    const task = getDocument({data:bytes.slice(),isEvalSupported:false});
    const pdf=await task.promise;
    try {
      let text="";
      for(let i=1;i<=pdf.numPages;i++){
        const {items}=await (await pdf.getPage(i)).getTextContent();
        for(const item of items) {
          if(!("str" in item)||!item.str.trim()) continue;
          const x=item.transform[4], y=item.transform[5];
          assert.ok(y>=47&&y<=745,`${theme}/${font}/${textSize}: vertical margin`);
          if(theme==="sidebar"&&x<172) assert.ok(x>=19&&x+item.width<=152.5,`${theme}/${font}/${textSize}: rail overflow`);
          else assert.ok(x>=47&&x+item.width<=565,`${theme}/${font}/${textSize}: horizontal margin`);
          text+=" "+item.str;
        }
      }
      assert.ok(compact(text).includes("TECHNICAL&OPERATIONSCOMPETENCIES"),`${theme}: heading missing`);
      for(const skill of resume.skills) assert.ok(compact(text).includes(compact(skill)),`${theme}: skill missing`);
    } finally { await task.destroy(); }
    const xml=await inspectDocx(await createResumeDocx(resume,theme,"lead",style));
    assert.ok(compact(xml).includes("TECHNICAL&OPERATIONSCOMPETENCIES"));
    for(const skill of resume.skills) assert.ok(compact(xml).includes(compact(skill)));
  }
});
