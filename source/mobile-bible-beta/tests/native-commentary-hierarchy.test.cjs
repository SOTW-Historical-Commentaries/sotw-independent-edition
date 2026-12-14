/* Cumulative historical commentary fixtures. Uses installed JSON, never edits it.
 * Run: node mobile-bible-beta/tests/native-commentary-hierarchy.test.cjs
 * Minimal DOM test double: validates ancestry and control handlers, not browser layout. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const repo=path.resolve(__dirname,"../..");
const fixtures=[
 ["genesis","11-03","GEN",1],["romans","11-12","ROM",13],["song-of-solomon","11-08","SNG",1],["esther","11-06","EST",9]
];
const authors=["matthew-henry","john-calvin","adam-clarke","john-gill","jamieson-fausset-brown","keil-delitzsch"];
function verify(root,sets,check){
 const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
 class Node{
  constructor(tag,text){this.tagName=tag;this.children=[];this.parentElement=null;this.ownerDocument=doc;this.className="";this.dataset={};this.style={};this.open=false;this.events={};this.value=text||"";this.classList={add:(c)=>{this.className+=" "+c;}};}
  append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
  set textContent(v){this.value=v;this.children=[];}get textContent(){return this.value+this.children.map(n=>n.textContent).join("");}
  setAttribute(){} addEventListener(n,f){this.events[n]=f;} scrollIntoView(){} focus(){}
  querySelector(sel){return sel==="summary"?this.children.find(n=>n.tagName==="summary")||null:null;}
 }
 const doc={createElement:t=>new Node(t),createTextNode:t=>new Node("#text",t)};
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 const cases=new Map();let count=0,structured=0;
 for(const {id,book,j} of sets)for(const e of j.entries||[]){
  if(e.reader_visible===false)continue;const body=e.reader_content_plain??e.content_plain;if(typeof body!=="string"||!body.trim())continue;
  const p=root.SOTWNativeCommentary.plan(body,e,id);count++;if(p.sourceStructured)structured++;
  fail(p.valid,"invalid "+e.entry_id);
  fail([...p.sections,...p.notes.filter(n=>n.tail)].sort((a,b)=>a.start-b.start).map(s=>p.text.slice(s.start,s.end)).join("")===body.trim(),"partition "+e.entry_id);
  for(const [i,s] of p.sections.entries())if(s.parent!==undefined)fail(s.parent<i&&p.sections[s.parent].kind==="exposition"&&s.depth===(p.sections[s.parent].depth||0)+1,"invalid parent "+e.entry_id);
  if(e.start_verse===1||id==="matthew-henry"&&book==="GEN"&&e.start_verse===3){
   const mount=doc.createElement("div");root.SOTWNativeCommentary.render(mount,body,e,id);
   const nodes=flatten(mount),exp=nodes.filter(n=>n.className.includes("native-exposition")&&n.tagName==="details"),plan=p.sections.filter(s=>s.kind==="exposition");
   fail(exp.length===plan.length,"disclosures "+id+" "+book+" "+e.start_verse);
   fail(nodes.filter(n=>n.tagName==="details").every(n=>!n.open),"initially collapsed "+id+" "+book+" "+e.start_verse);
   const byIndex=new Map();p.sections.forEach((s,i)=>{if(s.kind==="exposition")byIndex.set(i,exp[plan.indexOf(s)]);});
   for(const [i,s] of p.sections.entries())if(s.parent!==undefined){const child=byIndex.get(i),parent=byIndex.get(s.parent);let cur=child?.parentElement;while(cur&&cur!==parent)cur=cur.parentElement;fail(cur===parent,"DOM ancestry "+id+" "+s.label);}
   const control=nodes.find(n=>n.className==="native-expand-all");
   if(control){control.events.click();fail(exp.every(n=>n.open),"expand all");fail(nodes.filter(n=>/native-(quotation|notes|note)$/.test(n.className)).every(n=>!n.open),"notes/quotation expand regression");control.events.click();fail(exp.every(n=>!n.open),"collapse all");}
   cases.set(id+":"+book+":"+e.start_verse,{p,exp});
  }
 }
 const c=cases.get("adam-clarke:GEN:1").p.sections,children=c.filter(s=>/^[12]\. Because/.test(s.label));
 fail(children.length===2&&Number.isInteger(children[0].parent)&&children[0].parent===children[1].parent,"Clarke parent");
 for(const id of ["john-gill","keil-delitzsch"])fail(cases.get(id+":GEN:1").exp.length===1,"single block "+id);
 fail(cases.get("john-gill:GEN:1").p.notes.length===9,"Gill notes");
 fail(cases.get("matthew-henry:GEN:3").exp.length===6&&cases.get("matthew-henry:GEN:3").p.sections.some(s=>s.kind==="quotation"),"Henry six");
 fail(cases.get("john-calvin:ROM:1").exp.length>=3&&cases.get("john-calvin:ROM:1").p.notes.length===3,"Calvin Romans");
 fail(cases.get("jamieson-fausset-brown:ROM:1").exp.length===0,"short JFB");
 fail(cases.get("matthew-henry:ROM:1").p.sections.some(s=>s.depth>=3),"Henry nested");
 return {count,structured,rendered:cases.size};
}
if(require.main===module){
 const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(repo,"mobile-bible-beta/native-commentary.js"),"utf8"),ctx);
 const sets=fixtures.flatMap(([slug,date,book,ch])=>authors.map(id=>({id,book,j:JSON.parse(fs.readFileSync(path.join(repo,"api/v3/snapshots", "structured-"+slug+"-2026-"+date,"authors",id,book,ch+".json"),"utf8"))})));
 console.log(verify(ctx,sets));
}
module.exports={verify,fixtures,authors};
