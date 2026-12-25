import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { sqliteD1, seedSession, TEST_SESSION } from "./helpers/sqlite-d1";
import { profiles } from "./helpers/p0-resume-fixtures";
import { paymentStatusCopy } from "../app/resume-builder/payment-confirmed/payment-status";

const origin = "https://tradehustl3.com"; // Request objects only, not network calls.
const secret = "whsec_fixture_only_not_real";
const sessionId = "cs_test_fixture_negative_only";
const key = "sk_test_fixture_only_not_real";
const price = "price_fixture_only_not_real";
const checkoutUrl = "https://checkout.stripe.invalid/cancel-fixture";
const profile = profiles[2].resume;
const email = profile.basics.email!;
const fixtureBody = new Uint8Array([0x51,0x41,0x2d,0x4f,0x4e,0x4c,0x59]);

function setup() {
  const { DB, sqlite } = sqliteD1();
  seedSession(sqlite, "owner", email);
  const intake = { contact: { fullName: profile.basics.fullName, email, phone: profile.basics.phone }, career:{summaryNotes:profile.summary}, fieldValue:{technicalSkills:profile.skills,certifications:profile.certifications.map(c=>c.name)}, targetJob:{title:profile.basics.targetTitle},experience:profile.experience.map(e=>({...e,responsibilities:e.bullets.join("\n")})) };
  sqlite.prepare("INSERT INTO resumes (resume_id,user_id,trade,title,intake_json,generated_json,status,theme,generation_track,template_version) VALUES ('r','owner','HVAC & Refrigeration',?,?,?,'ready','plain','lead',2)").run(profile.basics.targetTitle,JSON.stringify(intake),JSON.stringify(profile));
  const objects = new Map<string,Uint8Array>();
  // Existing stored clean file pointers prove entitlement denial rather than missing bytes.
  for (const format of ["pdf","docx","preview","cover_pdf","cover_docx","cover_json"]) {
    const obj = "local/"+format;
    const bytes=format==="cover_json"?new TextEncoder().encode(JSON.stringify({basics:profile.basics,targetJobTitle:profile.basics.targetTitle,date:"December 1, 2026",salutation:"Dear Hiring Manager,",paragraphs:["I am interested in this role."],closing:"Sincerely,",context:{targetJobTitle:profile.basics.targetTitle,companyName:"",hiringManager:"",jobPosting:""},generationTrack:"lead"})):fixtureBody;
    objects.set(obj,bytes);
    sqlite.prepare("INSERT INTO resume_files (file_id,resume_id,user_id,format,object_key,byte_size,sha256) VALUES (?,'r','owner',?,?,?,?)").run("file:"+format,format,obj,bytes.byteLength,"fixture");
  }
  const reads:string[]=[];
  const BOOKS={ async get(k:string){reads.push(k);const b=objects.get(k);return b?{body:b,text:async()=>new TextDecoder().decode(b)}:null;},async put(){throw new Error("Unexpected storage write in negative QA");},async delete(){throw new Error("Unexpected storage delete in negative QA");} } as unknown as R2Bucket;
  const env={DB,BOOKS,STRIPE_SECRET_KEY:key,STRIPE_RESUME_PRICE_ID:price,STRIPE_RESUME_WEBHOOK_SECRET:secret};
  const deps={geminiFetch:(async()=>{throw new Error("Model calls forbidden");}) as typeof fetch};
  const call=(method:string,path:string,body?:object,headers?:Record<string,string>)=>handleResumeBuilderRoute(new Request(origin+"/api/resume-builder"+path,{method,headers:{Cookie:"tradehustl3_resume_session="+TEST_SESSION,Origin:origin,"Content-Type":"application/json",...headers},...(body?{body:JSON.stringify(body)}:{})}),env,deps);
  const order=()=>sqlite.prepare("SELECT order_id,status,paid_at,stripe_session_id FROM resume_orders").get();
  const webhook=(event:object,forged=false)=>{
    const payload=JSON.stringify(event), ts=Math.floor(Date.now()/1000),sig=createHmac("sha256",forged?"wrong_fixture_secret":secret).update(ts+"."+payload).digest("hex");
    return handleResumeBuilderRoute(new Request(origin+"/api/resume-builder/stripe/webhook",{method:"POST",headers:{"Content-Type":"application/json","Stripe-Signature":"t="+ts+",v1="+sig},body:payload}),env,deps);
  };
  async function locked(){
    const r=await call("GET","/resumes/r");
    assert.equal(r?.status,200);const payload=await r!.json() as {resume:{paid:boolean;downloads:unknown;correctionsRemaining:number;coverLetter:{downloads:unknown}}};
    assert.equal(payload.resume.paid,false);assert.equal(payload.resume.downloads,null);assert.equal(payload.resume.coverLetter.downloads,null);assert.equal(payload.resume.correctionsRemaining,0);
    const before=reads.length;
    for(const suffix of ["/files/pdf","/files/pdf?view=1","/files/docx","/cover-letter/files/pdf","/cover-letter/files/docx"]) assert.equal((await call("GET","/resumes/r"+suffix))?.status,404);
    // Cover access probes may read cover JSON for status but never deliver clean object bytes.
    assert.ok(reads.slice(before).every(k=>!["local/pdf","local/docx","local/cover_pdf","local/cover_docx"].includes(k)),"Unpaid direct requests never read clean objects");
    assert.equal((await call("POST","/resumes/r/generate",{generationTrack:"lead"}))?.status,402);
    assert.equal((await call("GET","/resumes/r/files/preview"))?.status,200);
    assert.equal((await call("GET","/resumes/r/cover-letter/files/pdf?view=1"))?.status,200);
    assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM entitlements").get()!.n,0);
    assert.equal(order()?.paid_at,null);
  }
  return {sqlite,call,order,webhook,locked};
}

const withMock=async (mode:"ok"|"http-error"|"transport-error",run:(mock:{calls:number;form:URLSearchParams|null})=>Promise<void>)=>{
  const original=globalThis.fetch, mock={calls:0,attempts:0,form:null as URLSearchParams|null};
  globalThis.fetch=(async(input,init)=>{
    mock.attempts++;assert.equal(String(input),"https://api.stripe.com/v1/checkout/sessions","All other network calls prohibited");
    assert.equal(init?.method,"POST");assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer "+key);
    mock.calls++;mock.form=new URLSearchParams(String(init?.body));
    assert.equal(mock.form.get("line_items[0][price]"),price);
    assert.equal(mock.form.get("line_items[0][quantity]"),"1");
    if(mode==="transport-error")throw new Error("synthetic transport failure");
    if(mode==="http-error")return Response.json({error:{message:"synthetic fixture failure"}},{status:402});
    return Response.json({id:sessionId,url:checkoutUrl,livemode:false});
  }) as typeof fetch;
  try{await run(mock);assert.equal(mock.calls,1,"Exactly one mocked call; no real checkout");assert.equal(mock.attempts,1,"No other external requests attempted");}finally{globalThis.fetch=original;}
};
test("cancel return and signed checkout/payment failure events leave every clean download and correction locked",async()=>{
  await withMock("ok",async mock=>{
    const s=setup();
    try {
      const checkout=await s.call("POST","/resumes/r/checkout",{analyticsConsent:false});assert.equal(checkout?.status,200);
      const body=await checkout!.json() as {checkoutUrl:string};assert.equal(body.checkoutUrl,checkoutUrl);
      const cancel=new URL(mock.form!.get("cancel_url")!);
      assert.equal(cancel.origin,origin);assert.equal(cancel.pathname,"/resume-builder/review");assert.equal(cancel.searchParams.get("resume_id"),"r");
      assert.equal(s.order()!.status,"pending");assert.equal(s.order()!.stripe_session_id,sessionId);
      // Browser cancellation is a return URL, not a paid webhook; verify the same draft remains locked.
      await s.locked();
      const id=String(s.order()!.order_id);
      const object={id:sessionId,client_reference_id:id,payment_status:"unpaid",amount_total:999,currency:"usd",payment_intent:"pi_test_fixture_negative",customer_details:{email},metadata:{product:"resume_builder_mvp",order_id:id,resume_id:"r",user_id:"owner"}};
      const events=[
        {id:"evt_fixture_expired",type:"checkout.session.expired",livemode:false,data:{object}},
        {id:"evt_fixture_failed",type:"payment_intent.payment_failed",livemode:false,data:{object:{id:"pi_test_fixture_negative",amount:999,currency:"usd",metadata:object.metadata}}},
        {id:"evt_fixture_async_failed",type:"checkout.session.async_payment_failed",livemode:false,data:{object}},
        {id:"evt_fixture_completed_unpaid",type:"checkout.session.completed",livemode:false,data:{object}},
        {id:"evt_fixture_completed_wrong_total",type:"checkout.session.completed",livemode:false,data:{object:{...object,payment_status:"paid",amount_total:998}}}
      ];
      for(const event of events){assert.equal((await s.webhook(event))?.status,200);await s.locked();}
      assert.equal((await s.webhook(events[0]))?.status,200);await s.locked();
      const forged={id:"evt_fixture_forged_paid",type:"checkout.session.completed",livemode:false,data:{object:{...object,payment_status:"paid"}}};
      assert.equal((await s.webhook(forged,true))?.status,400);await s.locked();
      assert.equal(s.order()!.status,"pending");
    }finally{s.sqlite.close();}
  });
});
for(const mode of ["http-error","transport-error"] as const)test("failed checkout creation ("+mode+") leaves order failed and no entitlement",async()=>{
  await withMock(mode,async()=>{
    const s=setup();
    try {
      assert.equal((await s.call("POST","/resumes/r/checkout",{analyticsConsent:false}))?.status,503);
      assert.equal(s.order()!.status,"failed");await s.locked();
    }finally{s.sqlite.close();}
  });
});

test("unpaid return copy never claims payment was received or confirmed",()=>{
  const unpaid=paymentStatusCopy(false);
  assert.match(unpaid.message,/until payment is verified/);
  assert.doesNotMatch(unpaid.message,/Payment received|Payment confirmed|resume is unlocked/i);
  assert.equal(unpaid.price,"$9.99 one-time price");
  const paid=paymentStatusCopy(true);
  assert.match(paid.message,/Payment confirmed/);
  assert.match(paid.price,/paid once/);
});
