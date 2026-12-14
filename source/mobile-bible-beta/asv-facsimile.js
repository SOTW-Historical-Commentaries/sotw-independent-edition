/* SOTW ASV 1901: original full-page scans from the accepted ASV page-index contract. */
const ASV_SCAN_ROOT='https://raw.githubusercontent.com/SOTW-ASV-1901/asv-1901-resources/main/data/asv1901/';
const asvScanButton=document.createElement('button');asvScanButton.id='asvSourceEntry';
asvScanButton.type='button';asvScanButton.hidden=true;
const asvButtonName=document.createElement('span');asvButtonName.textContent='Original printed page';asvButtonName.classList.add('asv-tool-heading');
const asvButtonPage=document.createElement('small');asvButtonPage.textContent='›';
asvScanButton.append(asvButtonName,asvButtonPage);
modernStudyCard.after(asvScanButton);
let activeAsvScan=null;
function compareAsvRef(a,b){
 const A=String(a||'').split('.'),B=String(b||'').split('.');
 if(A.length!==3||B.length!==3||A[0]!==B[0])return null;
 const x=[Number(A[1]),Number(A[2])],y=[Number(B[1]),Number(B[2])];
 if([...x,...y].some(n=>!Number.isInteger(n)))return null;
 return x[0]===y[0]?(x[1]===y[1]?0:x[1]<y[1]?-1:1):x[0]<y[0]?-1:1;
}
function scanCovers(page,ref){
 if(!page)return false;
 const left=compareAsvRef(page.first_verse,ref),right=compareAsvRef(page.last_verse,ref);
 return page.type==='scripture'&&left!==null&&right!==null&&left<=0&&right>=0&&
 typeof page.volume==='string'&&Number.isInteger(page.volume_pdf_page);
}
function asvScanUrl(ctx,p){
 return ASV_SCAN_ROOT+encodeURIComponent(ctx.slug)+'/facsimile/'+encodeURIComponent(p.volume)+'#page='+p.volume_pdf_page;
}
async function offerAsvScan(){
 asvScanButton.hidden=true;activeAsvScan=null;
 if(state.edition!=='ASV1901'||!modernStudyVerse)return;
 const request=modernStudyRequest,book=state.book,ch=state.chapter,v=modernStudyVerse,slug=bookInfo().slug;
 try{
  const index=await getJson(ASV_SCAN_ROOT+encodeURIComponent(slug)+'/page-index.json');
  if(request!==modernStudyRequest||!document.body.classList.contains('study-open')||
     state.book!==book||state.chapter!==ch||modernStudyVerse!==v||state.edition!=='ASV1901')return;
  if(index.edition_id!=='ASV1901'||index.book_code!==book||!Array.isArray(index.pages))return;
  const ref=book+'.'+ch+'.'+v;
  const found=index.pages.findIndex(p=>scanCovers(p,ref));
  if(found<0)return;
  activeAsvScan={slug,index,pageIndex:found};
  asvScanButton.hidden=false;
  asvButtonPage.textContent='Printed p. '+(index.pages[found].printed_page??'?')+' ›';
 }catch{/* Never display an unverified scan link. */}
}

/* PDF.js renders a single existing source page to canvas on iPhone, where
   WebKit otherwise leaves an iframe completely white. The original PDF remains
   the authoritative asset and can always be opened directly. */
const SOTW_PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
let asvPdfLibPromise=null;
const asvPdfDocuments=new Map();
let asvRenderSerial=0;
function ensureAsvPdfLib(){
 if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
 if(asvPdfLibPromise)return asvPdfLibPromise;
 asvPdfLibPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=SOTW_PDFJS+'pdf.min.js';
  script.async=true;
  script.onload=()=>{
   if(!window.pdfjsLib)return reject(Error('PDF renderer unavailable'));
   window.pdfjsLib.GlobalWorkerOptions.workerSrc=SOTW_PDFJS+'pdf.worker.min.js';
   resolve(window.pdfjsLib);
  };
  script.onerror=()=>reject(Error('PDF renderer could not load'));
  document.head.append(script);
 }).catch(e=>{asvPdfLibPromise=null;throw e});
 return asvPdfLibPromise;
}
async function renderAsvCanvas(ctx,p,holder,status,scale,serial,fallback,desktop=null){
 const stale=()=>desktop?desktop.stale():serial!==asvRenderSerial||!holder.isConnected;
 try{
  const lib=await ensureAsvPdfLib();
  const pdfUrl=asvScanUrl(ctx,p).split('#')[0];
  if(!asvPdfDocuments.has(pdfUrl)){
   const task=lib.getDocument({url:pdfUrl,withCredentials:false});
   asvPdfDocuments.set(pdfUrl,task.promise.catch(e=>{asvPdfDocuments.delete(pdfUrl);throw e}));
  }
  const pdf=await asvPdfDocuments.get(pdfUrl);
  if(stale())return;
  const number=p.volume_pdf_page;
  if(number<1||number>pdf.numPages)throw Error('Page outside scanned volume');
  const page=await pdf.getPage(number);
  if(stale())return;
  const natural=page.getViewport({scale:1});
  const baseWidth=desktop?Math.max(100,holder.clientWidth-2):Math.max(230,Math.min(window.innerWidth-58,680));
  const factor=Math.min(1.8,window.devicePixelRatio||1);
  const viewport=page.getViewport({scale:baseWidth/natural.width*scale*factor});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  canvas.style.width=(viewport.width/factor)+'px';
  canvas.style.height=(viewport.height/factor)+'px';
  canvas.setAttribute('aria-label','Facsimile scan, original printed page '+p.printed_page);
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)throw Error('Canvas unavailable');
  await page.render({canvasContext:context,viewport}).promise;
  if(stale())return;
  holder.replaceChildren(canvas);
  status.textContent='Original scan ready';
  if(!desktop && matchMedia('(pointer:coarse)').matches){
   const w=parseFloat(canvas.style.width),h=parseFloat(canvas.style.height);
   let zoom=1,pinch=null,lastTap=null,tapStart=null,revision=0,timer=0,renderTask=null;
   const label=document.createElement('span'),fit=document.createElement('button');
   fit.type='button';fit.textContent='Fit page';
   fit.style.cssText='font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:8px 12px;min-height:36px';
   const buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:6px;flex-wrap:wrap;justify-content:center';
   const left=fit.cloneNode(),right=fit.cloneNode();
   left.textContent='Column 1';right.textContent='Column 2';fit.textContent='Double Column';
   buttons.append(left,right,fit);
   status.replaceChildren(label,buttons);status.style.cssText='display:flex;flex-direction:column;align-items:center;gap:6px';
   holder.style.overscrollBehavior='contain';holder.style.touchAction='pan-x pan-y';
   canvas.style.boxSizing='border-box';
   function size(){
    if(stale())return;
    const bottom=window.visualViewport?window.visualViewport.offsetTop+window.visualViewport.height:window.innerHeight;
    holder.style.maxHeight=Math.max(120,bottom-holder.getBoundingClientRect().top-status.offsetHeight-28)+'px';
   }
   requestAnimationFrame(size);
   function apply(z,x,y,ax,ay){
    zoom=Math.max(1,Math.min(5,z));ctx.mobileScanZoom=zoom;
    canvas.style.width=w*zoom+'px';canvas.style.height=h*zoom+'px';
    canvas.style.margin=zoom>1?'0':'0 auto';
    holder.scrollLeft=zoom===1?0:ax*zoom-x;holder.scrollTop=zoom===1?0:ay*zoom-y;
    label.textContent='Zoom: '+Math.round(zoom*100)+'%';
    
   }
   function sharpen(){
    clearTimeout(timer);const id=++revision;
    if(renderTask){renderTask.cancel();renderTask=null}
    timer=setTimeout(async()=>{
     if(stale()||id!==revision)return;
     const density=Math.min(factor*zoom,Math.sqrt(6000000/(w*h)),4096/Math.max(w,h));
     const v=page.getViewport({scale:w/natural.width*density});
     const buffer=document.createElement('canvas');buffer.width=Math.ceil(v.width);buffer.height=Math.ceil(v.height);
     try{
      const task=page.render({canvasContext:buffer.getContext('2d',{alpha:false}),viewport:v});renderTask=task;
      await task.promise;
      if(stale()||id!==revision)return;
      canvas.width=buffer.width;canvas.height=buffer.height;canvas.getContext('2d',{alpha:false}).drawImage(buffer,0,0);
     }catch(_){/* Keep the existing readable scan on cancellation or memory failure. */}
     finally{buffer.width=buffer.height=0;if(id===revision)renderTask=null}
    },180);
   }
   function geometry(t){
    const r=holder.getBoundingClientRect();
    return {x:(t[0].clientX+t[1].clientX)/2-r.left,y:(t[0].clientY+t[1].clientY)/2-r.top,d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)};
   }
   function anchor(x,y){
    const r=canvas.getBoundingClientRect(),a=holder.getBoundingClientRect();
    return {x:(x+a.left-r.left)/zoom,y:(y+a.top-r.top)/zoom};
   }
   // Directional scrolling with short, decaying momentum.
   let drag=null,frame=0;
   function stopGlide(){cancelAnimationFrame(frame);frame=0}
   holder.style.touchAction='none';
   holder.addEventListener('touchstart',e=>{
    stopGlide();
    if(e.touches.length!==1){drag=null;return}
    const t=e.touches[0];
    drag={x:t.clientX,y:t.clientY,left:holder.scrollLeft,top:holder.scrollTop,axis:null,v:0,last:performance.now(),pos:0};
   },{passive:true});
   holder.addEventListener('touchmove',e=>{
    if(e.touches.length!==1||!drag||pinch)return;
    const t=e.touches[0],dx=t.clientX-drag.x,dy=t.clientY-drag.y;
    if(!drag.axis){
     if(Math.hypot(dx,dy)<6)return;
     drag.axis=zoom>1&&Math.abs(dx)>Math.abs(dy)*1.5?'x':'y';
    }
    e.preventDefault();tapStart=null;lastTap=null;
    const pos=drag.axis==='x'?-dx:-dy,now=performance.now(),dt=Math.max(1,now-drag.last);
    drag.v=.35*drag.v+.65*(pos-drag.pos)/dt;drag.pos=pos;drag.last=now;
    if(drag.axis==='x')holder.scrollLeft=drag.left+pos;
    else holder.scrollTop=drag.top+pos;
   },{passive:false});
   holder.addEventListener('touchend',()=>{
    const d=drag;drag=null;
    if(!d?.axis||performance.now()-d.last>90||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let v=Math.max(-2.5,Math.min(2.5,d.v)),last=performance.now();
    const key=d.axis==='x'?'scrollLeft':'scrollTop';
    let pos=holder[key];
    function glide(now){
     if(stale()||Math.abs(v)<.025){frame=0;return}
     const dt=Math.min(32,now-last);last=now;pos+=v*dt;
     const max=d.axis==='x'?holder.scrollWidth-holder.clientWidth:holder.scrollHeight-holder.clientHeight;
     holder[key]=Math.max(0,Math.min(max,pos));
     if(pos<=0||pos>=max){frame=0;return}
     v*=Math.exp(-dt/145);frame=requestAnimationFrame(glide);
    }
    frame=requestAnimationFrame(glide);
   },{passive:true});
   holder.addEventListener('touchcancel',()=>{drag=null;stopGlide()},{passive:true});
   holder.addEventListener('touchstart',e=>{
    if(e.touches.length===1){e.preventDefault();const t=e.touches[0];tapStart={x:t.clientX,y:t.clientY,time:Date.now()};return}
    tapStart=null;lastTap=null;
    if(e.touches.length!==2)return;
    e.preventDefault();const g=geometry(e.touches),a=anchor(g.x,g.y);
    pinch={d:Math.max(1,g.d),z:zoom,x:a.x,y:a.y};
   },{passive:false});
   holder.addEventListener('touchmove',e=>{
    if(e.touches.length!==2||!pinch)return;
    e.preventDefault();const g=geometry(e.touches);
    apply(pinch.z*g.d/pinch.d,g.x,g.y,pinch.x,pinch.y);
   },{passive:false});
   holder.addEventListener('touchend',e=>{
    if(pinch){pinch=null;sharpen();return}
    if(!tapStart||e.touches.length||!e.changedTouches.length)return;
    const t=e.changedTouches[0],now=Date.now(),s=tapStart;tapStart=null;
    if(now-s.time>350||Math.hypot(t.clientX-s.x,t.clientY-s.y)>12){lastTap=null;return}
    if(lastTap&&now-lastTap.time<420&&Math.hypot(t.clientX-lastTap.x,t.clientY-lastTap.y)<30){
     e.preventDefault();lastTap=null;const r=holder.getBoundingClientRect(),x=t.clientX-r.left,y=t.clientY-r.top,a=anchor(x,y);
     apply(zoom>1?1:2.5,x,y,a.x,a.y);sharpen();
    }else lastTap={x:t.clientX,y:t.clientY,time:now};
   },{passive:false});
   holder.addEventListener('touchcancel',()=>{if(pinch)sharpen();pinch=null;tapStart=null;lastTap=null});
   for(const name of ['gesturestart','gesturechange'])holder.addEventListener(name,e=>e.preventDefault(),{passive:false});
   function preset(z,rightSide){stopGlide();apply(z,0,0,0,0);if(rightSide)holder.scrollLeft=holder.scrollWidth-holder.clientWidth;sharpen()}
   left.onclick=()=>preset(2.5,false);
   right.onclick=()=>preset(2.5,true);
   fit.onclick=()=>preset(1,false);
   apply(ctx.mobileScanZoom||1,0,0,0,0);
   if(zoom>1)sharpen();
  }
  if(fallback)fallback.hidden=true;
 }catch(err){
  if(stale())return;
  holder.replaceChildren();
  status.textContent='Inline scan unavailable on this device.';
  if(fallback)fallback.hidden=false;
 }
}
function asvHumanRange(from,to){
 const read=key=>{
  const m=/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/.exec(String(key||''));
  if(!m)return null;
  const book=BOOKS.find(b=>b.code===m[1]);if(!book)return null;
  return {name:book.name,chapter:Number(m[2]),verse:Number(m[3])};
 };
 const a=read(from),b=read(to);
 if(!a||!b)return 'Scripture page';
 if(a.name===b.name&&a.chapter===b.chapter)return a.name+' '+a.chapter+':'+a.verse+'–'+b.verse;
 if(a.name===b.name)return a.name+' '+a.chapter+':'+a.verse+' – '+b.chapter+':'+b.verse;
 return a.name+' '+a.chapter+':'+a.verse+' – '+b.name+' '+b.chapter+':'+b.verse;
}
function renderAsvScanPage(ctx,i){
 const p=ctx.index.pages[i];
 if(!p||p.type!=='scripture'||!p.volume||!Number.isInteger(p.volume_pdf_page))return;
 const serial=++asvRenderSerial;
 for(const child of Array.from(studyOverlayBody.children)){
  if(child.id!=='voices')child.remove();
 }
 const root=document.createElement('div');root.id='asvScanContent';
 const meta=document.createElement('p');meta.className='asv-metadata';
 meta.textContent='ASV 1901 · Printed p. '+(p.printed_page??'unmarked')+
  ' · '+asvHumanRange(p.first_verse,p.last_verse);
 const nav=document.createElement('div');nav.className='asv-page-controls';
 const prev=document.createElement('button'),next=document.createElement('button');
 prev.type='button';next.type='button';
 prev.textContent='← Previous page';next.textContent='Next page →';
 const valid=i=>ctx.index.pages[i]?.type==='scripture';
 let before=i-1,after=i+1;
 while(before>=0&&!valid(before))before--;
 while(after<ctx.index.pages.length&&!valid(after))after++;
 const bookPos=BOOKS.findIndex(b=>b.code===ctx.index.book_code);
 prev.disabled=before<0&&bookPos<=0;next.disabled=after>=ctx.index.pages.length&&bookPos>=BOOKS.length-1;
 let busy=false;
 async function step(d){
  if(busy)return;
  const target=d<0?before:after;
  if(valid(target)){renderAsvScanPage(ctx,target);return}
  const book=BOOKS[bookPos+d];if(!book)return;
  busy=true;const oldPrev=prev.disabled,oldNext=next.disabled;prev.disabled=next.disabled=true;
  try{
   const adjacent=await desktopIndex(book.code);
   if(!root.isConnected)return;
   const ids=adjacent.index.pages.map((p,i)=>validDesktopPage(p)?i:-1).filter(i=>i>=0);
   const i=d>0?ids[0]:ids[ids.length-1];
   if(!Number.isInteger(i))throw Error('No mapped page');
   renderAsvScanPage({...adjacent,mobileScanZoom:ctx.mobileScanZoom},i);
  }catch(_){if(root.isConnected){const error=document.createElement('p');error.className='asv-metadata';error.textContent='Adjacent book scan unavailable. Please retry.';nav.after(error)}}
  finally{busy=false;prev.disabled=oldPrev;next.disabled=oldNext}
 }
 prev.addEventListener('click',()=>step(-1));
 next.addEventListener('click',()=>step(1));
 const pageCount=document.createElement('span');pageCount.className='asv-metadata';
 pageCount.textContent='Printed '+(p.printed_page??'?');
 nav.append(prev,pageCount,next);
 const direct=document.createElement('a');direct.className='asv-native-link';
 direct.href=asvScanUrl(ctx,p);direct.target='_blank';direct.rel='noopener noreferrer';
 direct.textContent='Open original PDF if the scan cannot be displayed';
 direct.hidden=true; // Keep the source fallback without an oversized top banner.
 const status=document.createElement('p');status.className='asv-metadata asv-render-status';
 status.textContent='Loading original scanned page…';
 const canvasArea=document.createElement('div');canvasArea.className='asv-canvas-area';
 const serialRun=++asvRenderSerial;
 root.append(meta,nav,canvasArea,status,direct);
 studyOverlayBody.append(root);
 ctx.pageIndex=i;
 renderAsvCanvas(ctx,p,canvasArea,status,1,serialRun,direct);
}
asvScanButton.addEventListener('click',()=>{
 if(state.edition!=='ASV1901'||!activeAsvScan)return;
 if(document.body.classList.contains('desktop-workspace')){openDesktopAsv(activeAsvScan);return;}
 activeAsvScan.mobileScanZoom=1;
 openStudyLayer('facsimile','Original ASV · 1901');
 renderAsvScanPage(activeAsvScan,activeAsvScan.pageIndex);
});
const beforeAsvStudyOpen=betaOpen;
betaOpen=function(){beforeAsvStudyOpen();offerAsvScan();};
const beforeAsvStudyClose=betaCloseSheet;
betaCloseSheet=function(){++asvRenderSerial;asvScanButton.hidden=true;activeAsvScan=null;beforeAsvStudyClose();};

/* Synchronized desktop ASV workspace. Physical page spans are authoritative. */
let desktopAsv=null,desktopScanGeneration=0,desktopFollowGeneration=0;
const desktopAsvMedia=matchMedia('(min-width:1100px) and (pointer:fine)');
const desktopAsvIndexes=new Map();
function clearAsvMarkers(){readerView.querySelectorAll('.asv-page-boundary').forEach(n=>n.remove())}
function closeDesktopAsv(){
 if(!desktopAsv)return;
 const x=desktopAsv;desktopAsv=null;++desktopScanGeneration;++desktopFollowGeneration;
 x.observer.disconnect();x.root.remove();clearAsvMarkers();
 document.body.classList.remove('asv-desktop-open');document.body.style.removeProperty('--asv-workspace-height');
 if(state.book===x.book&&state.chapter===x.chapter&&state.edition===x.edition&&modernStudyVerse===x.verse&&!x.moved){
  requestAnimationFrame(()=>{readerView.scrollTop=x.scroll;const body=document.getElementById('studyBodyScroll');if(body)body.scrollTop=x.studyScroll;if(!asvScanButton.hidden)asvScanButton.focus({preventScroll:true})});
 }else if(!document.body.classList.contains('study-open')){requestAnimationFrame(()=>{const n=readerView.querySelector('[data-verse="'+state.verse+'"]');if(n)readerView.scrollTop+=n.getBoundingClientRect().top-readerView.getBoundingClientRect().top-8;})}
}
function validDesktopPage(p){return p?.type==='scripture'&&typeof p.volume==='string'&&Number.isInteger(p.volume_pdf_page)&&typeof p.first_verse==='string'&&typeof p.last_verse==='string'}
async function desktopIndex(book){
 if(desktopAsvIndexes.has(book))return desktopAsvIndexes.get(book);
 const slug=BOOKS.find(b=>b.code===book)?.slug;if(!slug)throw Error('Unknown book');
 const index=await getJson(ASV_SCAN_ROOT+encodeURIComponent(slug)+'/page-index.json');
 if(index.edition_id!=='ASV1901'||index.book_code!==book||!Array.isArray(index.pages))throw Error('Invalid ASV index');
 const ctx={slug,index};desktopAsvIndexes.set(book,ctx);return ctx;
}
function markDesktopPages(x){
 clearAsvMarkers();
 if(x.ctx.index.book_code!==state.book||state.edition!=='ASV1901')return;
 for(const p of x.ctx.index.pages){
  if(!validDesktopPage(p))continue;
  const [book,c,v]=p.first_verse.split('.');
  if(book!==state.book||Number(c)!==state.chapter)continue;
  const verse=readerView.querySelector('.reader-verse[data-verse="'+Number(v)+'"]');if(!verse)continue;
  const marker=document.createElement('span');marker.className='asv-page-boundary';
  marker.textContent='Page '+(p.printed_page??'unmarked')+(p.page_begins_with_verse_continuation?' · verse '+v+' continues':'');
  marker.dataset.page=String(p.source_pdf_page);marker.setAttribute('role','separator');marker.setAttribute('aria-label',marker.textContent);
  const anchor=verse;
  anchor.before(marker);
 }
}
function openDesktopAsv(ctx){
 if(!desktopAsvMedia.matches)return;
 if(desktopAsv){followDesktopAsv(state.book+'.'+state.chapter+'.'+modernStudyVerse);return}
 const root=document.createElement('section');root.id='desktopAsvPane';root.setAttribute('aria-label','Original ASV 1901 printed page');
 const bar=document.createElement('div');bar.className='desktop-asv-bar';
 const heading=document.createElement('strong');heading.textContent='Original ASV · 1901';
 const close=document.createElement('button');close.type='button';close.textContent='Close ×';close.setAttribute('aria-label','Close original ASV workspace');close.onclick=closeDesktopAsv;bar.append(heading,close);
 const meta=document.createElement('span');meta.className='asv-metadata';
 const tools=document.createElement('nav');tools.className='desktop-asv-tools';tools.setAttribute('aria-label','Printed page navigation');
 function button(label,d){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>stepDesktopAsv(d);return b}
 const prev=button('‹ Previous page',-1),next=button('Next page ›',1);tools.append(prev,meta,next);
 const area=document.createElement('div');area.className='asv-canvas-area';
 const status=document.createElement('div');status.className='asv-desktop-status';status.setAttribute('role','status');
 const direct=document.createElement('a');direct.textContent='Open original PDF';direct.target='_blank';direct.rel='noopener noreferrer';direct.hidden=true;
 root.append(bar,area,status,direct,tools);
 let width=0;
 const observer=new ResizeObserver(()=>{if(desktopAsv?.root===root){sizeWorkspace();if(area.clientWidth!==width){width=area.clientWidth;drawDesktopAsv()}}});
 desktopAsvIndexes.set(ctx.index.book_code,ctx);
 desktopAsv={root,ctx,index:ctx.pageIndex,meta,prev,next,area,status,direct,observer,book:state.book,chapter:state.chapter,edition:state.edition,verse:modernStudyVerse,scroll:readerView.scrollTop,studyScroll:document.getElementById('studyBodyScroll')?.scrollTop||0,busy:false,moved:false};
 document.querySelector('.layout').prepend(root);document.body.classList.add('asv-desktop-open');
 function sizeWorkspace(){if(desktopAsv?.root!==root)return;document.body.style.setProperty('--asv-workspace-height',Math.max(240,window.innerHeight-root.getBoundingClientRect().top-4)+'px')}
 sizeWorkspace();width=area.clientWidth;observer.observe(area);markDesktopPages(desktopAsv);drawDesktopAsv();close.focus({preventScroll:true});
}
function desktopAsvNeighbor(x,d){
 for(let i=x.index+d;i>=0&&i<x.ctx.index.pages.length;i+=d){if(validDesktopPage(x.ctx.index.pages[i]))return i}
 return -1;
}
function adjacentAsvBook(x,d){return BOOKS[BOOKS.findIndex(b=>b.code===x.ctx.index.book_code)+d]}
function updateDesktopPageButtons(x){
 x.prev.disabled=x.busy||(desktopAsvNeighbor(x,-1)<0&&!adjacentAsvBook(x,-1));
 x.next.disabled=x.busy||(desktopAsvNeighbor(x,1)<0&&!adjacentAsvBook(x,1));
}
function desktopReaderReady(){return state.edition==='ASV1901'&&state.bible?.book_code===state.book&&Number(state.bible.chapter)===state.chapter&&state.bible.edition_id===state.edition}
async function stepDesktopAsv(d){
 const x=desktopAsv;if(!x||x.busy)return;
 x.busy=true;++desktopFollowGeneration;updateDesktopPageButtons(x);
 const prior={book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition,index:state.index,bible:state.bible,scroll:readerView.scrollTop};let changed=false;
 try{
  let ctx=x.ctx,i=desktopAsvNeighbor(x,d);
  if(i<0){const b=adjacentAsvBook(x,d);if(!b)return;ctx=await desktopIndex(b.code);const ids=ctx.index.pages.map((p,i)=>validDesktopPage(p)?i:-1).filter(i=>i>=0);i=d>0?ids[0]:ids[ids.length-1]}
  if(desktopAsv!==x||!Number.isInteger(i))return;
  const p=ctx.index.pages[i];const [book,c,v]=p.first_verse.split('.'),chapter=Number(c),verse=Number(v);
  if(!BOOKS.some(b=>b.code===book)||!Number.isInteger(chapter)||!Number.isInteger(verse))throw Error('Invalid page mapping');
  betaCloseSheet();modernPendingJump=null;changed=true;
  state.book=book;state.chapter=chapter;state.verse=verse;document.getElementById('book').value=book;
  if(prior.book!==book)await loadBook(false);else if(prior.chapter!==chapter){document.getElementById('chapter').value=String(chapter);await loadChapter(false)}
  if(desktopAsv!==x)return;
  if(!desktopReaderReady()||state.book!==book||state.chapter!==chapter||!modernSourceVerse(verse))throw Error('Mapped Scripture unavailable');
  x.ctx=ctx;x.index=i;x.moved=true;markDesktopPages(x);chooseVerse(verse);modernJumpToVerse(verse);drawDesktopAsv();
 }catch(_){
  if(desktopAsv===x){if(changed&&state.edition===prior.edition){Object.assign(state,prior);document.getElementById('book').value=prior.book;fillNumbers(document.getElementById('chapter'),BOOKS.find(b=>b.code===prior.book).chapterCount,prior.chapter);fillNumbers(document.getElementById('verse'),Number(prior.index?.verse_count||prior.bible?.verses.length||1),prior.verse);renderBible();chooseVerse(prior.verse);readerView.scrollTop=prior.scroll}x.status.textContent='Could not open the mapped Scripture page.';x.status.classList.add('asv-error')}
 }finally{requestAnimationFrame(()=>requestAnimationFrame(()=>{if(desktopAsv===x){x.busy=false;updateDesktopPageButtons(x)}}))}
}
function drawDesktopAsv(){
 const x=desktopAsv;if(!x)return;const p=x.ctx.index.pages[x.index];if(!validDesktopPage(p))return;
 const serial=++desktopScanGeneration;x.meta.textContent='Page '+(p.printed_page??'unmarked');updateDesktopPageButtons(x);
 x.direct.href=asvScanUrl(x.ctx,p);x.direct.hidden=true;x.status.classList.remove('asv-error');x.status.textContent='';x.area.replaceChildren();x.area.scrollTop=0;
 renderAsvCanvas(x.ctx,p,x.area,x.status,1,0,x.direct,{stale:()=>desktopAsv!==x||serial!==desktopScanGeneration||!x.area.isConnected}).then(()=>{if(desktopAsv===x&&serial===desktopScanGeneration)x.status.classList.toggle('asv-error',!x.direct.hidden)});
}
async function followDesktopAsv(ref){
 const x=desktopAsv;if(!x||x.busy)return;
 if(state.edition!=='ASV1901'){closeDesktopAsv();return}
 if(!desktopReaderReady())return;
 const generation=++desktopFollowGeneration;
 try{
  const book=ref.split('.')[0],ctx=await desktopIndex(book);
  if(desktopAsv!==x||x.busy||generation!==desktopFollowGeneration||state.book!==book)return;
  // Preserve an explicitly selected continuation page when the same verse overlaps.
  const current=ctx.index.book_code===x.ctx.index.book_code&&scanCovers(ctx.index.pages[x.index],ref);
  const i=current?x.index:ctx.index.pages.findIndex(p=>scanCovers(p,ref));
  if(i<0)throw Error('No mapped page');
  if(ctx.index.book_code!==x.ctx.index.book_code||i!==x.index){x.ctx=ctx;x.index=i;x.moved=true;drawDesktopAsv()}
  if(!readerView.querySelector('.asv-page-boundary')||x.markedChapter!==state.book+'.'+state.chapter){markDesktopPages(x);x.markedChapter=state.book+'.'+state.chapter}
 }catch(_){if(desktopAsv===x&&generation===desktopFollowGeneration){x.area.replaceChildren();x.status.textContent='Original page mapping unavailable.';x.status.classList.add('asv-error');x.direct.hidden=true}}
}
const desktopAsvChoose=chooseVerse;chooseVerse=function(n){const r=desktopAsvChoose.apply(this,arguments);if(desktopAsv&&!desktopAsv.busy&&Number(state.verse)===Number(n))followDesktopAsv(state.book+'.'+state.chapter+'.'+n);return r};
const desktopAsvRender=renderBible;renderBible=function(){const r=desktopAsvRender.apply(this,arguments);if(desktopAsv){if(state.edition!=='ASV1901')closeDesktopAsv();else{desktopAsv.markedChapter='';if(desktopAsv.ctx.index.book_code===state.book)markDesktopPages(desktopAsv);if(!desktopAsv.busy)followDesktopAsv(state.book+'.'+state.chapter+'.'+state.verse)}}return r};
let desktopAsvScrollFrame=0;
readerView.addEventListener('scroll',()=>{
 if(!desktopAsv||desktopAsv.busy||modernProgrammaticScroll||document.body.classList.contains('study-open')||desktopAsvScrollFrame)return;
 desktopAsvScrollFrame=requestAnimationFrame(()=>{desktopAsvScrollFrame=0;const x=desktopAsv;if(!x||x.busy||modernProgrammaticScroll||!desktopReaderReady()||document.body.classList.contains('study-open'))return;
 const pane=readerView.getBoundingClientRect(),line=pane.top+Math.min(36,pane.height*.1);
 const verses=Array.from(readerView.querySelectorAll('.reader-verse'));const verse=verses.find(n=>n.getBoundingClientRect().bottom>line&&n.getBoundingClientRect().top<pane.bottom);
 if(verse){const n=Number(verse.dataset.verse);x.moved=true;followDesktopAsv(state.book+'.'+state.chapter+'.'+n)}
 });
},{passive:true});
desktopAsvMedia.addEventListener('change',()=>{if(!desktopAsvMedia.matches)closeDesktopAsv()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&desktopAsv&&!document.body.classList.contains('study-open'))closeDesktopAsv()});
