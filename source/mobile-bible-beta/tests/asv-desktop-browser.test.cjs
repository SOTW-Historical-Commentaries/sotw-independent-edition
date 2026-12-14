"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright-core");
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
try{for(const brand of ["mobile-bible-beta","mobile-bible-sotw"])for(const width of [390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390,serviceWorkers:"block"}),page=await ctx.newPage();page.setDefaultTimeout(50000);
 const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("http://127.0.0.1:8765/"+brand+"/?book=ROM&chapter=1&verse=2&translation=ASV",{waitUntil:"domcontentloaded"});
 await page.locator('#verses .reader-verse[data-verse="2"]').click();
 const launch=page.locator("#asvSourceEntry");await launch.waitFor({state:"visible"});await launch.click();
 if(width===390){await page.locator("#asvScanContent").waitFor({state:"visible"});assert.equal(await page.locator("#desktopAsvPane").count(),0);}
 else{
 const pane=page.locator("#desktopAsvPane");await pane.waitFor({state:"visible"});
 const r=await pane.boundingBox(),right=await page.locator('section[aria-label="Commentary comparison"]').boundingBox();assert(r.x+r.width<=right.x+2);assert(r.width/(r.width+right.width)>.68);
 assert(await page.locator("#modernStudyVerse").isVisible());assert.equal(await pane.getByRole("button",{name:/zoom|fit page/i}).count(),0);
 const meta=pane.locator(".asv-metadata");assert.equal(await meta.textContent(),"Page 157");
 await pane.getByRole("button",{name:"Next page ›",exact:true}).click();
 await page.waitForFunction(()=>state.book==="ROM"&&state.chapter===1&&state.verse===24&&document.querySelector("#desktopAsvPane .asv-metadata").textContent==="Page 158"&&!desktopAsv.busy);
 assert(await page.locator('#verses .asv-page-boundary').filter({hasText:"Page 158"}).isVisible());
 await pane.getByRole("button",{name:/Previous page/}).click();
 await page.waitForFunction(()=>state.verse===1&&document.querySelector("#desktopAsvPane .asv-metadata").textContent==="Page 157"&&!desktopAsv.busy);
 await page.evaluate(()=>{const n=readerView.querySelector('[data-verse="24"]');readerView.scrollTop+=n.getBoundingClientRect().top-readerView.getBoundingClientRect().top;});
 await page.waitForFunction(()=>document.querySelector("#desktopAsvPane .asv-metadata").textContent==="Page 158");
 await page.locator("#desktop-chapter").selectOption("3");await page.waitForFunction(()=>state.chapter===3&&state.bible?.chapter===3&&document.querySelector("#desktopAsvPane .asv-metadata").textContent==="Page 159");
 assert((await page.locator('#verses .asv-page-boundary').allTextContents()).some(t=>t.includes("Page 160")&&t.includes("verse 21 continues")));
 await pane.getByRole("button",{name:"Next page ›",exact:true}).click();await page.waitForFunction(()=>state.verse===21&&document.querySelector("#desktopAsvPane .asv-metadata").textContent==="Page 160"&&!desktopAsv.busy);
 await pane.getByRole("button",{name:"Close original ASV workspace"}).click();await pane.waitFor({state:"detached"});
 assert.equal(await page.locator('#verses .asv-page-boundary').count(),0);assert.deepEqual(await page.evaluate(()=>[state.book,state.chapter,state.verse,state.edition]),["ROM",3,21,"ASV1901"]);
 }
 assert.deepEqual(errors,[]);await ctx.close();
 }console.log("PASS: synchronized ASV page boundaries, continuation, both brands and mobile isolation");}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
