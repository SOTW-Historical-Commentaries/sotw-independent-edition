(()=> {
'use strict';
const brand=document.querySelector('#modernReaderHeader .reader-brandmark');
if(!brand||document.getElementById('sotwTitlePage'))return;
const style=document.createElement('style');
style.textContent=`
#modernReaderHeader .reader-brandmark[role=button]{cursor:pointer}
#modernReaderHeader .reader-brandmark[data-title-keyboard]:focus-visible{outline:2px solid currentColor;outline-offset:4px}
#sotwTitlePage{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;box-sizing:border-box;background:#152129;color:#e5eff1;overflow:auto;overscroll-behavior:contain}
#sotwTitlePage::backdrop{background:#152129}
body.beta-light #sotwTitlePage{background:#EDF1EE;color:#234653}
body.beta-light #sotwTitlePage::backdrop{background:#EDF1EE}
#sotwTitlePage .title-leaf{box-sizing:border-box;max-width:680px;min-height:100%;margin:auto;padding:36px 24px 48px;text-align:center;background:#1d2c34;transform-origin:left center;animation:sotwLeaf .38s ease-out}
body.beta-light #sotwTitlePage .title-leaf{background:#fff}
#sotwTitlePage img{width:min(280px,78%);height:auto;margin:8px auto 22px;display:block}
#sotwTitlePage .title-logo-light{display:none}
body.beta-light #sotwTitlePage .title-logo-light{display:block}
body.beta-light #sotwTitlePage .title-logo-dark{display:none}
#sotwTitlePage h1{font:500 clamp(40px,8vw,60px)/1.15 Georgia,serif;margin:0 0 8px;color:inherit}
#sotwTitlePage h1:focus{outline:none}
#sotwTitlePage h2{font:600 19px/1.4 Georgia,serif;margin:20px 0 8px;color:inherit}
#sotwTitlePage p{font:16px/1.65 Georgia,serif;margin:4px 0;color:inherit}
#sotwTitlePage hr{width:70px;border:0;border-top:1px solid currentColor;opacity:.35;margin:22px auto}
#sotwTitlePage button{font:600 15px/1.4 system-ui;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:12px 20px;cursor:pointer;margin:20px auto 0}
#sotwTitlePage button:focus-visible{outline:2px solid currentColor;outline-offset:4px}
@keyframes sotwLeaf{from{transform:perspective(1200px) rotateY(-18deg);opacity:.4}to{transform:perspective(1200px) rotateY(0);opacity:1}}
@media(prefers-reduced-motion:reduce){#sotwTitlePage .title-leaf{animation:none}}
`;
document.head.append(style);
const page=document.createElement('dialog');page.id='sotwTitlePage';page.setAttribute('aria-labelledby','sotwTitleHeading');
page.innerHTML=`<article class="title-leaf">
<img class="title-logo-dark" src="../mobile-bible-sotw/branding/v1/SOTW_Bible_and_Name_Transparent.png" alt="Servants of the Way">
<img class="title-logo-light" src="../mobile-bible-sotw/branding/v1/Bible_and_Wordmark_Dark_Grey_4x_Transparent.png" alt="Servants of the Way">
<h1 id="sotwTitleHeading" tabindex="-1" autofocus>Holy Bible</h1><p><em>Scripture &amp; Study Resources</em></p><hr>
<h2>Public Domain Bible Translations</h2>
<p>King James Version · 1769<br>American Standard Version · 1901<br>Webster’s Bible · 1833<br>Berean Standard Bible · 2016<br><em>Released into the public domain in 2023</em></p><hr>
<h2>Original Historical Bible Archive</h2><p>American Standard Version · 1901<br>Original Printed Bible Facsimile<br><em>Certified by Princeton Theological Seminary Library</em></p><hr>
<h2>Public Domain Historical Commentaries</h2>
<p>John Calvin · 1554 (Genesis)<br>Matthew Henry · 1706–1721<br>John Gill · 1746–1766<br>Adam Clarke · 1810–1826<br>Keil &amp; Delitzsch · 1861–1891<br>Jamieson, Fausset &amp; Brown · 1871</p><hr>
<h2>Original Language Resources</h2><p>Hebrew · Greek · Aramaic<br>Strong’s References<br>Lexicons &amp; Morphology</p>
<h2>Additional Study Resources</h2><p>Webster’s Dictionary · 1828<br>Bible Topics · Scripture Questions</p><hr>
<p><em>Resources and study tools provided freely, without advertisements, by:<br>Servants of the Way</em></p>
<button type="button">Return to Scripture</button></article>`;
document.body.append(page);
brand.setAttribute('role','button');brand.tabIndex=0;brand.setAttribute('aria-label','Open Holy Bible title page');brand.setAttribute('aria-haspopup','dialog');
const open=()=>{if(!page.open){page.showModal();page.querySelector("#sotwTitleHeading").focus({preventScroll:true});page.scrollTop=0;requestAnimationFrame(()=>{if(page.open)page.scrollTop=0;});}};
let keyboard=false;
brand.addEventListener('pointerdown',()=>{keyboard=false;brand.removeAttribute('data-title-keyboard');});
brand.addEventListener('focus',()=>{if(brand.matches(':focus-visible'))brand.setAttribute('data-title-keyboard','');});
brand.addEventListener('click',e=>{keyboard=e.detail===0;open();});
page.addEventListener('pointerdown',()=>{keyboard=false;});
page.addEventListener('keydown',()=>{keyboard=true;});
brand.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();keyboard=true;open();}});
page.querySelector('button').addEventListener('click',()=>page.close());
page.querySelectorAll('img').forEach(img=>{img.addEventListener('click',()=>page.close());});
page.addEventListener('close',()=>{if(keyboard){brand.setAttribute('data-title-keyboard','');brand.focus({preventScroll:true});}else{brand.removeAttribute('data-title-keyboard');brand.blur();}});
})();
