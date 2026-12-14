/* SOTW v0.17.3: historical Bible Topics only, BSB Word-by-Word protected. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const script=fs.readFileSync(path.join(root,'discovery-integrations.js'),'utf8');
const css=fs.readFileSync(path.join(root,'discovery-integrations.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const study=fs.readFileSync(path.join(root,'study-ux-repair.js'),'utf8');
const sandbox={};sandbox.globalThis=sandbox;
vm.runInNewContext(script,sandbox,{filename:'discovery-integrations.js',timeout:5000});
const core=sandbox.SOTWDiscoveryCore;
assert(core&&typeof core.rankTopics==='function');
const topics=[
 {id:'t2',title:'Aaron',verse_link_count:100},
 {id:'t1',title:'Aaronic Priesthood',verse_link_count:70},
 {id:'t3',title:'Atonement',verse_link_count:90},
 {id:'t4',title:'Annual Feasts',verse_link_count:8}
];
assert.deepEqual(Array.from(core.rankTopics(topics,'Aaron',3),x=>x.id),['t2','t1']);
assert.equal(core.rankTopics(topics,'a').length,0);
assert.equal(core.rankTopics([{id:'orphan',title:'ABARIM',verse_link_count:0}],'ABARIM').length,0,'Unmapped topic must not be navigable');

// Generic cross-source retrieval: the bridge applies to EVERY source-backed
// question and topic. These small records are synthetic test fixtures, not
// new historical index entries or asserted Bible references.
const qContext={};qContext.globalThis=qContext;
vm.createContext(qContext);
vm.runInContext(fs.readFileSync(path.join(root,'universal-search.js'),'utf8'),qContext);
const lexical=qContext.SOTWUniversalSearchCore;
assert(lexical&&typeof lexical.tokenMatch==='function');
assert(lexical.tokenMatch('brazen',new Set(['bronze']))>.7,
 'Original lexical synonyms are usable in either source direction');
const topicFixture=[
 {id:'NEUU:TOPIC:brazen_serpent',title:'BRAZEN SERPENT',
  shard:'topics/B.json',verse_link_count:3},
 {id:'FIXTURE:noah',title:'NOAH',shard:'topics/N.json',verse_link_count:4},
 {id:'FIXTURE:timothy',title:'TIMOTHY',shard:'topics/T.json',verse_link_count:4},
 {id:'FIXTURE:faith',title:'FAITH',shard:'topics/F.json',verse_link_count:4},
 {id:'FIXTURE:unrelated',title:'INCENSE OFFERINGS',shard:'topics/I.json',verse_link_count:4}
];
const qaFixture=[
 {row:['utq:v91:2KI:18:4:ndxy',
  'What were the people doing to the bronze serpent Moses had made?',
  'The people were burning incense to the bronze serpent.',[['2KI',18,4,0]]],score:49},
 {row:['utq:v91:GEN:6:9:test',
  'What kind of person was Noah?','Noah was righteous.',[['GEN',6,9,0]]],score:40},
 {row:['utq:v91:1CO:16:10:test',
  'What did Paul say about Timothy?','Timothy was working.',[['1CO',16,10,11]]],score:39},
 {row:['utq:v91:JAS:2:17:test',
  'What is faith by itself?','Faith without works is dead.',[['JAS',2,17,0]]],score:38}
];
const sources={
 '2KI':{schema:'sotw-topics-scripture-index/1.0.0',book_code:'2KI',
  verses:{'2KI.18.4':['NEUU:TOPIC:brazen_serpent','FIXTURE:unrelated']}},
 'GEN':{schema:'sotw-topics-scripture-index/1.0.0',book_code:'GEN',
  verses:{'GEN.6.9':['FIXTURE:noah']}},
 '1CO':{schema:'sotw-topics-scripture-index/1.0.0',book_code:'1CO',
  verses:{'1CO.16.10':['FIXTURE:timothy']}},
 'JAS':{schema:'sotw-topics-scripture-index/1.0.0',book_code:'JAS',
  verses:{'JAS.2.17':['FIXTURE:faith']}}
};
for(const [row,book,expected] of [
 [qaFixture[0],'2KI','NEUU:TOPIC:brazen_serpent'],
 [qaFixture[1],'GEN','FIXTURE:noah'],
 [qaFixture[2],'1CO','FIXTURE:timothy'],
 [qaFixture[3],'JAS','FIXTURE:faith']
]){
 const linked=Array.from(core.evidenceLinkedTopics(topicFixture,[row],
  {[book]:sources[book]},lexical),t=>t.id);
 assert.deepEqual(linked,[expected],book+' finds only a topic named in Q&A and citing the same verse');
}
assert.deepEqual(Array.from(core.evidenceLinkedTopics(topicFixture,[qaFixture[0]],
 {'2KI':{...sources['2KI'],book_code:'GEN'}},lexical),t=>t.id),[],
 'Unverified reverse-index identity does not produce topic hits');
assert.deepEqual(Array.from(core.evidenceLinkedTopics(topicFixture,[qaFixture[0]],
 {'2KI':{...sources['2KI'],verses:{'2KI.18.5':['NEUU:TOPIC:brazen_serpent']}}},lexical),t=>t.id),[],
 'A same-chapter different-verse historical topic is not linked');
assert.deepEqual(Array.from(core.evidenceLinkedTopics([
 {...topicFixture[0],verse_link_count:0}],[qaFixture[0]],sources,lexical),t=>t.id),[],
 'A topic without verified mapped verses cannot be retrieved');
assert.deepEqual(Array.from(core.evidenceLinkedTopics(topicFixture,
 [{row:[...qaFixture[0].row.slice(0,3),[]],score:49}],sources,lexical),t=>t.id),[],
 'Question text without an original Scripture citation cannot create a link');
assert.equal(core.rankTopics(topicFixture,'Moses snake on stick').length,0,
 'No hardcoded biblical event in literal topic matching');
assert.deepEqual(Array.from(core.rankTopics(topicFixture,'Moses snake on stick',8,
 core.evidenceLinkedTopics(topicFixture,[qaFixture[0]],sources,lexical)),t=>t.id),
 ['NEUU:TOPIC:brazen_serpent']);
assert.deepEqual(Array.from(core.rankTopics(topicFixture,'BRAZEN SERPENT',8,
 [topicFixture[0]]),t=>t.id),['NEUU:TOPIC:brazen_serpent'],
 'Cross-source match must not duplicate a literal source title');
assert.deepEqual(Array.from(core.requiredTopicBooks(qaFixture,3)),['2KI','GEN','1CO']);

assert.deepEqual(Array.from(core.rankTopics([{id:'mapped',title:'Aaron',verse_link_count:1},{id:'orphan',title:'Aaron',verse_link_count:0}],'Aaron'),x=>x.id),['mapped']);
const books=[{code:'GEN',name:'Genesis',chapterCount:50},{code:'EXO',name:'Exodus',chapterCount:40}];
assert.equal(core.parseScope('GEN.4.17',books)?.verse,17);
assert.equal(core.parseScope('EXO.7',books)?.hasVerse,false);
for(const key of ['GEN.0','GEN.90','UNKNOWN.1','EXO.2.0'])
 assert.equal(core.parseScope(key,books),null);
const idx={verses:{'GEN.4.17':['t2','t3'],'GEN.4.18':['t4']}};
assert.deepEqual(Array.from(core.verseTopicIds(idx,'GEN.4.17')),['t2','t3']);
assert.deepEqual(Array.from(core.verseTopicIds(idx,'GEN.4.19')),[]);
assert.equal(core.sourceHeading('.Esau forgives Jacob').title,'Esau forgives Jacob');
assert.equal(core.sourceHeading('1545:').title,'Other indexed passages');
assert.equal(core.sourceHeading('1545:').sourceLabel,'1545:');
for(const label of ['18:5-7,9;','5:8,16;6:18;']){
 assert.equal(core.sourceHeading(label).title,'Other indexed passages');
 assert.equal(core.sourceHeading(label).sourceLabel,label);
}
assert.equal(core.sourceHeading('The old man of Gibeah').title,'The old man of Gibeah');
assert.equal(core.sourceHeading('1.').title,'Other indexed passages');
assert.equal(core.sourceHeading('1.').sourceLabel,'1.');
assert.equal(core.sourceHeading('Intoxi').title,'Unclear historical index heading');
assert.equal(core.sourceHeading('Intoxi').sourceLabel,'Intoxi');
// High-priority divine-name integrity: verified contextual repairs only.
// These are original publisher captions with their mapped source witnesses.
const protectedHeadingCases=[
 [
  "NEUU:TOPIC:bereavement",
  "From Go",
  "From God",
  "Exodus 12:29"
 ],
 [
  "NEUU:TOPIC:church",
  "HOUSE OF THE LOR",
  "HOUSE OF THE LORD",
  "Exodus 23:19"
 ],
 [
  "NEUU:TOPIC:curiosity",
  "To see Go",
  "To see God",
  "Exodus 19:21,24"
 ],
 [
  "NEUU:TOPIC:deafness",
  "Inflicted by Go",
  "Inflicted by God",
  "Exodus 4:11"
 ],
 [
  "NEUU:TOPIC:decalogue",
  "Written by Go",
  "Written by God",
  "Exodus 24:12"
 ],
 [
  "NEUU:TOPIC:disease",
  "Healing of, from Go",
  "Healing of, from God",
  "Exodus 15:26"
 ],
 [
  "NEUU:TOPIC:dumb__deafness__mute_",
  "Stricken of Go",
  "Stricken of God",
  "Exodus 4:11"
 ],
 [
  "NEUU:TOPIC:firstborn",
  "Of man and beast, reserved to himself by Go",
  "Of man and beast, reserved to himself by God",
  "Exodus 13:2,12-16"
 ],
 [
  "NEUU:TOPIC:gospel",
  "THE DISPENSATION OF THE GRACE OF GO",
  "THE DISPENSATION OF THE GRACE OF GOD",
  "Ephesians 3:2"
 ],
 [
  "NEUU:TOPIC:heaven",
  "THE KINGDOM OF CHRIST AND OF GO",
  "THE KINGDOM OF CHRIST AND OF GOD",
  "Ephesians 5:5"
 ],
 [
  "NEUU:TOPIC:jealousy",
  "Attributed to Go",
  "Attributed to God",
  "Exodus 20:5"
 ],
 [
  "NEUU:TOPIC:love",
  "OF MAN FOR GO",
  "OF MAN FOR GOD",
  "Deuteronomy 6:5"
 ],
 [
  "NEUU:TOPIC:mocking",
  "The Ammonites mock Go",
  "The Ammonites mock God",
  "Ezekiel 25:3"
 ],
 [
  "NEUU:TOPIC:murmuring",
  "AGAINST GO",
  "AGAINST GOD",
  "Exodus 16:8,12"
 ],
 [
  "NEUU:TOPIC:vision",
  "Of the glory of Go",
  "Of the glory of God",
  "Exodus 24:9-11"
 ],
 [
  "NEUU:TOPIC:vision",
  "Of the manifestation of the glory of Go",
  "Of the manifestation of the glory of God",
  "Exodus 24:10,17"
 ],
 [
  "NEUU:TOPIC:voice",
  "OF GO",
  "OF GOD",
  "John 5:37"
 ]
];
for(const [topicId,raw,expected,anchor] of protectedHeadingCases){
 const approved=core.sourceHeading(raw,{topicId,source:'NAV',mappedReferences:[anchor]});
 assert.equal(approved.title,expected,'Protected divine name must be complete in reader');
 assert.equal(approved.sourceLabel,raw,'Keep the literal historical source label');
 assert.equal(approved.verifiedSacredName,true);
 const topic={id:topicId,references:[{raw:anchor,status:'mapped',verse_ids:['EXO.20.5']}],
  aspects:[{label:raw,source:'NAV',references:[anchor]}]};
 assert.equal(core.readerSections(topic)[0]?.title,expected,'Reader shows verified sacred caption');
 assert.equal(core.sourceHeading(raw,{topicId,source:'NAV',mappedReferences:[]}).title,
  'Unclear historical index heading','Missing citation must not silently repair');
 assert.equal(core.sourceHeading(raw,{topicId,source:'AI_ONLY',mappedReferences:[anchor]}).title,
  'Unclear historical index heading','Unverified source must not silently repair');
}
for(const unverified of ['Attributed to Go','The Lor','Jesus Chri','Lord Jesu','the Holy Spiri']){
 assert.equal(core.sourceHeading(unverified).title,'Unclear historical index heading',
  'Incomplete divine name must be excluded pending verification: '+unverified);
 assert.equal(core.isMeaningfulSection({title:unverified}),false);
}
for(const complete of ['Attributed to God','The Lord','Jesus Christ','The Holy Spirit']){
 assert.equal(core.sourceHeading(complete).title,complete,'Complete sacred name must remain intact');
}
assert.equal(core.sourceHeading('To go and serve').title,'To go and serve',
 'Ordinary motion verb must not be silently rewritten');

const sampleTopic={references:[
 {raw:'Genesis 33:4,11',status:'mapped',verse_ids:['GEN.33.4','GEN.33.11']},
 {raw:'Genesis 45:5-15',status:'mapped',verse_ids:['GEN.45.5','GEN.45.6']},
 {raw:'Unknown 1',status:'unresolved',verse_ids:[]}],
 aspects:[
 {label:'.Esau forgives Jacob',references:['Genesis 33:4,11']},
 {label:'.Joseph forgives his brothers',references:['Genesis 45:5-15']},
 {label:'1545:',references:['Genesis 33:4,11']},
 {label:'.SeeENEMY',references:[]},
 {label:'Broken',references:['Unknown 1']}]
};
const sections=Array.from(core.topicSections(sampleTopic));
assert.equal(sections.length,3);
assert.equal(sections[0].title,'Esau forgives Jacob');
assert.equal(sections[0].references[0].raw,'Genesis 33:4,11');
assert.equal(sections[0].references[0].scopes.length,2,
 'One source citation may contain multiple verses and must remain one reference row');
assert.equal(sections[1].title,'Joseph forgives his brothers');
assert.equal(sections[2].title,'Other indexed passages');
assert.deepEqual(Array.from(core.readerSections(sampleTopic),x=>x.title),
 ['Esau forgives Jacob','Joseph forgives his brothers'],
 'Only meaningful historical captions are shown in the reader');
assert.equal(core.isAmbiguousSection({title:'Re'}),true);
assert.equal(core.isAmbiguousSection({title:'Ma'}),true);
assert.equal(core.isAmbiguousSection({title:'property'}),true);
assert.equal(core.isAmbiguousSection({title:'Faith of'}),true);
assert.equal(core.isAmbiguousSection({title:'of Tob'}),false);
assert.equal(core.isAmbiguousSection({title:'His message to the king of the Ammonites'}),false);
assert.equal(core.isAmbiguousSection({title:'General references'}),true);
assert.equal(core.isMeaningfulSection({title:'General scriptures concerning'}),false);
assert.equal(core.isMeaningfulSection({title:'Miscellaneous references'}),false);
assert.equal(core.isMeaningfulSection({title:'Attributed to God'}),true);
assert(script.includes('function renderCollapsibleReferences('));
assert(script.includes("el('details','discovery-subtopic-references')"));
assert(script.includes('renderCollapsibleReferences(sectionBox,section,referenceButton)'));
assert(!script.includes("'Other indexed references ('"),'Reader does not expose a low-value fragment drawer');
assert.equal(core.isMeaningfulSection({title:'of Tob'}),true);
assert.equal(core.isMeaningfulSection({title:'His message to the king of the Ammonites'}),true);
assert.equal(core.isMeaningfulSection({title:'Faith of'}),false);
for(const label of ['Unknown','Uncategorized','Uncategorized / Unknown','AI only derived','AI-derived','Only AI']){
 assert.equal(core.isReaderLabel(label),false,'Suppress unsupported public heading '+label);
}
assert.equal(core.isReaderLabel('Against Joseph by Potiphar’s wife'),true);
assert.equal(core.isReaderTopic({title:'Uncategorized',sources:['NAV']}),false);
assert.equal(core.isReaderTopic({title:'Faith',sources:['AI_ONLY']}),false,
 'Only verified original Nave/Torrey source entries should be visible');
assert.deepEqual(Array.from(core.orderVerseTopics([
 {title:'GENTILES',sources:['NAV'],verse_link_count:440},
 {title:'TRINITY',sources:['NAV'],verse_link_count:85},
 {title:'CHRIST, THE PROPHET',sources:['TOR'],verse_link_count:85},
 {title:'UNKNOWN',sources:['NAV'],verse_link_count:1},
 {title:'STRIFE',sources:['NAV'],verse_link_count:173}
]),x=>x.title),['CHRIST, THE PROPHET','TRINITY','STRIFE','GENTILES'],
 'Verse topics use published breadth as a focus proxy, never source alphabetical order');
const reordered=core.readerSections({references:sampleTopic.references,aspects:[
 {label:'General scriptures concerning',references:['Genesis 33:4,11'],source:'NAV'},
 {label:'Specific context',references:['Genesis 45:5-15'],source:'NAV'},
 {label:'Unknown',references:['Genesis 33:4,11'],source:'NAV'},
 {label:'AI only derived',references:['Genesis 45:5-15'],source:'AI_ONLY'},
 {label:'Uncategorized',references:['Genesis 33:4,11'],source:'NAV'}
]});
assert.deepEqual(Array.from(reordered,x=>x.title),['Specific context'],
 'Show source-labeled context and exclude generic, unknown and AI-only sections');
assert.equal(core.readerTopicTitle('ACCUSATION, FALSE'),'False Accusation');
assert.equal(core.readerSectionTitle({title:'General scriptures concerning'}),'General references');
assert.equal(core.readerSectionTitle({title:'Other indexed passages'}),'Other references');
assert.equal(core.readerSectionTitle({title:'Against Joseph by Potiphar’s wife'}),
 'Against Joseph by Potiphar’s wife');
assert(script.includes("'Show '+remaining+' more '"),'Expansion must identify only the hidden passage count');
assert(!script.includes("Indexed citation: "),'Raw index jargon must not appear to readers');
assert(script.includes("link.setAttribute('aria-label','Open '+label+' in Bible')")&&
 script.includes("trigger.dataset.rawCitation=ref.raw")&&
 script.includes("link.href=location.pathname+"),
 'Complete source reference retains its raw citation and a verified Bible destination');

assert(!script.includes('accepted-source.json')&&!script.includes('ACCEPTED='),
 'People/Places/Events directory must not be loaded by the public reader');
assert(!script.includes('rankEntities')&&!script.includes('showEntity('));
assert(!script.includes('sourceJson(BSB+')&&!script.includes('discovery-bsb'),
 'Redundant source-language order panel must be absent');
assert(!css.includes('.discovery-word-grid')&&!css.includes('.discovery-original-body'));
assert(script.includes("'Bible Topics'")&&script.includes("'Explore topics ›'")&&script.includes('sourceHeading('));
assert(css.includes('border:0;border-radius:11px;background:transparent'),'Topics launcher should not have nested border');
assert(script.includes("const group=el('details','discovery-topic-group discovery-verse-topic')")&&
 script.includes('host.append(group);resetTopicDisclosure(group);'),
 'Historical topic headings use initially closed native disclosures');
assert(!script.includes("expandList(verseBody,titles,(parent,t)=>button(parent,t.title,()=>showTopic(t)"),'No extra topic selection layer');
assert(script.includes("reverseIndex(book)"));
assert(script.includes('trigger.dataset.rawCitation=ref.raw')&&script.includes('citationLabel(ref,targets)')&&script.includes('expandList('),
 'Exact source citation is retained alongside progressive verified Scripture references');
assert(script.includes("'discovery-citation jacob-passage-link discovery-inline-book'")&&script.includes('panel.append(link)'),
 'Topic citation provides a verified Bible link inside the shared inline preview');
assert(script.includes("topicsButton.setAttribute('aria-expanded','false')")&&
 script.includes("topicsButton.setAttribute('aria-expanded','true')")&&
 script.includes("if(!verseBody.hidden){closeVerseTopics();return;}"),
 'Related Bible Topics must be a real two-way accessible disclosure');
assert(script.includes('const topicContext=createContextNavigation(')&&script.includes('closeCategory:closeVerseTopics')&&
 script.includes("rootCloseAria='Close all topics'"),
 'Long Topics sections use the shared accessible Close Topics navigation footer');
assert(css.includes(".discovery-study .discovery-section-title")&&
 css.includes(".discovery-study .discovery-verse-topic>.discovery-topic-summary")&&
 css.includes(".discovery-study .discovery-citation"),
 'Mobile subsection, topic and verse references must have separate typography');
assert(!script.includes('innerHTML=ref.raw')&&!script.includes('insertAdjacentHTML(')&&
 script.includes("trigger.dataset.rawCitation=ref.raw")&&
 script.includes("link.innerHTML='<svg"),
 'Source citations are text, and the sole HTML insertion is a fixed local icon');
assert(!script.includes('eval('));
assert(html.includes("const moreModal=modalLayer('readerMoreModal','Reader Menu')"), 'Approved Reader Menu title');
assert(!html.includes("sourcesHeading.textContent='Explore Our Resources'"), 'No redundant resource heading');
assert(html.includes("readerInfoBack.addEventListener"), 'Internal information navigation retains Back control');
assert(html.includes('discovery-integrations.js?v=20261128-lexclear1'));
assert(html.includes('reader-return.js?v=20261128-finalnav1'),'Reader must load return navigation');
assert(html.includes('study-ux-repair.js?v=20261129-wordlinkparity1'),'Reader must load current Strong’s repair');
assert(html.includes('m.counts?.chapters'),'Exodus-style manifests must be accepted with verified chapter counts');
assert(study.includes('canonicalStrongsEntryKey(id)'),'Padded BSB Strong’s IDs must resolve to canonical dictionary keys');
assert(html.includes('discovery-integrations.css?v=20261128-spacing1'));
assert(sw.includes("PREFIX='sotw-mobile-bible-beta-shell-'")&&sw.includes("CACHE=PREFIX+'v0260'"));
assert(sw.includes('./reader-return.js'),'PWA must precache the return script');
assert(sw.includes('./jacob-search.js'),'PWA must precache published Jacob search');
assert(html.includes('jacob-search.js?v=20261124-jacobsearch6'));
assert(sw.includes('./discovery-integrations.js')&&sw.includes('./discovery-integrations.css'));
assert(study.includes('renderBsbWordByWord')&&study.includes("if(state.edition==='BSB')"),
 'Full publisher-aligned BSB Word-by-Word must remain intact');
console.log('PASS: topic-only adapter, compact mapped citations, old directory and original-order panel removed, BSB unchanged');

const reviewed={id:'NEUU:TOPIC:xml-nav-k-p64.3',references:[{raw:'3Jo 1:9,10',status:'mapped',verse_ids:['3JN.1.9','3JN.1.10'],scopes:[{type:'verse',id:'3JN.1.9'},{type:'verse',id:'3JN.1.10'}]}],aspects:[{label:'FIGURATIVE',source:'NAV',source_key:['nave','k-p64.3','k-p67'],display_path:['KEY','FIGURATIVE'],references:['3Jo 1:9,10']}]};
assert.equal(core.readerSections(reviewed)[0].title,'FIGURATIVE');
assert.equal(core.readerSections(reviewed)[0].references[0].raw,'3Jo 1:9,10');
assert.deepEqual(Array.from(core.readerSections(reviewed)[0].references[0].scopes),['3JN.1.9','3JN.1.10']);
assert.equal(core.rankTopics([{id:'alias',title:'ABLUTION',search_aliases:['PURIFICATION'],verse_link_count:89}],'purification')[0].id,'alias');

// UI-only grouping and heading cleanup preserve source records.
{const c=core; const rows=[{id:'nav',title:'SIN',sources:['NAV'],verse_link_count:2},{id:'tor',title:'Sin',sources:['TOR'],verse_link_count:3}];const grouped=c.groupVerseTopics(rows);assert.equal(grouped.length,1);assert.equal(grouped[0].members.map(t=>t.id).join(','),'nav,tor');assert.equal(c.displaySectionPath(['SIN','MISCELLANY OF MINOR SUB-TOPICS','3. Murder']),'Murder');assert.equal(c.displaySectionPath(['SIN','Consequences','Defiles']),'Consequences › Defiles');}
