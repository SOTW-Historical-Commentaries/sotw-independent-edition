/* Verified adjacent chapter navigation shared by both reader brands. */
(()=>{
"use strict";
const footer=document.createElement("nav");
footer.id="chapterFooter";footer.className="chapter-boundary";footer.hidden=true;
footer.setAttribute("aria-label","Chapter navigation");document.body.append(footer);
const header=document.getElementById("modernReaderHeader");
let busy=false,frame=0;
const valid=()=>state.index?.canonical_chapter===state.book+"."+state.chapter&&state.bible?.book_code===state.book&&Number(state.bible?.chapter)===state.chapter&&state.bible?.edition_id===state.edition;
function neighbor(direction){
 const i=BOOKS.findIndex(b=>b.code===state.book);if(i<0)return null;
 const b=BOOKS[i],ch=state.chapter+direction;
 if(ch>=1&&ch<=b.chapterCount)return {book:b,chapter:ch};
 const next=BOOKS[i+direction];return next?{book:next,chapter:direction<0?next.chapterCount:1}:null;
}
function measure(){
 frame=0;
 const desktop=document.body.classList.contains("desktop-workspace"),visible=!footer.hidden&&(!document.body.classList.contains("study-open")||desktop);
 if(document.body.classList.contains("chapter-footer-visible")!==visible)document.body.classList.toggle("chapter-footer-visible",visible);
 if(!visible)return;
 const selector=desktop?document.getElementById("desktop-chapter"):document.getElementById("readerLocation");
 const typography=getComputedStyle(selector||document.getElementById("readerLocation"));
 footer.style.setProperty("--chapter-footer-font",[typography.fontStyle,typography.fontWeight,(parseFloat(typography.fontSize)*0.85)+"px/"+(parseFloat(typography.lineHeight)*0.85||"normal")+(Number.isFinite(parseFloat(typography.lineHeight))?"px":""),typography.fontFamily].join(" "));
 footer.style.setProperty("--chapter-footer-chevron",getComputedStyle(footer).color);
 const rect=readerView.getBoundingClientRect();
 footer.style.setProperty("--chapter-footer-left",(desktop?Math.max(0,rect.left):0)+"px");
 footer.style.setProperty("--chapter-footer-width",(desktop?rect.width:document.documentElement.clientWidth)+"px");
 const top=Math.max(rect.top,header.getBoundingClientRect().bottom);
 document.body.style.setProperty("--chapter-reading-height",Math.max(1,footer.getBoundingClientRect().top-top)+"px");
}
function schedule(){if(!frame)frame=requestAnimationFrame(measure);}
async function open(direction){
 const target=neighbor(direction);
 if(busy||!target||!valid())return;
 const prior={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition,index:state.index,bible:state.bible,scroll:readerView.scrollTop};
 busy=true;decorate();
 try{
  modernStudyVerse=0;betaCloseSheet();modernPendingJump=null;
  state.book=target.book.code;state.chapter=target.chapter;state.verse=1;
  document.getElementById("book").value=state.book;
  if(prior.book===state.book){document.getElementById("chapter").value=String(state.chapter);await loadChapter(true);}
  else await loadBook(false);
  if(!valid()||state.book!==target.book.code||state.chapter!==target.chapter||state.edition!==prior.edition)throw Error("Chapter source unavailable");
  modernStudyVerse=0;betaCloseSheet();
  modernProgrammaticScroll=true;readerView.scrollTop=0;
  requestAnimationFrame(()=>{modernProgrammaticScroll=false;modernGesture.moved=false;modernGesture.scrollTime=0;});
 }catch(_){
  if(state.book===target.book.code&&state.chapter===target.chapter&&state.edition===prior.edition){
   Object.assign(state,{book:prior.book,chapter:prior.chapter,verse:prior.verse,edition:prior.edition,index:prior.index,bible:prior.bible});
   document.getElementById("book").value=prior.book;
   fillNumbers(document.getElementById("chapter"),BOOKS.find(b=>b.code===prior.book).chapterCount,prior.chapter);
   fillNumbers(document.getElementById("verse"),Number(prior.index.verse_count),prior.verse);
   renderBible();chooseVerse(prior.verse);readerView.scrollTop=prior.scroll;
   setStatus("Could not open the adjacent chapter. Your previous passage was restored.",true);
  }
 }finally{busy=false;decorate();}
}
function control(direction){
 const b=document.createElement("button");b.type="button";b.className=direction<0?"chapter-previous":"chapter-next";
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"2","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))svg.setAttribute(k,v);
 const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",direction<0?"m15 18-6-6 6-6":"m9 18 6-6-6-6");svg.append(path);
 const label=document.createTextNode(direction<0?"Previous":"Next");if(direction<0)b.append(svg,label);else b.append(label,svg);
 b.addEventListener("click",()=>open(direction));return b;
}
const previous=control(-1),next=control(1);footer.append(previous,next);
function decorate(){
 const ready=valid()&&!!readerView.querySelector(".reader-verse");
 footer.hidden=!ready;
 for(const [direction,b] of [[-1,previous],[1,next]]){
  const target=ready?neighbor(direction):null;b.hidden=!target;b.disabled=busy||!ready;
  if(target){const name=target.book.name+" "+target.chapter;b.setAttribute("aria-label",(direction<0?"Previous":"Next")+" chapter: "+name);b.title=name;}
  else{b.removeAttribute("aria-label");b.removeAttribute("title");}
 }
 schedule();
}
const oldRender=renderBible;renderBible=function(...args){const r=oldRender.apply(this,args);decorate();return r;};
new MutationObserver(decorate).observe(readerView,{childList:true});
new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:["class"]});
const ro=new ResizeObserver(schedule);ro.observe(header);ro.observe(readerView);
window.addEventListener("resize",schedule);window.addEventListener("scroll",schedule,{passive:true});
window.visualViewport?.addEventListener("resize",schedule);decorate();
})();
