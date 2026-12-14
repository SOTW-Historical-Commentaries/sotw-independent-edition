/* Controlled browser fixture for canonical shared-verse evidence; never modifies source data. */
"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
  args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  for(const brand of ["mobile-bible-beta","mobile-bible-sotw"]){
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
   const page=await ctx.newPage();page.setDefaultTimeout(45000);
   const errors=[];page.on("pageerror",e=>errors.push(String(e)));
   await page.goto("http://127.0.0.1:8765/"+brand+"/?book=GEN&chapter=1&verse=1&translation=KJV1769",
    {waitUntil:"domcontentloaded"});
   await page.locator('#verses .reader-verse[data-verse="1"]').waitFor({state:"visible"});
   await page.locator("#modernSearchButton").click();
   // The browser fixture exercises already source-qualified adapter payloads.
   // Source contract and raw publisher identity are separately tested in unit QA.
   const install=await page.evaluate(()=>{
    const q=document.getElementById("modernSearchInput"),out=document.getElementById("modernSearchResults");
    q.value="bronze serpent";out.replaceChildren();
    const build=(kind,id,relationship,verse)=>{
     const el=document.createElement(kind==="topic"?"button":"article");
     el.className=kind==="topic"?"discovery-hit":"universal-qa-card";
     el.tabIndex=0;
     el.textContent=kind==="topic"?"Historical index article":"Original publisher question";
     el.dataset.searchEvidence=JSON.stringify([{type:kind,id,relationship,
      targets:[{book:"2KI",chapter:18,verse}]}]);
     return el;
    };
    const qa=build("question","utq:v91:2KI:18:4:ndxy","PUBLISHED_QUESTION_CITATION",4);
    const topic=build("topic","NEUU:TOPIC:serpent","MAPPED_HISTORICAL_INDEX_REFERENCE",4);
    const wrong=build("topic","NEUU:TOPIC:unmapped","TITLE_ONLY",4);
    out.append(qa,topic,wrong);
    globalThis.SOTWSearchCoordinator.refresh();
    return !!globalThis.SOTWSearchCoordinatorCore;
   });
   assert(install,"The shared source-qualified grouping runtime is installed");
   // The approved interface keeps citations inside their source results.
   // Retain exact cross-source evidence checks without restoring the retired panel.
   const inspect=()=>page.evaluate(()=>{
    const records=[...document.querySelectorAll("#modernSearchResults [data-search-evidence]")]
     .flatMap(el=>JSON.parse(el.dataset.searchEvidence));
    return globalThis.SOTWSearchCoordinatorCore.groupEvidence(records,BOOKS);
   });
   const groups=await inspect();
   assert.equal(groups.length,1);
   assert.equal(groups[0].key,"2KI.18.4");
   assert.deepEqual(groups[0].members.map(m=>m.id).sort(),
    ["NEUU:TOPIC:serpent","utq:v91:2KI:18:4:ndxy"].sort());
   await page.evaluate(()=>{
    const out=document.getElementById("modernSearchResults");
    const retired=document.createElement("section");
    retired.className="sotw-passage-evidence";out.prepend(retired);
    globalThis.SOTWSearchCoordinator.refresh();
   });
   await page.waitForFunction(()=>!document.querySelector(".sotw-passage-evidence"));
   assert.equal(await page.locator("#modernSearchResults [data-search-evidence]").count(),3,
    "Coordinator retains the independent source results");
   await page.evaluate(()=>{
    const t=document.querySelector(".discovery-hit");
    const x=JSON.parse(t.dataset.searchEvidence);x[0].targets[0].verse=5;
    t.dataset.searchEvidence=JSON.stringify(x);
    globalThis.SOTWSearchCoordinator.refresh();
   });
   assert.deepEqual(await inspect(),[],"Different verses and title-only evidence cannot form a group");
   // Replace the controlled fixture with the real published source adapter.
   const input=page.locator("#modernSearchInput");
   await input.fill("Moses snake on stick");
   const hit=page.locator('.universal-qa-card[data-qa-id="utq:v91:2KI:18:4:ndxy"]');
   await hit.waitFor({state:"visible"});
   await hit.locator(":scope > summary").click();
   const citation=hit.locator(".universal-qa-ref").first();
   assert.match(await citation.innerText(),/2 (?:Kin|Kings) 18:4/);
   await citation.click();
   const preview=hit.locator(".discovery-inline-preview");
   await preview.waitFor({state:"visible"});
   await page.waitForFunction(()=>!!document.querySelector(
    '[data-qa-id="utq:v91:2KI:18:4:ndxy"] .discovery-inline-text p'));
   assert.match(await preview.innerText(),/18:4/);
   assert.equal(await page.evaluate(()=>state.book),"GEN");
   const link=preview.locator("a.discovery-inline-book");
   assert.match(await link.getAttribute("href"),/book=2KI.*chapter=18.*verse=4.*translation=KJV1769/);
   await link.click();
   await page.waitForFunction(()=>state.book==="2KI"&&state.chapter===18&&state.verse===4&&
     state.edition==="KJV1769");
   await page.locator("#sotwTrailOpen").waitFor({state:"visible"});
   await page.locator("#sotwTrailOpen").click();
   assert.equal(await input.inputValue(),"Moses snake on stick");
   await hit.waitFor({state:"visible"});
   assert.equal(await page.locator(".sotw-passage-evidence").count(),0);
   assert.deepEqual(errors,[],"No browser errors in "+brand);
   await ctx.close();
  }
  console.log("PASS: independently branded readers retain exact shared evidence and navigate source-owned Scripture citations");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
