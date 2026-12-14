"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright-core");
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
try{for(const brand of ["mobile-bible-beta","mobile-bible-sotw"])for(const width of [390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:"block"}),page=await ctx.newPage();page.setDefaultTimeout(50000);
 const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("http://127.0.0.1:8765/"+brand+"/?book=GEN&chapter=1&verse=1&translation=BSB",{waitUntil:"domcontentloaded"});
 const footer=page.locator("#chapterFooter"),prev=footer.locator(".chapter-previous"),next=footer.locator(".chapter-next");
 await next.waitFor({state:"visible"});assert.equal(await footer.count(),1);assert.equal(await page.locator("#modernReaderHeader #chapterFooter, #verses #chapterFooter").count(),0);
 assert.equal(await prev.isVisible(),false);assert.equal(await next.getAttribute("aria-label"),"Next chapter: Genesis 2");
 await page.waitForFunction(()=>document.body.classList.contains("chapter-footer-visible")&&document.querySelector("#verses").getBoundingClientRect().bottom<=document.querySelector("#chapterFooter").getBoundingClientRect().top+2);
 const rect=await footer.boundingBox();assert(rect.height>=57&&rect.height<=59);assert(Math.abs(rect.y+rect.height-844)<2);const styles=await next.evaluate(e=>{const target=document.body.classList.contains('desktop-workspace')?document.getElementById('desktop-chapter'):document.getElementById('readerLocation');const a=getComputedStyle(e),b=getComputedStyle(target);return [[parseFloat(a.fontSize),a.fontWeight,a.fontFamily,a.color],[parseFloat(b.fontSize)*0.85,b.fontWeight,b.fontFamily,getComputedStyle(document.getElementById('chapterFooter')).color]]});assert(Math.abs(styles[0][0]-styles[1][0])<0.05);assert.deepEqual(styles[0].slice(1),styles[1].slice(1));const buttonRect=await next.boundingBox();assert(buttonRect.y-rect.y<=2);assert.equal(await next.locator('svg').evaluate(e=>getComputedStyle(e).width),'20px');
 await page.locator("#verses").evaluate(e=>e.scrollTop=200);assert(Math.abs((await footer.boundingBox()).y-rect.y)<2);
 await next.click();await page.waitForFunction(()=>state.book==="GEN"&&state.chapter===2&&state.bible?.chapter===2&&!document.querySelector(".chapter-previous").disabled);
 assert.equal(await prev.getAttribute("aria-label"),"Previous chapter: Genesis 1");assert.deepEqual(await page.evaluate(()=>[state.edition,state.verse,document.body.classList.contains("study-open")]),["BSB",1,false]);
 await prev.click();await page.waitForFunction(()=>state.book==="GEN"&&state.chapter===1&&state.bible?.chapter===1&&!document.querySelector(".chapter-next").disabled);
 await page.evaluate(async()=>{state.chapter=50;state.verse=1;document.getElementById("chapter").value="50";await loadChapter(true)});
 assert.equal(await next.getAttribute("aria-label"),"Next chapter: Exodus 1");
 await next.click();await page.waitForFunction(()=>state.book==="EXO"&&state.chapter===1&&state.bible?.book_code==="EXO"&&!document.querySelector(".chapter-previous").disabled);
 assert.equal(await prev.getAttribute("aria-label"),"Previous chapter: Genesis 50");assert.equal(await page.evaluate(()=>state.edition),"BSB");
 await page.locator('#verses .reader-verse[data-verse="1"]').click();await page.waitForFunction(()=>document.body.classList.contains("study-open"));
 if(width===390)assert.equal(await footer.isVisible(),false);
 await page.locator("#studyClose").click();await footer.waitFor({state:"visible"});
 assert.deepEqual(errors,[]);await ctx.close();
 }console.log("PASS: single muted compact pinned chapter footer, both brands and widths, book boundaries, translation, study isolation");}
 finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
