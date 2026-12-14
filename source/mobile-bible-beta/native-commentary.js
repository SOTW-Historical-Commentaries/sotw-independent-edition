/* Native commentary navigation, read-only presentation. */
(function nativeReader(root){
"use strict";
const names="Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(" ");
const codes="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const alias=new Map([...names.map((x,i)=>[x.toLowerCase(),codes[i]]),...codes.map(x=>[x.toLowerCase(),x])]);
const attr=(tag,n)=>tag.match(new RegExp("\\b"+n+"\\s*=\\s*([\"'])(.*?)\\1","i"))?.[2]||"";
function decode(s){return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(all,a)=>{if(a[0]==="#"){const n=a[1].toLowerCase()==="x"?parseInt(a.slice(2),16):Number(a.slice(1));return n>=0&&n<=0x10ffff?String.fromCodePoint(n):all;}return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:"\u00a0"}[a.toLowerCase()]||all;});}
function indexed(s){let key="",offsets=[];for(let i=0;i<s.length;i++)if(!/\s/u.test(s[i])){key+=s[i];offsets.push(i);}return {key,offsets};}
/* Source milestones determine structure. Exact projection onto the accepted
 * reader string preserves its text; no prose-based paragraph detection. */
function nativeSpans(text,entry){
 const whole=entry?.content_osis,span=entry?.reader_source_character_span,candidates=[];
 if(typeof whole==="string"&&Array.isArray(span)&&span.length===2&&Number.isInteger(span[0])&&Number.isInteger(span[1])&&span[0]>=0&&span[1]<=whole.length&&span[1]>span[0])candidates.push(whole.slice(...span));
 if(typeof entry?.reader_content_osis==="string")candidates.push(entry.reader_content_osis);
 if(typeof whole==="string")candidates.push(whole);
 const ix=indexed(text);if(!ix.key)return {tags:[],breaks:[],matched:false};
 const tagged=new Set(["title","hi","reference","note","foreign","q","l","lg","p","list","item","table","row","cell","seg","name","a","w","divinename","quote"]);
 const blocks=new Set(["title","p","l","lg","list","item","table","row","cell","quote"]);
 for(const raw of new Set(candidates))for(const rounds of [1,2]){
  let key="",stack=[],tags=[],breaks=[];
  const boundary=(type,tag)=>breaks.push({pos:key.length,type,inNote:stack.some(s=>s.name==="note"),align:attr(tag,"align"),rend:attr(tag,"rend"),subType:attr(tag,"subType"),level:attr(tag,"level")});
  for(const m of raw.matchAll(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)){
   const part=m[0];
   if(part[0]!=="<"){let decoded=part;for(let i=0;i<rounds;i++)decoded=decode(decoded);key+=indexed(decoded).key;continue;}
   const t=/^<\s*(\/?)\s*([\w:-]+)/.exec(part);if(!t)continue;
   const name=t[2].toLowerCase(),type=attr(part,"type"),self=/\/\s*>$/.test(part);
   if(name==="div"&&(type==="x-p"||type==="paragraph"||type==="x-indent"||type==="x-blockquote")){
    if(attr(part,"sID")||!t[1]&&!self&&!attr(part,"eID"))boundary(type,part);
    else if(attr(part,"eID")||t[1])boundary("end",part);
    continue;
   }
   if(name==="lb"||name==="br"){boundary("line",part);continue;}
   if(!tagged.has(name))continue;
   if(t[1]){
    const i=stack.map(s=>s.name).lastIndexOf(name);if(i<0)continue;
    const top=stack.splice(i,1)[0];if(key.length>top.start)tags.push({...top,end:key.length});
    if(blocks.has(name))boundary("end",part);
   }else{
    if(blocks.has(name))boundary(name,part);
    if(!self)stack.push({name,start:key.length,type,ref:attr(part,"osisRef"),label:attr(part,"n"),lang:attr(part,"xml:lang"),align:attr(part,"align"),rend:attr(part,"rend"),level:attr(part,"level")});
   }
  }
  const at=key.indexOf(ix.key);
  if(at<0||key.indexOf(ix.key,at+1)!==-1)continue;
  const toStart=n=>n<=at?0:n>=at+ix.key.length?text.length:ix.offsets[n-at];
  const toEnd=n=>n<=at?0:n>=at+ix.key.length?text.length:ix.offsets[n-at-1]+1;
  const mapped=tags.filter(s=>s.start>=at&&s.end<=at+ix.key.length&&s.end>s.start).map(s=>({...s,start:toStart(s.start),end:toEnd(s.end)})).sort((a,b)=>a.start-b.start||b.end-a.end);
  const bound=breaks.filter(b=>b.pos>=at&&b.pos<=at+ix.key.length).map(b=>({...b,pos:toStart(b.pos)}));
  const unique=new Map();for(const b of bound){if(!unique.has(b.pos)||unique.get(b.pos).inNote&&!b.inNote||unique.get(b.pos).inNote===b.inNote&&b.type!=="end")unique.set(b.pos,b);}
  return {tags:mapped,breaks:[...unique.values()].sort((a,b)=>a.pos-b.pos),matched:true};
 }
 return {tags:[],breaks:[],matched:false};
}
function structuredParagraphs(text,breaks,notes){
 const points=new Map([[0,{pos:0,type:"start"}],[text.length,{pos:text.length,type:"end"}]]);
 for(const b of breaks)if(!b.inNote&&!notes.some(n=>b.pos>n.start&&b.pos<n.end))points.set(b.pos,b);
 const bounds=[...points.keys()].sort((a,b)=>a-b),out=[];
 for(let i=0;i<bounds.length-1;i++){
  const start=bounds[i],end=bounds[i+1];
  if(!text.slice(start,end).trim()){if(out.length)out[out.length-1].end=end;continue;}
  out.push({start,end,...points.get(start)});
 }
 if(out.length)out[0].start=0;
 return out;
}
function paragraphs(text){const out=[];let at=0;for(const m of text.matchAll(/\n[ \t\r]*\n(?:[ \t\r]*\n)*/g)){const end=m.index+m[0].length;if(text.slice(at,end).trim())out.push({start:at,end});at=end;}if(at<text.length){if(text.slice(at).trim())out.push({start:at,end:text.length});else if(out.length)out[out.length-1].end=text.length;}return out.length?out:[{start:0,end:text.length}];}
function excerpt(s,max=90){const t=s.trim().replace(/\s+/g," ");if(t.length<=max)return t;const i=t.lastIndexOf(" ",max);return t.slice(0,i>25?i:max)+"…";}
/* Keep the validated flat source ranges; parent pointers only control the
 * rendered tree. Printed outlines are scoped to their actual lead-in or
 * higher-level outline. Do not infer nesting from paragraph length. */
function historicalHierarchy(sections,text,tags,breaks,author){
 const mark=s=>{
  const raw=text.slice(s.start,s.end).trim();
  let m=raw.match(/^([IVXLCDM]+)\.\s/);if(m)return {rank:1,n:m[1],roman:true};
  m=raw.match(/^(\d+)\.\s/);if(m)return {rank:2,n:+m[1]};
  m=raw.match(/^\((\d+)\.?\)\s/);if(m)return {rank:3,n:+m[1]};
  m=raw.match(/^\[(\d+)\.?\]\s/);if(m)return {rank:4,n:+m[1]};
  m=raw.match(/^\(([a-z])\)\s/);if(m)return {rank:4,n:m[1]};
  return null;
 };
 const markers=sections.map(mark);
 const stack=[];
 const promote=(i)=>{const s=sections[i];if(s.kind==="plain"){s.kind="exposition";s.label=excerpt(text.slice(s.start,s.end));}};
 const attach=(i,parent)=>{if(parent<0||parent>=i)return;promote(parent);promote(i);sections[i].parent=parent;sections[i].depth=(sections[parent].depth||0)+1;};
 const leadIn=s=>/\b(?:reasons?|points?|particulars?|observations?|things?|remarks?|considerations?|arguments?|heads?|instances?|cases?|questions?|ways?|divisions?)\s*[.:;—–-]?\s*$/i.test(text.slice(s.start,s.end).trim())||/[:—–]\s*$/.test(text.slice(s.start,s.end));
 for(let i=0;i<sections.length;i++){
  const s=sections[i],m=markers[i];
  if(s.kind==="title"||s.kind==="quotation"){stack.length=0;continue;}
  // Explicit list containment takes precedence over printed markers.
  const list=tags.filter(t=>t.name==="list"&&t.start<=s.start&&t.end>=s.end).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0];
  if(list){
   const lead=sections.findIndex((p,j)=>j<i&&p.start<list.start&&p.end>=list.start&&p.kind!=="title"&&p.kind!=="quotation");
   if(lead>=0){attach(i,lead);continue;}
  }
  if(!m){stack.length=0;continue;}
  while(stack.length&&stack[stack.length-1].rank>=m.rank)stack.pop();
  // Roman headings are top-level. Lower printed ranks belong to the
  // preceding explicit outline, or to a lead-in announcing a sequence.
  let parent=stack.length?stack[stack.length-1].index:-1;
  if(m.rank===1)parent=-1;
  if(m.rank===2&&parent<0){
   const prev=sections[i-1],pm=markers[i-1],next=markers[i+1];
   if(m.n===1&&prev&&!pm&&prev.kind!=="title"&&prev.kind!=="quotation"&&leadIn(prev)&&next?.rank===2&&next.n===2){
    stack.push({rank:1,index:i-1});parent=i-1;
   }
  }
  if(parent>=0)attach(i,parent);
  stack.push({rank:m.rank,index:i});
 }
 return sections;
}
function plan(body,entry,author,navigation){
 const text=String(body||"").trim(),native=nativeSpans(text,entry),tags=native.tags,notes=[],sections=[];
 const add=(start,end,label,kind="exposition",extra={})=>{if(end>start)sections.push({start,end,label,kind,...extra});};
 for(const t of tags.filter(t=>t.name==="note")){if(notes.some(n=>n.start<=t.start&&n.end>=t.end))continue;notes.push({...t,label:t.label||String(notes.length+1),kind:/^crossReference$/i.test(t.type)?"citation":"footnote"});}
 const paras=native.matched&&native.breaks.length?structuredParagraphs(text,native.breaks,notes):paragraphs(text);
 let end=text.length,start=0;
 // HelloAO Gill stores original literal paragraph breaks and lettered notes.
 if(author==="john-gill"&&Array.isArray(entry?.content_parts)){
  const tail=paras.find(p=>/^\s*\([a-z]\)\s+\S/.test(text.slice(p.start,p.end))&&p.start>0);
  if(tail){const ms=[...text.slice(tail.start).matchAll(/\(([a-z])\)\s+(?=\S)/g)];
   if(ms.length&&ms.every((m,i)=>text.slice(0,tail.start).includes("("+m[1]+")")&&(!i||m[1]>ms[i-1][1]))){
    end=tail.start;for(let i=0;i<ms.length;i++){const m=ms[i],a=i?tail.start+m.index:tail.start,b=i+1<ms.length?tail.start+ms[i+1].index:text.length,body=text.slice(a,b);
     notes.push({start:a,end:b,label:m[1],kind:/\b(?:Vid\.|Operibus|Miscell\.|lib\.|par\.|cap\.|c\.|l\.|p\.|Ib\.|fol\.|sect\.)/.test(body)&&body.length<240?"citation":"footnote",tail:true});}
   }
  }
 }
 const ps=paras.filter(p=>p.start<end).map(p=>({...p,end:Math.min(p.end,end)}));
 const outsideNote=t=>!notes.some(n=>n.start<=t.start&&n.end>=t.end);
 const labelFor=(p)=>{
  const s=text.slice(p.start,p.end).trim();
  const leading=tags.filter(t=>outsideNote(t)&&t.start>=p.start&&t.end<=p.end&&["title","hi"].includes(t.name)&&t.start-p.start<16&&["bold","italic","x-s","x-s3"].includes(t.type));
  if(leading.length){const h=leading.find(t=>t.type==="italic")||leading[0];if(text.slice(h.start,h.end).trim().length>2)return excerpt(text.slice(h.start,h.end));}
  if(author==="adam-clarke"||author==="keil-delitzsch"){const phrase=s.match(/^(.{3,130}?)\s[-–—]\s/u)?.[1];if(phrase)return phrase;}
  if(author==="john-gill"){const phrase=s.match(/^([\p{L}][^.!?\n]{2,130}?)(?:,\s*\.{2,}|[;:]\s|[.]\s)/u)?.[1];if(phrase)return phrase;}
  const outline=s.match(/^((?:[IVXLCDM]+\.|\d+\.|\(\d+\.?\)|\[\d+\.?\])\s+[^;:.!?]{3,125})/u)?.[1];
  return excerpt(outline||s);
 };
 for(const p of ps){
  if(p.start!==start)break;
  const title=tags.find(t=>t.name==="title"&&t.start>=p.start&&t.end<=p.end&&text.slice(p.start,t.start).trim()===""&&text.slice(t.end,p.end).trim()==="");
  if(title){add(p.start,p.end,"","title",{align:title.align||title.rend});start=p.end;continue;}
  if(author==="matthew-henry"){
   const nums=tags.filter(t=>t.name==="hi"&&t.type==="super"&&t.start>=p.start&&t.end<=p.end).map(t=>Number(text.slice(t.start,t.end).trim())),a=Number(entry.start_verse),b=Number(entry.end_verse);
   if(Number.isInteger(a)&&Number.isInteger(b)&&b>=a&&nums.length===b-a+1&&nums.every((n,i)=>n===a+i)&&new RegExp("^\\s*"+a+"\\s").test(text.slice(p.start,p.end))){add(p.start,p.end,"Scripture Quotation","quotation");start=p.end;continue;}
  }
  const standalone=tags.find(t=>outsideNote(t)&&["hi","reference"].includes(t.name)&&t.start>=p.start&&t.end<=p.end&&text.slice(p.start,t.start).trim()===""&&text.slice(t.end,p.end).trim()==="");
  if(standalone&&(/^(?:Verse\s+\d+|\d+(?:-\d+)?\.?)$/i.test(text.slice(p.start,p.end).trim())||standalone.name==="reference"&&author==="keil-delitzsch")){add(p.start,p.end,"","title");start=p.end;continue;}
  break;
 }
 if(start<end){
  const remaining=ps.filter(p=>p.end>start).map(p=>({...p,start:Math.max(start,p.start)}));
  if(author==="matthew-henry"&&native.matched&&remaining.length===1){
   // Explicit printed sequential outline within a single native paragraph.
   const pts=[...text.slice(start,end).matchAll(/(?:^|\s)([1-9]\d?)\.\s+That\b/g)];
   if(pts.length>=2&&pts.every((m,i)=>Number(m[1])===i+1)){
    const ix=pts.map(m=>start+m.index+(/\s/.test(m[0][0])?1:0));add(start,ix[0],"","plain");
    ix.forEach((a,i)=>{const b=ix[i+1]??end,s=text.slice(a,b);add(a,b,excerpt(s.match(/^\d+\.\s+That\b[^;:.!?]{8,150}/)?.[0]||s));});start=end;
   }
  }
  if(start<end){
   if(remaining.length>1&&end-start>=850){
    const groups=[];
    for(const p of remaining){
     const s=text.slice(p.start,p.end).trim();
     const heading=tags.some(t=>outsideNote(t)&&t.start>=p.start&&t.start-p.start<16&&(t.name==="title"||t.name==="hi"&&["bold","italic"].includes(t.type)));
     const numbered=/^(?:[IVXLCDM]+\.|\d+\.|\(\d+\.?\)|\[\d+\.?\])\s/u.test(s);
     const explicit=heading||numbered||author==="john-gill"&&/^[\p{L}][^.!?\n]{2,130}(?:,\s*\.{2,}|[;:]\s|[.]\s)/u.test(s);
     if(groups.length&&!explicit&&s.length<320){groups[groups.length-1].end=p.end;continue;}
     groups.push({...p,label:labelFor(p),explicit});
    }
    for(const p of groups){
     const s=text.slice(p.start,p.end).trim(),isTitle=tags.some(t=>t.name==="title"&&t.start>=p.start&&t.end<=p.end&&text.slice(p.start,t.start).trim()===""&&text.slice(t.end,p.end).trim()==="");
     add(p.start,p.end,isTitle?"":p.label,isTitle?"title":s.length<80?"plain":"exposition",{level:/^\[/.test(s)?3:/^\(/.test(s)?2:/^\d+\./.test(s)&&author==="matthew-henry"?1:0,align:p.align||p.rend});
    }
   }else if(end-start>=850&&remaining.length===1)add(start,end,labelFor(remaining[0]),"exposition");
   else add(start,end,"","plain");
  }
 }
 if(end-start>=850||sections.some(s=>s.kind==="exposition"))historicalHierarchy(sections,text,tags,native.breaks,author);
 const ranges=[...sections,...notes.filter(n=>n.tail)].sort((a,b)=>a.start-b.start);let cursor=0,ok=true;
 for(const r of ranges){if(r.start!==cursor||r.end<=r.start||r.end>text.length){ok=false;break;}cursor=r.end;}
 if(!ok||cursor!==text.length||ranges.map(r=>text.slice(r.start,r.end)).join("")!==text||notes.some((n,i)=>n.start<0||n.end>text.length||n.end<=n.start||(i&&n.start<notes[i-1].end)||!n.tail&&!sections.some(s=>s.start<=n.start&&s.end>=n.end)))return {text,sections:[{start:0,end:text.length,label:"",kind:"plain"}],notes:[],tags:[],breaks:[],valid:false,sourceStructured:false};
 return {text,sections,notes,tags,breaks:native.matched?native.breaks:paras.map(p=>({pos:p.start,type:"paragraph"})),valid:true,sourceStructured:native.matched};
}
function scopes(ref){
 const tokens=String(ref||"").replace(/^Bible:/i,"").trim().split(/\s+/),out=[];
 for(const token of tokens){const m=/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:-(?:([1-3]?[A-Za-z]+)\.(\d+)\.)?(\d+))?$/.exec(token);if(!m)return [];
  const b=alias.get(m[1].toLowerCase()),c=Number(m[2]),a=Number(m[3]),z=Number(m[6]||a);
  if(!b||!c||a<1||z<a||z>176||m[4]&&(alias.get(m[4].toLowerCase())!==b||Number(m[5])!==c))return [];
  for(let v=a;v<=z;v++){const s=b+"."+c+"."+v;if(!root.SOTWScriptureLinks?.parse(s))return [];out.push(s);}
 }
 return [...new Set(out)];
}
function render(unit,bodyText,entry,author,navigation){
 const p=plan(bodyText,entry,author,navigation),doc=unit.ownerDocument,mount=doc.createElement("div");mount.className="native-commentary";
 const disclosures=[],targets=new Map(),make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 function detail(parent,label,kind,open=false){const d=make("details","commentary-section native-"+kind),s=make("summary","",label),c=make("div","commentary-section-content");d.open=open;d.append(s,c);parent.append(d);return {d,c};}
 function link(parent,raw,ref){const s=scopes(ref);if(!s.length||!root.SOTWDiscoveryCore?.renderCitation){parent.append(doc.createTextNode(raw));return;}
  const host=make("span","native-scripture-link");if(!root.SOTWDiscoveryCore.renderCitation(host,{raw,scopes:s})){parent.append(doc.createTextNode(raw));return;}
  const b=host.querySelector(".discovery-inline-trigger");if(b)b.textContent=raw;parent.append(host);
 }
 function marker(parent,n,raw){const b=make("button","native-note-marker",raw||"["+n.label+"]");b.type="button";b.setAttribute("aria-label","Open note "+n.label);b.addEventListener("click",()=>{const t=targets.get(n);if(!t)return;t.group.open=true;t.item.open=true;t.item.scrollIntoView({block:"nearest"});t.item.querySelector("summary")?.focus({preventScroll:true});});parent.append(b);}
 function textNodes(parent,raw,insideNote){
  // Explicit full book names in flattened Gill text only. Unresolved references stay plain.
  if(author==="john-gill"&&root.SOTWScriptureLinks?.label){
   const full=codes.map(code=>[root.SOTWScriptureLinks.label(code+".1.1").replace(/ 1:1$/,""),code]).sort((a,b)=>b[0].length-a[0].length);
   full.push(["Psalm","PSA"]);const lookup=new Map(full.map(([n,c])=>[n.toLowerCase(),c]));
   const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
   const re=new RegExp("\\b("+full.map(([n])=>esc(n)).join("|")+")\\s+(\\d+):(\\d+)(?:[-–](\\d+))?\\b|\\(([a-z])\\)","gi");let cursor=0;
   for(const m of raw.matchAll(re)){const note=!insideNote&&m[5]?p.notes.find(n=>n.tail&&n.label===m[5]):null;if(!m[1]&&!note)continue;
    parent.append(doc.createTextNode(raw.slice(cursor,m.index)));
    if(note)marker(parent,note,m[0]);else link(parent,m[0],lookup.get(m[1].toLowerCase())+"."+m[2]+"."+m[3]+(m[4]?"-"+m[4]:""));
    cursor=m.index+m[0].length;
   }parent.append(doc.createTextNode(raw.slice(cursor)));return;
  }
  parent.append(doc.createTextNode(raw));
 }
 function slice(parent,a,b,insideNote=false){
  if(b<=a)return;
  const noteSpans=insideNote?[]:p.notes.filter(n=>!n.tail&&n.start>=a&&n.end<=b);
  const refs=p.tags.filter(t=>t.name==="reference"&&t.start>=a&&t.end<=b&&!noteSpans.some(n=>n.start<=t.start&&n.end>=t.end));
  const cuts=new Set([a,b]);for(const t of [...refs,...noteSpans,...p.tags.filter(t=>["hi","foreign"].includes(t.name))])if(t.start<b&&t.end>a){cuts.add(Math.max(a,t.start));cuts.add(Math.min(b,t.end));}
  const offsets=[...cuts].sort((x,y)=>x-y);
  for(let i=0;i<offsets.length-1;i++){const start=offsets[i],end=offsets[i+1],raw=p.text.slice(start,end),n=noteSpans.find(n=>n.start<=start&&n.end>=end);
   if(n){if(start===n.start)marker(parent,n);continue;}
   const ref=refs.find(r=>r.start<=start&&r.end>=end);if(ref){if(start===ref.start)link(parent,p.text.slice(ref.start,ref.end),ref.ref);continue;}
   const styles=p.tags.filter(t=>t.start<=start&&t.end>=end&&["hi","foreign"].includes(t.name));if(!styles.length){textNodes(parent,raw,insideNote);continue;}
   let node=doc.createTextNode(raw);for(const t of styles){const type=t.name==="foreign"?"span":({italic:"em",bold:"strong",super:"sup",sub:"sub","small-caps":"span",underline:"u","line-through":"s",strike:"s"})[t.type];if(!type)continue;const el=make(type,t.type==="small-caps"?"native-smallcaps":"");if(t.lang&&/^[a-z]{2,8}(?:-[a-z0-9]+)*$/i.test(t.lang))el.lang=t.lang;el.append(node);node=el;}parent.append(node);
  }
 }
 function sourceRange(parent,a,b,insideNote=false){
  const boundaries=(p.breaks||[]).filter(x=>x.pos>a&&x.pos<b&&(insideNote||!x.inNote&&!p.notes.some(n=>x.pos>n.start&&x.pos<n.end)));
  const cuts=[a,...boundaries.map(x=>x.pos),b];
  if(cuts.length===2){slice(parent,a,b,insideNote);return;}
  for(let i=0;i<cuts.length-1;i++){
   const start=cuts[i],end=cuts[i+1],raw=p.text.slice(start,end);
   if(!raw.trim()){parent.append(doc.createTextNode(raw));continue;}
   const q=make("div","native-source-paragraph");
   const meta=(p.breaks||[]).find(x=>x.pos===start);
   if(meta&&["center","right","left","justify"].includes(meta.align||meta.rend))q.style.textAlign=meta.align||meta.rend;
   if(meta?.type==="x-indent")q.classList.add("native-source-indent");
   if(meta?.type==="line"||meta?.type==="l")q.classList.add("native-source-line");
   slice(q,start,end,insideNote);parent.append(q);
  }
 }
 const exp=p.sections.filter(s=>s.kind==="exposition"&&s.label),compact=exp.length>0&&p.text.length>=850;
 if(compact&&exp.length>1){const bar=make("div","native-commentary-controls"),b=make("button","native-expand-all","Expand all");b.type="button";bar.append(b);mount.append(bar);
  const sync=()=>{b.textContent=disclosures.length&&disclosures.every(d=>d.open)?"Collapse all":"Expand all";};b.addEventListener("click",()=>{const open=!disclosures.every(d=>d.open);disclosures.forEach(d=>{d.open=open;});sync();});mount.addEventListener("toggle",sync,true);
 }
 const sectionContents=new Map();
 for(const [index,s] of p.sections.entries()){const parent=Number.isInteger(s.parent)?sectionContents.get(s.parent)||mount:mount;let target=parent;
  if(s.kind==="title"){target=make("h4","native-source-title");parent.append(target);}
  else if(s.kind==="quotation")target=detail(parent,s.label,"quotation").c;
  else if(s.kind==="exposition"&&compact){const d=detail(parent,s.label,"exposition");if(s.depth)d.d.dataset.outlineLevel=String(s.depth);disclosures.push(d.d);target=d.c;sectionContents.set(index,target);}
  const copy=make(s.kind==="title"?"span":"div","copy native-copy");if(["center","right","left","justify"].includes(s.align))target.style.textAlign=s.align;sourceRange(copy,s.start,s.end);target.append(copy);
 }
 for(const [kind,label] of [["footnote","Footnotes"],["citation","Citation notes"]]){
  const ns=p.notes.filter(n=>n.kind===kind);if(!ns.length)continue;const group=detail(mount,label+" ("+ns.length+")","notes");
  for(const n of ns){const item=detail(group.c,"Note "+n.label,"note");targets.set(n,{group:group.d,item:item.d});const copy=make("div","copy native-copy");sourceRange(copy,n.start,n.end,true);item.c.append(copy);}
 }
 unit.append(mount);return p;
}
root.SOTWNativeCommentary={plan,render,scopes};
})(globalThis);
