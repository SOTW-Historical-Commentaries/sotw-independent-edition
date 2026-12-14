/* Browser QA for published Q&A, shared inline Scripture, attribution, return and verse study. */
"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
  args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  for(const brand of ["mobile-bible-beta","mobile-bible-sotw"]){
   const ctx=await browser.newContext({viewport:{width:390,height:844},
    deviceScaleFactor:1,serviceWorkers:"block"});
   const page=await ctx.newPage();page.setDefaultTimeout(50000);
   const errors=[],requests=[];
   page.on("pageerror",e=>errors.push(String(e)));
   page.on("request",r=>requests.push(r.url()));
   const url="http://127.0.0.1:8765/"+brand+"/";
   await page.goto(url+"?book=GEN&chapter=1&verse=1&translation=KJV1769",
    {waitUntil:"domcontentloaded"});
   await page.locator('#verses .reader-verse[data-verse="1"]').waitFor({state:"visible"});
   await page.locator("#modernSearchButton").click();
   const input=page.locator("#modernSearchInput");
   await input.fill("Who was the Word with?");
   const hit=page.locator('.universal-qa-card[data-qa-id="utq:v91:JHN:1:1-2:jzv6"]');
   await hit.waitFor({state:"visible"});
   assert.equal(await hit.locator(":scope > summary.universal-qa-question").count(),1,
    "Question has a clear disclosure heading, not a misleading Scripture link");
   await hit.locator(":scope > summary").click();
   const answer=hit.locator(".universal-qa-answer");
   await answer.waitFor({state:"visible"});
   assert((await answer.innerText()).includes("The Word was with God."),
    "Unaltered published answer is readable when the Q&A disclosure opens");
   const ref=hit.locator(".universal-qa-ref").first();
   assert.match(await ref.innerText(),/Joh(?:n)? 1:1[–-]2/,
    "Exact source citation range remains attached to the answer");
   await ref.click();
   const inline=hit.locator(".discovery-inline-preview");
   await inline.waitFor({state:"visible"});
   await page.waitForFunction(()=>document.querySelectorAll(
    '[data-qa-id="utq:v91:JHN:1:1-2:jzv6"] .discovery-inline-text p').length===2);
   assert.match(await inline.innerText(),/1:1/);
   assert.match(await inline.innerText(),/1:2/);
   assert(!await inline.innerText().then(s=>s.includes("cannot be verified")),
    "Both verses render in the active translation");
   assert.deepEqual(await page.evaluate(()=>({book:state.book,chapter:state.chapter,
    verse:state.verse,edition:state.edition})),
    {book:"GEN",chapter:1,verse:1,edition:"KJV1769"},
    "Inline preview never navigates underlying Scripture");
   assert(await input.isVisible(),"Search remains open while preview is shown");
   assert.equal(await input.inputValue(),"Who was the Word with?");
   await hit.locator(".discovery-inline-heading .discovery-inline-close").click();
   assert.equal(await hit.locator(".discovery-inline-preview").count(),0);
   assert(await ref.evaluate(el=>document.activeElement===el),
    "Closing inline Scripture returns keyboard focus to the exact citation");
   await ref.click();
   await inline.locator("a.discovery-inline-book").waitFor({state:"visible"});
   assert.match(await inline.locator("a.discovery-inline-book").getAttribute("href"),
    /book=JHN.*chapter=1.*verse=1.*translation=KJV1769/,
    "Book navigation has the exact verified source and current translation");
   await inline.locator("a.discovery-inline-book").click();
   await page.waitForFunction(()=>state.book==="JHN"&&state.chapter===1&&state.verse===1&&
    !document.getElementById("sotwTrail")?.hidden);
   await page.locator('#verses .reader-verse[data-verse="1"]').waitFor({state:"visible"});
   assert.deepEqual(await page.evaluate(()=>({book:state.book,chapter:state.chapter,
    verse:state.verse,edition:state.edition})),
    {book:"JHN",chapter:1,verse:1,edition:"KJV1769"},
    "Book navigation preserves source and selected edition");
   await page.locator("#sotwTrailOpen").click();
   assert.equal(await input.inputValue(),"Who was the Word with?",
    "Return restores the original search query");
   await hit.waitFor({state:"visible"});
   await input.fill("Moses snake on stick");
   const snake=page.locator('.universal-qa-card[data-qa-id="utq:v91:2KI:18:4:ndxy"]');
   await snake.waitFor({state:"visible"});
   assert.equal(await page.locator(".universal-qa-section .universal-qa-card").first()
    .getAttribute("data-qa-id"),"utq:v91:2KI:18:4:ndxy",
    "Published bronze-serpent Q&A leads the natural-language query");
   await snake.locator(":scope > summary").click();
   const bronzeRef=snake.locator(".universal-qa-ref").first();
   assert.match(await bronzeRef.innerText(),/2 (?:Kin|Kings) 18:4/);
   await bronzeRef.click();
   const bronze=snake.locator(".discovery-inline-preview");
   await bronze.waitFor({state:"visible"});
   await page.waitForFunction(()=>!!document.querySelector(
    '[data-qa-id="utq:v91:2KI:18:4:ndxy"] .discovery-inline-text p'));
   assert.match(await bronze.innerText(),/18:4/);
   assert(await input.isVisible(),"Bronze-serpent citation remains in Search");
   await snake.locator(".discovery-inline-heading .discovery-inline-close").click();
   assert(await snake.isVisible(),"Closing preview retains the question");
   await page.locator(".universal-qa-section .discovery-link").click();
   const attribution=page.locator("#sotwTopicAttribution.is-open");
   await attribution.waitFor({state:"visible"});
   assert.equal(await attribution.locator("#universalSearchAttribution").count(),1,
    "Source dialog presents the actual, not duplicated, Q&A source entry");
   assert((await attribution.innerText()).includes("CC BY-SA 4.0"),
    "Published source license and provenance remain readable");
   await attribution.locator(".modal-close").click();
   assert.equal(await page.locator("#readerSourcesAttribution #universalSearchAttribution").count(),1,
    "Closing source dialog restores the original hamburger attribution entry");
   assert(await input.isVisible(),"Source inspection retains the search");
   // The search modal correctly shields the header. Close it before using
   // the independent hamburger source menu.
   await page.locator("#readerSearchModal .modal-close").click();
   await page.locator("#modernMoreButton").click();
   assert.equal(await page.locator("#readerSourcesAttribution #universalSearchAttribution").count(),1,
    "Published Q&A source is accessible from the source menu without duplication");
   assert.equal(await page.locator("#readerSourcesAttribution .more-resource").count(),8,
    "Existing six notices plus published Q&A and approved-name attribution remain together");
   assert.equal(await page.locator("#readerSourcesAttribution #approvedNameSourceAttribution").count(),1,
    "The approved-name source remains present exactly once");
   const img=page.locator("#readerMoreModal .reader-citation-identity img");
   assert.equal(await img.count(),1,"Owned reader mark remains on citation screen");
   await page.waitForFunction(()=>{const x=document.querySelector(
    "#readerMoreModal .reader-citation-identity img");return x?.complete&&x.naturalWidth>0;});
   await page.locator("#readerMoreModal .modal-close").click();
   assert(!requests.some(u=>u.includes("/historical-people-places/")),
    "Excluded historical dataset never requested");
   await page.goto(url+"?book=1CO&chapter=16&verse=10&translation=KJV1769",
    {waitUntil:"domcontentloaded"});
   const verse10=page.locator('#verses .reader-verse[data-verse="10"]');
   await verse10.waitFor({state:"visible"});await verse10.click();
   const studyQA=page.locator("#sotwVerseQuestions");
   await studyQA.waitFor({state:"visible"});
   assert.equal(await studyQA.locator(".universal-qa-card").count(),0,
    "Verse Q&A is opt-in, not injected into Scripture reading");
   await studyQA.locator("button.discovery-launch").click();
   const timothy=studyQA.locator('.universal-qa-card[data-qa-id="utq:v91:1CO:16:10-11:lt0q"]');
   await timothy.waitFor({state:"visible"});
   assert((await timothy.locator(":scope > summary").innerText())
    .includes("What did Paul command the church at Corinth"));
   await timothy.locator(":scope > summary").click();
   assert(await timothy.locator(".universal-qa-answer").isVisible());
   assert.match(await timothy.locator(".universal-qa-ref").first().innerText(),
    /1 (?:Cor|Corinthians) 16:10[–-]11/);
   assert.deepEqual(await page.evaluate(()=>({book:state.book,chapter:state.chapter,
    verse:modernStudyVerse,edition:state.edition})),
    {book:"1CO",chapter:16,verse:10,edition:"KJV1769"},
    "Opening study question never redirects selected Scripture");
   await studyQA.locator("button.discovery-launch").click();
   assert.equal(await studyQA.locator(".universal-qa-card").count(),0,
    "Closing study Q&A removes only the opt-in material");
   await page.locator("#studyClose").click();
   await page.locator("#modernSearchButton").click();
   await page.locator("#modernSearchInput").fill("Abarim");
   await page.waitForTimeout(1000);
   assert.equal(await page.locator(".discovery-hit").filter({hasText:/^ABARIM$/}).count(),0,
    "Unlinked ABARIM topic does not become a fabricated destination");
   assert.deepEqual(errors,[],"No browser errors for "+brand);
   await ctx.close();
  }
  console.log("PASS: both readers preserve exact published Q&A, shared Scripture preview, attribution, selected edition and return");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
