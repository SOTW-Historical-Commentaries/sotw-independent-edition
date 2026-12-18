/* Initial selected-verse preview only. The Word by Word overlay is unchanged. */
(()=>{
"use strict";
const style=document.createElement('style');
style.textContent=`
body.mobile-beta.desktop-workspace.study-open #studyBodyScroll #modernStudyVerse{display:block!important}
body.mobile-beta #studyWordDetail:has(>.verse-word-preview-close){position:relative;padding-inline-end:42px!important}
body.mobile-beta #studyWordDetail>.verse-word-preview-close{position:absolute;top:2px;right:2px;width:36px;height:36px;display:grid;place-items:center;border:0;background:transparent;color:inherit;font:400 23px/1 system-ui;cursor:pointer;padding:0;border-radius:6px}
body.mobile-beta #studyWordDetail>.verse-word-preview-close:hover{background:rgba(127,156,167,.15)}
`;
document.head.append(style);
let generation=0;
function clearPreview(){
 ++generation;
 modernStudyCard.querySelectorAll('.word-target.is-open,.webster-word.is-open').forEach(el=>el.classList.remove('is-open'));
 currentLexical=null;websterActiveWord='';betaWordDetail.replaceChildren();
}
function closeControl(btn){
 const close=document.createElement('button');
 close.type='button';close.className='verse-word-preview-close';
 close.textContent='×';close.setAttribute('aria-label','Close word preview');close.title='Close word preview';
 close.addEventListener('click',event=>{
  event.stopPropagation();clearPreview();
  if(btn.isConnected)btn.focus({preventScroll:true});
 });
 betaWordDetail.prepend(close);
}
function appendText(tag,cls,value){
 const node=document.createElement(tag);node.className=cls;node.textContent=value||'';betaWordDetail.append(node);
}
// The existing alignment resolver still determines which English tokens have
// verified source links. Replace only their initial-panel click behavior.
modernWordButton=function(token,row,index,request){
 const btn=document.createElement('button');btn.type='button';btn.className='word-target';
 btn.dataset.wordIndex=String(index);btn.textContent=token;
 btn.setAttribute('aria-label','Study source-linked word '+token);
 btn.addEventListener('click',async()=>{
  if(btn.classList.contains('is-open')){clearPreview();return;}
  clearPreview();btn.classList.add('is-open');
  const selected=generation;
  const active=()=>selected===generation&&request===modernStudyRequest&&btn.isConnected&&btn.classList.contains('is-open')&&document.body.classList.contains('study-open');
  const id=(row.strongs_ids||[]).find(x=>/^strongs:[HG]\d+$/.test(x));
  if(!id){clearPreview();return;}
  const parsing=row.source_locator?.parsing_compact;
  const addMorphology=()=>{if(typeof parsing==='string'&&parsing.trim())appendText('p','word-summary-meta','Source morphology: '+parsing);};
  closeControl(btn);
  appendText('p','word-summary-title',token+' · '+id.replace('strongs:',''));
  addMorphology();
  const match=id.match(/^strongs:([HG])(\d+)$/);
  const language=match[1],num=Number(match[2]),first=Math.floor((num-1)/250)*250+1,last=Math.min(first+249,language==='H'?8674:5624);
  const pad=n=>String(n).padStart(5,'0');
  const url='https://raw.githubusercontent.com/SOTW-Original-Languages/original-language-resources/main/study-data/v1/lexicon/'+language+'/'+language+pad(first)+'-'+pad(last)+'.json';
  try{
   const data=await getJson(url);
   if(!active())return;
   const entry=data.entries?.['strongs:'+language+num]||data.entries?.[id];
   if(!entry)return;
   currentLexical={row:entry,id,english:token};
   betaWordDetail.replaceChildren();closeControl(btn);
   appendText('span','word-summary-title',token+'  ·  '+id.replace('strongs:',''));
   appendText('span','word-summary-head',entry.headword);
   appendText('span','word-summary-meta',entry.transliteration);
   addMorphology();
   appendText('p','word-summary-short',sotwQuickDisplayMeaning(entry.definitions?.concise_source_authored||'',id));
   if(sotwWebsterData)offerWebster1828(token,request);
   else getSotwWebster1828().then(()=>{if(active()&&currentLexical?.id===id)offerWebster1828(token,request);}).catch(()=>{});
  }catch{/* Keep the verified source identifier and available morphology, with dismiss control. */}
 });
 return btn;
};
})();
