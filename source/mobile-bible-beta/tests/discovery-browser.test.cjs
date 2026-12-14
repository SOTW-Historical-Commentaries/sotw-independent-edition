/* Headless Chromium (iPhone-width) for v0.17.3 topic-only UI and BSB. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},
   deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(45000);
  const errors=[],requests=[];
  page.on('pageerror',error=>errors.push(String(error?.stack||error)));
  page.on('request',request=>requests.push(request.url()));
  // The real topic contract is tested separately. This fixture isolates the
  // verse backlink interaction from intermittent remote index latency.
  await page.route('**/data/topics/nave-torrey/reader/v1/index/by-scripture/GEN.json',route=>route.fulfill({
   status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
   body:JSON.stringify({schema:'sotw-topics-scripture-index/1.0.0',book_code:'GEN',
    verses:{'GEN.1.1':['NEUU:TOPIC:xml-tor-c-p1596.3']}})
  }));
  const sourceRoot='**/data/topics/nave-torrey/reader/v1/';
  const fixtureRefs=Array.from({length:18},(_,i)=>({raw:i===0?'Exodus 23:4':'Genesis 1:'+(i+1),status:'mapped',verse_ids:[i===0?'EXO.23.4':'GEN.1.'+(i+1)]}));
  await page.route(sourceRoot+'index/topics.json',route=>route.fulfill({json:{schema:'sotw-topics-search-index/1.0.0',topics:[{id:'fixture-forgiveness',title:'Forgiveness',shard:'topics/fixture.json',verse_link_count:18},{id:'fixture-jesus',title:'Jesus',shard:'topics/fixture.json',verse_link_count:1},{id:'NEUU:TOPIC:xml-tor-c-p1596.3',title:'Creation',shard:'topics/fixture.json',verse_link_count:75}]}}));
  await page.route(sourceRoot+'topics/fixture.json',route=>route.fulfill({json:{schema:'sotw-topics-neuu-shard/1.0.0',topics:['fixture-forgiveness','fixture-jesus','NEUU:TOPIC:xml-tor-c-p1596.3'].map(id=>({id,references:fixtureRefs,aspects:[{label:'OF ENEMIES',source:'NAV',references:fixtureRefs.map(r=>r.raw)}]}))}}));
  await page.goto('http://127.0.0.1:8765/mobile-bible-beta/?book=GEN&chapter=1&verse=1&translation=BSB',
   {waitUntil:'domcontentloaded'});
  await page.locator('#modernSearchButton').waitFor({state:'visible'});
  await page.locator('#modernSearchButton').click();
  let input=page.locator('#modernSearchInput');
  await input.fill('Forgiveness');
  await page.locator('.discovery-hit').first().waitFor({state:'visible',timeout:45000});
  const searchText=await page.locator('#modernSearchResults').innerText();
  assert.match(searchText,/Bible Topics/i);
  assert(!/People, Places & Events|Accepted People/i.test(searchText));
  await page.locator('.discovery-hit').first().click();
  await page.locator('#sotwDiscoveryDetail.is-open').waitFor({state:'visible'});
  await page.locator('.discovery-subtopic-references').first().waitFor({state:'visible',timeout:45000});
  assert.match(await page.locator('#sotwDiscoveryDetail .discovery-heading').first().innerText(),/Forgiveness/i);
  const group=page.locator('#sotwDiscoveryDetail .discovery-subtopic-references').first();
  assert.match(await group.locator('summary').innerText(),/OF ENEMIES/i);
  assert.equal(await group.getAttribute('open'),null);
  await group.locator('summary').click();
  await group.locator('.discovery-inline-trigger').first().waitFor({state:'visible'});
  assert.equal(await group.locator('.discovery-inline-trigger').count(),18,'All 18 mapped citations remain available');
  assert.match(await group.locator('.discovery-inline-trigger').first().getAttribute('data-raw-citation'),/Exodus 23:4/);
  const allText=await page.locator('#sotwDiscoveryDetail').innerText();
  assert(!/Person ·|Evidence gate:|Additional references are preserved/i.test(allText));
  await page.locator('#sotwDiscoveryDetail .modal-close').click();
  await page.locator('#modernSearchButton').click();
  input=page.locator('#modernSearchInput');
  await input.fill('Jesus');
  await page.locator('.discovery-hit').first().waitFor({state:'visible',timeout:45000});
  assert(!/PEOPLE, PLACES & EVENTS|· person|· place|· event/i.test(
   await page.locator('#modernSearchResults').innerText()));
  await input.fill('Genesis 1:1');
  await page.locator('#modernSearchResults .search-hit').first().click();
  await page.locator('#verses [data-verse="1"]').first().waitFor({state:'visible',timeout:45000});
  await page.waitForTimeout(350);
  await page.locator('#verses [data-verse="1"]').first().click();
  assert.equal(await page.locator('.discovery-bsb').count(),0,
   'Redundant BSB original-language order panel must be absent');
  assert.equal(await page.locator('.discovery-study .discovery-launch').count(),2,
   'Study retains Related Bible Topics plus opt-in source-linked Bible Questions');
  assert.match(await page.locator('.discovery-study').first().locator('.discovery-launch').innerText(),/Bible Topics/i);
  assert.match(await page.locator('#sotwVerseQuestions .discovery-launch').innerText(),/Bible Questions/i);
  // Word-by-Word remains the single full original-language study for BSB.
  await page.locator('#originalLanguageEntry').waitFor({state:'visible'});
  await page.locator('#originalLanguageEntry').click();
  await page.locator('#studyOverlay.is-open .word-sequence-card').first().waitFor({state:'visible',timeout:45000});
  const rows=page.locator('#studyOverlay .word-sequence-card');
  assert.equal(await rows.count(),7);
  assert.match(await rows.nth(0).innerText(),/In the beginning/);
  assert.match(await rows.nth(0).innerText(),/H7225/);
  assert.match(await rows.nth(1).innerText(),/God/);
  assert.match(await rows.nth(2).innerText(),/Not separately translated/);
  assert.equal(await page.locator('#studyOverlay .word-sequence-plain').count(),0);
  await page.locator('#studyOverlayBack').click();
  await page.locator('.discovery-study').first().locator('.discovery-launch').click();
  await page.locator('.discovery-study').first()
   .locator('.discovery-verse-topic > summary').first().waitFor({state:'visible',timeout:45000});
  const topicGroups=page.locator('#sotwVerseTopicsBody .discovery-verse-topic');
  assert.equal(await topicGroups.evaluateAll(groups=>groups.filter(group=>group.open).length),0,
   'All related-topic choices must start collapsed on first opening');
  await topicGroups.first().locator(':scope > summary').click();
  assert.equal(await topicGroups.first().getAttribute('open'),'',
   'Readers can choose their own first topic to expand');
  await topicGroups.first().locator(':scope > summary').click();
  assert.equal(await page.locator('.discovery-study').first()
   .locator('.discovery-verse-heading').count(),0,
   'The launcher already names Topics; do not duplicate a heading');
  assert(!/Indexed citation:/.test(await page.locator('.discovery-study').first()
   .locator('.discovery-verse-body').innerText()),
   'No technical citation labels in the reader');
  assert(!/People, places & events|Chapter-level context/.test(
   await page.locator('.discovery-study').first().locator('.discovery-verse-body').innerText()));
  // Regression: the owner's screenshot verse remains fully aligned to BSB
  // English-order glosses, without a second language-order panel.
  await page.goto('http://127.0.0.1:8765/mobile-bible-beta/?book=MAT&chapter=5&verse=18&translation=BSB',
   {waitUntil:'domcontentloaded'});
  await page.locator('#verses [data-verse="18"]').waitFor({state:'visible',timeout:45000});
  await page.waitForTimeout(350);
  await page.locator('#verses [data-verse="18"]').click();
  assert.equal(await page.locator('.discovery-bsb').count(),0);
  await page.locator('#originalLanguageEntry').waitFor({state:'visible'});
  await page.locator('#originalLanguageEntry').click();
  await page.locator('#studyOverlay.is-open .word-sequence-card').first().waitFor({state:'visible',timeout:45000});
  const greek=page.locator('#studyOverlay .word-sequence-card');
  assert.equal(await greek.count(),27);
  assert.match(await greek.nth(0).innerText(),/For/);
  assert.match(await greek.nth(0).innerText(),/G1063/);
  assert.match(await greek.nth(1).innerText(),/I tell/);
  assert.match(await greek.nth(2).innerText(),/you/);
  assert.match(await greek.nth(3).innerText(),/truly/);
  await page.locator('#studyOverlayBack').click();
  await page.locator('#studyClose').click();
  await page.locator('#modernMoreButton').click();
  await page.locator('#readerMoreModal.is-open').waitFor({state:'visible'});
  assert.match(await page.locator('#readerMoreModal .modal-head').innerText(),/Reader Menu/i);
  assert.equal(await page.locator('#readerMoreModal').getByText('Explore Our Resources',{exact:true}).count(),0);
  assert.equal(await page.locator('#readerMoreModal').getByText('Explore the Scripture Study Library',{exact:true}).count(),0);
  assert(!requests.some(u=>u.includes('/people-time-place/accepted/')),
   'Reader must never request the retired people/place directory');
  assert.deepEqual(errors,[],'No uncaught browser JavaScript errors');
  console.log('PASS topic-only search, compact source sections, no people/place requests, BSB Word-by-Word, Reader Menu');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
