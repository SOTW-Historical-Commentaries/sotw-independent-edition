/* Shared outline reader. Source labels and ranges are reproduced as printed.
 * No Scripture, study-tool, or translation data is duplicated. */
(()=>{
"use strict";
const edition=document.getElementById("readerEdition"), pane=document.getElementById("verses");
if(!edition||!pane||document.getElementById("sotwOutlineToggle"))return;
const root=new URL("../api/outlines/v1/",location.href);
const key="sotw.independent.reader.outline.v1";
let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
let active=false,busy=false,catalog=null,bookData=null,bookCode=null,readAnchor=null,generation=0,scrollTimer=0;
let expanded=new Set(), children=new Map(), byId=new Map(), lastFocus=null;
const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const toggle=node("button","outline-toggle");toggle.id="sotwOutlineToggle";toggle.type="button";toggle.setAttribute("aria-controls","sotwOutlinePane");edition.before(toggle);
function syncToggle(isOutline){
 const label=isOutline?"Return to Scripture":"Show book outline";
 toggle.setAttribute("aria-label",label);toggle.setAttribute("title",label);toggle.setAttribute("aria-pressed",String(isOutline));
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 for(const [name,value] of Object.entries({viewBox:"0 0 24 24",width:"23",height:"23",fill:"none",stroke:"currentColor","stroke-width":"1.85","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",focusable:"false"}))svg.setAttribute(name,value);
 const paths=isOutline?["M12 7v14","M3 4h3a6 6 0 0 1 6 3 6 6 0 0 1 6-3h3v14h-3a6 6 0 0 0-6 3 6 6 0 0 0-6-3H3z"]:["M9 3h6v5H9z","M3 16h6v5H3z","M15 16h6v5h-6z","M12 8v4M6 16v-4h12v4"];
 for(const d of paths){const p=document.createElementNS(ns,"path");p.setAttribute("d",d);svg.append(p)}toggle.replaceChildren(svg);
}
syncToggle(false);
const style=node("style");style.textContent=
".mobile-beta #modernReaderHeader #sotwOutlineToggle{display:inline-flex;align-items:center;justify-content:center;flex:0 0 44px;width:44px;min-width:44px;max-width:44px;height:44px;min-height:44px;border:0!important;border-radius:9px;background:transparent!important;box-shadow:none!important;color:#d8e7ec!important;padding:0;cursor:pointer}"+
"body.mobile-beta.beta-light #modernReaderHeader #sotwOutlineToggle{color:#234653!important}"+
".mobile-beta #sotwOutlineToggle svg{display:block;flex:none;pointer-events:none}"+
".mobile-beta #modernReaderHeader #sotwOutlineToggle:active{background:rgba(132,176,190,.16)!important}"+
".mobile-beta #modernReaderHeader .location-actions{display:flex;align-items:center}"+
"body.mobile-beta #verses .reader-paragraph{font-size:clamp(20px,calc(4.85vw + 1px),23px)!important;-webkit-text-stroke:0.30px currentColor}"+
"body.mobile-beta #verses .reader-verse .number{font-size:14px!important;vertical-align:baseline!important;position:relative;top:-0.28em}"+
"@media(min-width:1100px) and (pointer:fine){body.mobile-beta #verses .reader-paragraph{font-size:21px!important}}"+
".mobile-beta #sotwOutlinePane{position:fixed;z-index:45;box-sizing:border-box;background:#11181f;color:#e0e6eb;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:16px 16px calc(24px + env(safe-area-inset-bottom));font:18px/1.5 'M PLUS 1p',system-ui,sans-serif;scrollbar-width:thin}"+
".mobile-beta.beta-light #sotwOutlinePane{background:#fff;color:#263c45}"+
"#sotwOutlinePane[hidden]{display:none!important}"+
"body.outline-mode #verses{visibility:hidden!important}body.outline-mode #chapterFooter{visibility:hidden!important}"+
"body.outline-mode #desktopStudyEmpty{visibility:hidden!important}"+
"#sotwOutlinePane .outline-top{margin:0 0 14px}"+
"#sotwOutlinePane .outline-title{font-size:24px;font-weight:700;margin:0}"+
"#sotwOutlinePane .outline-message{font-size:15px;color:inherit;opacity:.85;margin:0 0 12px}"+
"#sotwOutlinePane .outline-message:empty{display:none}"+
"#sotwOutlinePane .outline-row{position:relative;display:flex;align-items:flex-start;gap:2px;padding:3px 0 3px var(--outline-indent,0px);--tree-line:rgba(159,188,199,.68)}"+
".beta-light #sotwOutlinePane .outline-row{--tree-line:rgba(61,102,118,.60)}"+
"#sotwOutlinePane .outline-row[data-depth='0']:not(:first-child){margin-top:14px}"+
"#sotwOutlinePane .outline-rail{position:absolute;top:0;bottom:0;width:20px;border-left:2px solid var(--tree-line);pointer-events:none}"+
"#sotwOutlinePane .outline-elbow{position:absolute;top:0;width:20px;height:100%;border-left:2px solid var(--tree-line);pointer-events:none}"+
"#sotwOutlinePane .outline-elbow.last{height:27px}"+
"#sotwOutlinePane .outline-elbow:after{content:'';position:absolute;left:0;top:25px;width:20px;border-top:2px solid var(--tree-line)}"+
"#sotwOutlinePane .outline-row.has-children .outline-elbow:after{width:12px}"+
"#sotwOutlinePane button{color:inherit;background:transparent;border:0;border-radius:3px;font:inherit;cursor:pointer}"+
"#sotwOutlinePane .outline-disclosure{width:44px;min-width:44px;height:46px;min-height:46px;font-size:28px;line-height:1;font-weight:600;color:#9cbfcb;padding:0;display:grid;place-items:center}"+
"#sotwOutlinePane .outline-disclosure svg{display:block;pointer-events:none}"+
".beta-light #sotwOutlinePane .outline-disclosure{color:#397489}"+
"#sotwOutlinePane .outline-disclosure:disabled{visibility:hidden}"+
"#sotwOutlinePane .outline-link{flex:1;min-width:0;text-align:left;min-height:46px;padding:6px 2px 10px;overflow-wrap:anywhere;font-family:inherit;font-size:18px;line-height:1.45}"+
"#sotwOutlinePane .outline-link strong{display:block;font-size:15px;font-weight:400}"+
"#sotwOutlinePane .outline-row[data-depth='0'] .outline-link strong{font-size:21px;font-weight:700}"+
"#sotwOutlinePane .outline-row[data-depth='1'] .outline-link strong{font-size:19px;font-weight:650}"+
"#sotwOutlinePane .outline-row[data-depth='2'] .outline-link strong{font-size:17px;font-weight:600}"+
"#sotwOutlinePane .outline-row[data-depth='3'] .outline-link strong{font-size:16px;font-weight:500}"+
"#sotwOutlinePane .outline-link span{display:block;font-size:14px;color:#a9c0c9;margin-top:3px}"+
"#sotwOutlinePane .outline-row[data-depth='0'] .outline-link span,#sotwOutlinePane .outline-row[data-depth='1'] .outline-link span{font-size:15px}"+
".beta-light #sotwOutlinePane .outline-link span{color:#496d7b}"+
"#sotwOutlinePane button:focus-visible,#sotwOutlinePane select:focus-visible,#sotwOutlineToggle:focus-visible{outline:2px solid #82b5c5;outline-offset:2px}"+
"#sotwOutlinePane .outline-link:disabled{opacity:.65;cursor:default}";
document.head.append(style);
const panel=node("section");panel.id="sotwOutlinePane";panel.hidden=true;panel.setAttribute("aria-label","Bible book outline");document.body.append(panel);
const top=node("div","outline-top"), title=node("h2","outline-title","Book outline");top.append(title);
const msg=node("p","outline-message");msg.setAttribute("role","status");const list=node("div","outline-list");panel.append(top,msg,list);
function fit(){if(!active)return;const r=pane.getBoundingClientRect();const desktop=document.body.classList.contains("desktop-workspace");const bottom=desktop?Math.min(innerHeight,r.bottom):innerHeight;Object.assign(panel.style,{left:Math.max(0,r.left)+"px",top:Math.max(0,r.top)+"px",width:Math.max(0,Math.min(r.width,innerWidth-r.left))+"px",height:Math.max(0,bottom-Math.max(0,r.top))+"px"});}
function persist(){if(!bookCode)return;saved.book=bookCode;saved.books=saved.books||{};saved.books[bookCode]={expanded:[...expanded],scroll:panel.scrollTop};try{localStorage.setItem(key,JSON.stringify(saved))}catch{}}
panel.addEventListener("scroll",()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(active&&bookData)persist()},120)},{passive:true});
function readKey(){return state.book+"."+state.chapter+"."+state.verse+"."+state.edition}
function hideStudy(){modernStudyVerse=0;betaCloseSheet();pane.querySelectorAll(".is-studying").forEach(el=>el.classList.remove("is-studying"))}
function controls(inert){/* Keep ordinary Scripture selectors available; they exit outline before navigating. */}
function close(restore=true,focus=true){if(!active)return;if(bookData)persist();clearTimeout(scrollTimer);++generation;active=false;panel.hidden=true;pane.inert=false;controls(false);document.body.classList.remove("outline-mode");syncToggle(false);if(restore&&readAnchor?.key===readKey())pane.scrollTop=readAnchor.scroll;if(focus)toggle.focus({preventScroll:true});}
async function json(url){const response=await fetch(url,{cache:"no-cache"});if(!response.ok)throw Error("HTTP "+response.status);return response.json()}
function parseId(id){const m=/^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(id||"");if(!m)return null;return {book:m[1],chapter:Number(m[2]),verse:Number(m[3])}}
function rank(p){return p.chapter*1000+p.verse}
function visible(){const out=[];function visit(parent){for(const item of children.get(parent)||[]){out.push(item);if(expanded.has(item.id))visit(item.id)}}visit(null);return out}
function render(){const scroll=panel.scrollTop;list.replaceChildren();for(const item of visible()){
 const row=node("div","outline-row");row.dataset.depth=String(item.depth);row.style.setProperty("--outline-indent",item.depth*20+"px");
 const has=!!children.get(item.id)?.length;if(has)row.classList.add("has-children");
 const isLast=x=>children.get(x.parent_id)?.at(-1)?.id===x.id;
 if(item.depth>0){const elbow=node("i","outline-elbow"+(isLast(item)?" last":""));elbow.setAttribute("aria-hidden","true");elbow.style.left=((item.depth-1)*20+22)+"px";row.append(elbow);let ancestor=byId.get(item.parent_id);while(ancestor&&ancestor.depth>0){if(!isLast(ancestor)){const rail=node("i","outline-rail");rail.setAttribute("aria-hidden","true");rail.style.left=((ancestor.depth-1)*20+22)+"px";row.append(rail)}ancestor=byId.get(ancestor.parent_id)}}
 const disclosure=node("button","outline-disclosure");disclosure.type="button";disclosure.disabled=!has;
 const ns="http://www.w3.org/2000/svg",chevron=document.createElementNS(ns,"svg"),stroke=document.createElementNS(ns,"path");
 for(const [k,v] of Object.entries({viewBox:"0 0 16 16",width:"16",height:"16",fill:"none",stroke:"currentColor","stroke-width":"2.4","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",focusable:"false"}))chevron.setAttribute(k,v);
 stroke.setAttribute("d",expanded.has(item.id)?"M3 6l5 5 5-5":"M6 3l5 5-5 5");chevron.append(stroke);disclosure.append(chevron);
 if(has){disclosure.setAttribute("aria-label",(expanded.has(item.id)?"Collapse ":"Expand ")+item.heading);disclosure.setAttribute("aria-expanded",String(expanded.has(item.id)));disclosure.addEventListener("click",()=>{if(expanded.has(item.id))expanded.delete(item.id);else expanded.add(item.id);render();persist();list.querySelector('[data-disclose="'+item.order+'"]')?.focus({preventScroll:true})});disclosure.dataset.disclose=String(item.order)}
 const link=node("button","outline-link");link.type="button";link.disabled=item.navigation?.status!=="canonical_index_verified";link.append(node("strong",null,item.number+". "+item.heading),node("span",null,item.reference));link.setAttribute("aria-label","Read "+bookData.book_name+" "+item.reference+": "+item.heading);link.addEventListener("click",()=>navigate(item));row.append(disclosure,link);list.append(row)
 }panel.scrollTop=scroll}
async function load(code){const token=++generation;const entry=catalog.books.find(b=>b.book_code===code);bookData=null;bookCode=code;title.textContent=(BOOKS.find(b=>b.code===code)?.name||code)+" Outline";list.replaceChildren();if(!entry){msg.textContent="The outline for this book is not available yet.";return}msg.textContent="Loading outline…";
 try{if(!/^[a-z0-9-]+\.json$/.test(entry.path))throw Error("Unexpected outline path");const data=await json(new URL(entry.path,root));if(token!==generation||!active)return;
 if(data.book_code!==code||data.source_id!==catalog.source_id||data.translation_independent!==true||!Array.isArray(data.nodes)||data.nodes.length!==entry.node_count)throw Error("Outline identity mismatch");
 children=new Map();byId=new Map();for(const item of data.nodes){if(byId.has(item.id)||!Number.isInteger(item.depth)||item.depth<0||item.parent_id!==null&&!byId.has(item.parent_id))throw Error("Invalid outline hierarchy");byId.set(item.id,item);const group=children.get(item.parent_id)||[];group.push(item);children.set(item.parent_id,group)}
 bookData=data;const remembered=saved.books?.[code];expanded=new Set(remembered?.expanded?.filter(id=>byId.has(id))||[]);
 if(!remembered){for(const item of data.nodes){if(item.depth===0)expanded.add(item.id);const a=parseId(item.range?.start_verse_id),b=parseId(item.range?.end_verse_id);if(a&&b&&state.book===code&&rank(a)<=state.chapter*1000+state.verse&&rank(b)>=state.chapter*1000+state.verse){let parent=item.parent_id;while(parent){expanded.add(parent);parent=byId.get(parent)?.parent_id}}}}
 msg.textContent="";
 render();panel.scrollTop=Number(remembered?.scroll)||0;persist()
 }catch(e){if(token===generation&&active)msg.textContent="Could not load this outline. Select the Scripture icon and reopen to retry."}}
async function open(){if(active)return;active=true;readAnchor={key:readKey(),book:state.book,chapter:state.chapter,verse:state.verse,scroll:pane.scrollTop};bookData=null;hideStudy();pane.inert=true;controls(true);document.body.classList.add("outline-mode");panel.hidden=false;syncToggle(true);fit();title.textContent=(BOOKS.find(b=>b.code===state.book)?.name||state.book)+" Outline";msg.textContent="Loading outline…";list.replaceChildren();
 try{if(!catalog)catalog=await json(new URL("catalog.json",root));if(!active)return;if(catalog.source_id!=="berean-book-outlines"||!Array.isArray(catalog.books)||!catalog.books.length)throw Error("Invalid outline catalog");await load(state.book)}catch(e){if(active)msg.textContent="Outlines unavailable. Select the Scripture icon to return to Scripture."}}
async function navigate(item){if(busy||!active)return;const start=parseId(item.range?.start_verse_id),end=parseId(item.range?.end_verse_id);const book=BOOKS.find(b=>b.code===start?.book);if(!book||!end||end.book!==start.book||rank(end)<rank(start)||start.chapter<1||end.chapter>book.chapterCount||start.verse<1||end.verse<1){msg.textContent="This source reference cannot be opened.";return}
 busy=true;toggle.disabled=true;panel.setAttribute("aria-busy","true");msg.textContent="Opening "+book.name+" "+item.reference+"…";
 const prior={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition,index:state.index,bible:state.bible,scroll:pane.scrollTop};
 try{const editionId=prior.edition;const ed=EDITIONS[editionId];const chapters=[...new Set([start.chapter,end.chapter])];
 const checks=await Promise.all(chapters.map(async chapter=>{const [idx,bib]=await Promise.all([getJson(snapshotRoot(book)+"index/"+book.code+"/"+chapter+".json"),getJson("https://raw.githubusercontent.com/"+ed[1]+"/main/data/"+ed[2]+"/"+book.slug+"/chapters/"+String(chapter).padStart(2,"0")+".json")]);return {chapter,idx,bib}}));
 for(const point of [start,end]){const check=checks.find(x=>x.chapter===point.chapter);if(check?.idx?.canonical_chapter!==point.book+"."+point.chapter||Number(check.idx.verse_count)<point.verse||check.bib?.book_code!==point.book||Number(check.bib.chapter)!==point.chapter||check.bib.edition_id!==editionId||!check.bib.verses?.some(v=>Number(v.verse)===point.verse))throw Error("Reference unavailable in selected edition")}
 if(state.edition!==editionId||!active)throw Error("Reader changed");
 hideStudy();modernPendingJump=null;state.book=start.book;state.chapter=start.chapter;state.verse=start.verse;document.getElementById("book").value=start.book;
 await loadBook(false);
 if(state.book!==start.book||state.chapter!==start.chapter||state.verse!==start.verse||state.edition!==editionId||state.index?.canonical_chapter!==start.book+"."+start.chapter||!state.bible?.verses?.some(v=>Number(v.verse)===start.verse))throw Error("Destination could not load");
 close(false);modernJumpToVerse(start.verse);hideStudy()
 }catch(e){if(state.edition===prior.edition&&state.book===start.book&&state.chapter===start.chapter&&prior.index&&prior.bible){Object.assign(state,prior);document.getElementById("book").value=prior.book;fillNumbers(document.getElementById("chapter"),BOOKS.find(b=>b.code===prior.book).chapterCount,prior.chapter);fillNumbers(document.getElementById("verse"),Number(prior.index.verse_count),prior.verse);chooseVerse(prior.verse);pane.scrollTop=prior.scroll}if(active)msg.textContent="This reference could not be opened in the selected translation. Your previous reading position is preserved."}
 finally{busy=false;toggle.disabled=false;panel.removeAttribute("aria-busy")}}
toggle.addEventListener("click",()=>{if(!busy){if(active)close();else open()}});
// Passage navigation is authoritative, regardless of whether it starts from
// the mobile name, chevron, desktop selectors, search, or a programmatic route.
// Merely opening the picker does not discard the outline; choosing a passage does.
function exitForPassage(book,chapter,verse){
 if(active&&!busy&&readAnchor&&(book!==readAnchor.book||Number(chapter)!==readAnchor.chapter||Number(verse)!==readAnchor.verse))close(false,false);
}
const previousLoadBook=loadBook;loadBook=function(...args){exitForPassage(state.book,state.chapter,state.verse);return previousLoadBook.apply(this,args)};
const previousLoadChapter=loadChapter;loadChapter=function(...args){exitForPassage(state.book,state.chapter,state.verse);return previousLoadChapter.apply(this,args)};
const previousChooseVerse=chooseVerse;chooseVerse=function(n,...args){if(Number.isInteger(Number(n))&&Number(n)>0&&Number(n)<=Number(state.index?.verse_count||state.bible?.verses?.length||0))exitForPassage(state.book,state.chapter,Number(n));return previousChooseVerse.call(this,n,...args)};
document.addEventListener("change",e=>{if(!active||busy)return;const t=e.target;if(!t.matches?.("#book,#chapter,#verse,#desktop-book,#desktop-chapter,#desktop-verse"))return;
 const current=t.id.endsWith("book")?state.book:t.id.endsWith("chapter")?String(state.chapter):String(state.verse);
 if(t.value!==current)close(false,false)
},true);
document.addEventListener("click",e=>{if(active&&!busy&&e.target.closest?.("#readerNavModal .modern-primary,#modernSearchButton"))close(true,false)},true);
document.addEventListener("keydown",e=>{if(active&&!busy&&e.key==="Escape"&&!document.querySelector(".modal-scrim.is-open")){e.preventDefault();close()}});
const ro=new ResizeObserver(fit);ro.observe(pane);ro.observe(document.getElementById("modernReaderHeader"));window.addEventListener("resize",fit);window.visualViewport?.addEventListener("resize",fit);
})();
