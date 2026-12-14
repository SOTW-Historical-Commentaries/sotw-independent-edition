/* Same-author navigation regression; controlled DOM/lifecycle, not browser.
 Run: node mobile-bible-beta/tests/commentary-verse-nav.test.cjs */
const fs=require("node:fs"),path=require("node:path");
async function verify(shared,html,sibling){
 const assert=(x,m)=>{if(!x)throw Error(m);};
 const extract=x=>x.slice(x.indexOf("function addCommentaryVerseNavigation("),x.indexOf("function commentaryContext(body){"));
 const adapter=extract(html);assert(adapter===extract(sibling),"same adapter in both brands");
 const global={};new Function("globalThis",shared)(global);const api=global.SOTWCommentaryVerseNav;
 const BOOKS=[{code:"GEN",chapterCount:50,slug:"genesis",snapshot:"gen"},{code:"EXO",chapterCount:40,slug:"exodus",snapshot:"exo"},{code:"REV",chapterCount:22,slug:"revelation",snapshot:"rev"}];
 const cases=[[{book:"GEN",chapter:1,verse:1},31,-1,null],[{book:"GEN",chapter:1,verse:1},31,1,{book:"GEN",chapter:1,verse:2}],[{book:"GEN",chapter:1,verse:31},31,1,{book:"GEN",chapter:2,verse:1}],[{book:"GEN",chapter:2,verse:1},25,-1,{book:"GEN",chapter:1,verse:"last"}],[{book:"GEN",chapter:50,verse:26},26,1,{book:"EXO",chapter:1,verse:1}],[{book:"EXO",chapter:1,verse:1},22,-1,{book:"GEN",chapter:50,verse:"last"}],[{book:"REV",chapter:22,verse:21},21,1,null]];
 for(const [p,n,d,t] of cases)assert(JSON.stringify(api.adjacent(BOOKS,p,n,d))===JSON.stringify(t),"adjacent");
 class Node{
  constructor(){this.children=[];this.events={};this.classList={add(){}};this.isConnected=true;}
  setAttribute(){} append(...n){this.children.push(...n);}addEventListener(name,fn){this.events[name]=fn;}
 }
 function harness(position,count,options={}){
  const state={...position,edition:"BSB",index:{verse_count:count},bible:{verses:[]},generation:3};
  const controls={book:{},chapter:{},verse:{}},calls=[],root=new Node(),ref=new Node();ref.textContent="Reference";
  const document={body:{classList:{contains:()=>true}},createElement:()=>new Node()};
  let wait=null;const fakeJson=url=>{
   calls.push(["fetch",url]);if(options.fail)return Promise.reject(Error("offline"));
   if(options.defer&&!wait)return new Promise(resolve=>{wait=()=>resolve({canonical_chapter:"GEN.2",verse_count:25});});
   if(url.endsWith("manifest.json"))return Promise.resolve({snapshot_id:"exo",books:["EXO"],counts:{chapters:40}});
   const match=url.match(/index\/([A-Z]+)\/(\d+)\.json/);
   if(match)return Promise.resolve({canonical_chapter:match[1]+"."+match[2],verse_count:match[2]==="1"?31:25});
   const book=url.includes("exodus")?"EXO":"GEN",chapter=Number(url.match(/(\d+)\.json$/)[1]);return Promise.resolve({book_code:book,chapter,edition_id:"BSB",verses:[]});
  };
  const glue=[
   "let modernStudyVerse=state.verse,studyView='author',activeAuthor={id:'jacob-lannom',name:'Jacob Lannom',scopeKey:'GEN.1.1',chapterOnly:true},chapterRequest=4,modernPendingJump=null;",
   "const EDITIONS={BSB:['BSB','repo','bsb']};",
   "const snapshotRoot=b=>b.code+'/',getJson=fakeJson,bookInfo=()=>BOOKS.find(b=>b.code===state.book),$=k=>controls[k],fillNumbers=(e,n,v)=>{e.value=String(v);};",
   "function chooseVerse(v){state.verse=v;controls.verse.value=String(v);calls.push(['select',v]);}",
   "function betaOpen(){calls.push(['tools',modernStudyVerse]);studyView='verse';activeAuthor=null;}",
   "function modernJumpToVerse(v,keep){calls.push(['scroll',v,keep]);}",
   "async function openAuthorCommentary(a){calls.push(['author',a]);activeAuthor=a;studyView='author';root.isConnected=false;}",
   "addCommentaryVerseNavigation(root,ref);",
   "return {cancel:()=>{studyView='verse';},getVerse:()=>modernStudyVerse};"
  ].join("\n");
  const run=new Function("globalThis","state","BOOKS","document","root","ref","controls","calls","fakeJson","console",adapter+glue);
  const ctx=run(global,state,BOOKS,document,root,ref,controls,calls,fakeJson,{warn(){}}),nav=root.children[0];
  return {state,calls,ctx,prev:nav.children[0],next:nav.children[2],status:root.children[1],release:()=>wait?.()};
 }
 let h=harness({book:"GEN",chapter:1,verse:1},31);assert(h.prev.disabled,"first verse disabled");await h.next.events.click();assert(h.state.verse===2&&h.ctx.getVerse()===2,"same chapter");assert(h.calls.some(x=>x[0]==="tools"&&x[1]===2)&&h.calls.some(x=>x[0]==="scroll"&&x[2]===true),"tools and Scripture synchronized");const author=h.calls.find(x=>x[0]==="author")[1];assert(author.id==="jacob-lannom"&&!author.scopeKey&&!author.chapterOnly&&author.verseNavigation,"keep author, clear old scope");
 h=harness({book:"GEN",chapter:1,verse:31},31);await h.next.events.click();assert(h.state.chapter===2&&h.state.verse===1&&h.state.index.canonical_chapter==="GEN.2","chapter forward");
 h=harness({book:"GEN",chapter:2,verse:1},25);await h.prev.events.click();assert(h.state.chapter===1&&h.state.verse===31,"chapter backward");
 h=harness({book:"GEN",chapter:50,verse:26},26);await h.next.events.click();assert(h.state.book==="EXO"&&h.state.chapter===1&&h.state.verse===1,"book forward");
 h=harness({book:"GEN",chapter:1,verse:31},31,{fail:true});await h.next.events.click();assert(h.state.chapter===1&&h.state.verse===31&&!h.status.hidden&&!h.next.disabled,"failed load preserves selection");
 h=harness({book:"GEN",chapter:1,verse:31},31,{defer:true});const pending=h.next.events.click();await h.next.events.click();assert(h.next.disabled,"busy");h.ctx.cancel();h.release();await pending;assert(h.state.chapter===1&&h.state.verse===31&&!h.calls.some(x=>x[0]==="select"),"cancel and rapid repeat");
 assert(html.includes("if(!keepStudy){modernStudyVerse=0;betaCloseSheet();}")&&sibling.includes("if(!keepStudy){modernStudyVerse=0;betaCloseSheet();}"),"non-commentary navigation unchanged");
 assert(html.includes("activeAuthor?.verseNavigation&&!document.body.classList.contains('desktop-workspace')")&&sibling.includes("activeAuthor?.verseNavigation&&!document.body.classList.contains('desktop-workspace')"),"mobile close returns to destination tools; desktop Clear unchanged");
 return {adjacentCases:cases.length,adapterScenarios:6};
}
if(require.main===module){const dir=path.resolve(__dirname,"..");verify(fs.readFileSync(path.join(dir,"commentary-verse-nav.js"),"utf8"),fs.readFileSync(path.join(dir,"index.html"),"utf8"),fs.readFileSync(path.join(dir,"../mobile-bible-sotw/index.html"),"utf8")).then(console.log).catch(e=>{console.error(e);process.exitCode=1;});}
module.exports={verify};
