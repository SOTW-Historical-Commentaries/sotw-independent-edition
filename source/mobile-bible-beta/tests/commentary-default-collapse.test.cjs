/* Default disclosure regression, using actual published Jacob navigation. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'..'),root={};
new Function('globalThis',fs.readFileSync(path.join(base,'native-commentary.js'),'utf8'))(root);
function verify(api,entry,navigation){
 class N{
  constructor(tag,value=''){this.tagName=tag;this.value=value;this.children=[];this.ownerDocument=doc;this.className='';this.open=false;this.dataset={};this.style={};this.events={};}
  set textContent(v){this.value=v;this.children=[];}get textContent(){return this.value+this.children.map(c=>c.textContent).join('');}
  append(...n){this.children.push(...n);}setAttribute(){}addEventListener(k,f){this.events[k]=f;}
 }
 const doc={createElement:t=>new N(t),createTextNode:t=>new N('#text',t)},mount=doc.createElement('div');
 const p=api.render(mount,entry.commentary,entry,'jacob-lannom',navigation);
 const flat=n=>[n,...n.children.flatMap(flat)],nodes=flat(mount),sections=nodes.filter(n=>n.tagName==='details');
 if(sections.length!==navigation.sections.length||sections.some(n=>n.open))throw Error('Expected every initial commentary disclosure closed');
 if(p.sections.map(s=>p.text.slice(s.start,s.end)).join('')!==entry.commentary)throw Error('Commentary altered');
 const control=nodes.find(n=>n.className==='native-expand-all');
 if(control){control.events.click();if(!sections.every(n=>n.open))throw Error('Expand all');control.events.click();if(sections.some(n=>n.open))throw Error('Collapse all');}
 return sections.length;
}
if(require.main===module){
 const read=p=>JSON.parse(fs.readFileSync(path.join(base,'..','api/jacob-lannom/v1',p),'utf8'));
 const entries=read('current-commentary.json').entries;
 let sections=0;for(const scope of ['ROM.12.18','ROM.12.21','ROM.13.1']){
  const e=entries.find(e=>e.scopeKey===scope),nav=read('navigation/'+scope+'.json');sections+=verify(root.SOTWNativeCommentary,e,nav);
 }
 assert(sections>0);console.log({scopes:3,sections,initiallyCollapsed:true});
}
module.exports={verify};
