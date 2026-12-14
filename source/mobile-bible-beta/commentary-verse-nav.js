/* Optional same-author Scripture step; no source data changes. */
(function(root){
"use strict";
function adjacent(books,p,count,delta){
 const i=books.findIndex(b=>b.code===p.book),b=books[i],v=p.verse,c=p.chapter;
 if(!b||!Number.isInteger(count)||count<1||!Number.isInteger(c)||c<1||c>b.chapterCount||!Number.isInteger(v)||v<1||v>count||![1,-1].includes(delta))return null;
 if(v+delta>=1&&v+delta<=count)return {book:b.code,chapter:c,verse:v+delta};
 if(delta===1){if(c<b.chapterCount)return {book:b.code,chapter:c+1,verse:1};if(books[i+1])return {book:books[i+1].code,chapter:1,verse:1};}
 else {if(c>1)return {book:b.code,chapter:c-1,verse:"last"};if(books[i-1])return {book:books[i-1].code,chapter:books[i-1].chapterCount,verse:"last"};}
 return null;
}
async function resolve(books,p,count,delta,load){
 const t=adjacent(books,p,count,delta);if(!t)return null;
 if(t.book===p.book&&t.chapter===p.chapter)return {...t,chapterData:null};
 const data=await load(t.book,t.chapter);
 if(!data||!Number.isInteger(data.count)||data.count<1)throw Error("Destination chapter unavailable");
 return {...t,verse:t.verse==="last"?data.count:t.verse,chapterData:data};
}
root.SOTWCommentaryVerseNav={adjacent,resolve};
})(globalThis);
