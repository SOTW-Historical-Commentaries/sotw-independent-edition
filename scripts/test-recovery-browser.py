#!/usr/bin/env python3
"""Browser recovery smoke tests. All external browser traffic is denied."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

work=Path(sys.argv[1]);report=Path(sys.argv[2])
base='http://127.0.0.1:8765'
routing=json.loads((work/'routes.json').read_text())
results=[];blocked=[];errors=[];responses=[]
def check(ok,message):
    if not ok:raise AssertionError(message)
def sample(repo,ref,pattern):
    commit=routing[repo][0] if ref=='main' else ref
    root=work/'snapshots'/repo/commit
    p=next((p for p in sorted(root.glob(pattern)) if p.is_file()),None)
    check(p is not None,'No archived sample for '+pattern)
    return 'https://raw.githubusercontent.com/'+repo+'/'+ref+'/'+p.relative_to(root).as_posix()
def run(name,fn):
    try:
        evidence=fn()
        results.append({'test':name,'status':'PASS','evidence':evidence})
        print('PASS',name,flush=True)
    except Exception as e:
        results.append({'test':name,'status':'FAIL','error':str(e)})
        print('FAIL',name,str(e),flush=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    context=browser.new_context(service_workers='block',viewport={'width':1280,'height':900})
    def route(r):
        if r.request.url.startswith(base+'/'):r.continue_()
        else:blocked.append(r.request.url);r.abort('blockedbyclient')
    context.route('**/*',route)
    page=context.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:responses.append({'url':r.url,'status':r.status}) if r.url.startswith(base+'/__raw__/') or r.url.startswith(base+'/__github_api__/') else None)
    def passage(book,chapter,verse,edition):
        page.goto(base+f'/mobile-bible-sotw/?book={book}&chapter={chapter}&verse={verse}&translation={edition}',wait_until='domcontentloaded',timeout=45000)
        page.wait_for_function("""e=>typeof state!=='undefined'&&state.bible?.edition_id===e.edition&&state.bible?.book_code===e.book&&state.bible?.chapter===e.chapter&&state.verse===e.verse""",arg={'edition':edition,'book':book,'chapter':chapter,'verse':verse},timeout=35000)
        data=page.evaluate("""()=>({book:state.book,chapter:state.chapter,verse:state.verse,edition:state.edition,text:selectedText(),index:state.index.canonical_chapter,authors:HIST.map(a=>a[0])})""")
        check(len(data['text'])>10 and 'not available' not in data['text'].lower() and 'No text' not in data['text'],'Scripture not rendered')
        check(data['index']==book+'.'+str(chapter) and len(data['authors'])==6,'Commentary index or historical authors missing')
        return {k:v for k,v in data.items() if k!='text'}
    for edition in ('ASV1901','KJV1769','BSB','WEBSTER1833'):
        for book,chapter,verse in [('GEN',1,1),('ACT',2,37)]:
            run(edition+' '+book+'.'+str(chapter),lambda b=book,c=chapter,v=verse,e=edition:passage(b,c,v,e))
    def commentary():
        evidence=[]
        # The current reader is availability-gated. Select a verse, open
        # the commentary chooser, then open each indexed author's reading unit.
        for book,chapter,verse,names in [
            ('ACT',2,37,['Matthew Henry','John Calvin','Adam Clarke','Jamieson–Fausset–Brown','John Gill']),
            ('GEN',1,1,['Keil & Delitzsch']),
        ]:
            passage(book,chapter,verse,'KJV1769')
            verse_button=page.locator(f'button.reader-verse[data-verse="{verse}"]').first
            verse_button.wait_for(state='visible',timeout=15000)
            verse_button.evaluate('(el)=>el.click()')
            page.wait_for_function("()=>document.body.classList.contains('study-open')",timeout=10000)
            launch=page.locator('#modernCommentaryMenu button.study-launch').filter(has_text='Commentary').first
            launch.wait_for(state='visible',timeout=15000)
            launch.click()
            for i,name in enumerate(names):
                choice=page.locator('#studyOverlayBody button.available-author').filter(has_text=name)
                choice.wait_for(state='visible',timeout=15000)
                choice.click()
                page.wait_for_function("""()=>document.querySelector('#studyOverlay[data-view="author"]')&&Array.from(document.querySelectorAll('#studyOverlayBody .commentary-reading-unit')).some(el=>el.innerText.trim().length>40)""",timeout=20000)
                info=page.evaluate("""()=>({author:activeAuthor?.name,units:[...document.querySelectorAll('#studyOverlayBody .commentary-reading-unit')].map(el=>el.innerText.trim().length)})""")
                check(info['author']==name and any(n>40 for n in info['units']),'Wrong author or missing passage text '+name)
                evidence.append({'book':book,'chapter':chapter,'verse':verse,**info})
                if i<len(names)-1:
                    page.locator('#studyOverlayBack').click()
        check(len(evidence)==6,'All six historical authors must render')
        return evidence
    run('Historical commentary renders from preserved source',commentary)
    def data_test(url):
        return page.evaluate("""async u=>{const r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status+' '+u);const data=await r.json();if(!data||typeof data!=='object')throw Error('Not JSON');return {keys:Object.keys(data).slice(0,8),length:JSON.stringify(data).length}}""",url)
    p1='SOTW-Original-Languages/original-language-resources';p2='SOTW-Original-Languages-2/original-language-resources';foundation='Stewards-of-the-Way/bible-foundation'
    checks=[
        ('Hebrew chapter evidence',p1,'main','study-data/v1/chapters/GEN/01.json'),
        ('Greek chapter evidence',p2,'main','study-data/v1/chapters/JHN/01.json'),
        ('Strong Hebrew lexicon',p1,'main','study-data/v1/lexicon/H/*.json'),
        ('Strong Greek lexicon',p1,'main','study-data/v1/lexicon/G/*.json'),
        ('Webster 1828',p1,'main','webster1828.json'),
        ('BSB interlinear','SOTW-BSB/-bsb-resources','main','data/bsb/helloao-interlinear/v1/chapters/JHN/01.json'),
        ('Henry compaction',p1,'ac18ece5fdf23dc947ee30bae483e24a34ac9c26','commentary-navigation/henry-compaction-v2/**/*.json'),
        ('Nave and Torrey',foundation,'c173df6faf9b2dc0c6fbcd38d8fdeb0bcec28fce','data/topics/nave-torrey/reader/v1/**/*.json'),
        ('Question and answer resources',foundation,'b4a7702a8bb1f7410514b7f44663c49ecfd25d33','data/unfoldingword/v91/**/*.json'),
        ('Approved names',foundation,'d6152251b3073a718c6cbe9e6f3d285f0b7da3f3','data/unfoldingword/v91/names/**/*.json'),
    ]
    for name,repo,ref,pattern in checks:run(name,lambda r=repo,f=ref,p=pattern:data_test(sample(r,f,p)))
    def fonts():
        return page.evaluate("""async()=>{await document.fonts.load('400 16px Literata','Genesis');await document.fonts.load('400 16px "M PLUS 1p"','Genesis');return {literata:[...document.fonts].some(f=>f.family.includes('Literata')&&f.status==='loaded'),mplus:[...document.fonts].some(f=>f.family.includes('M PLUS 1p')&&f.status==='loaded')}}""")
    def font_test():
        d=fonts();check(all(d.values()),'Local font loading failed');return d
    run('Local fonts load',font_test)
    def pdf_test():
        u=sample('SOTW-ASV-1901/asv-1901-resources','main','data/asv1901/genesis/facsimile/*.pdf')
        result=page.evaluate("""async u=>{if(!window.pdfjsLib){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/__vendor__/pdfjs/build/pdf.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)})}
        pdfjsLib.GlobalWorkerOptions.workerSrc='/__vendor__/pdfjs/build/pdf.worker.min.js';
        const local='/__raw__'+new URL(u).pathname;
        const doc=await pdfjsLib.getDocument({url:local,isEvalSupported:false,withCredentials:false}).promise;
        const p=await doc.getPage(1),v=p.getViewport({scale:0.35}),c=document.createElement('canvas');c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;const result={pages:doc.numPages,width:c.width,height:c.height,version:pdfjsLib.version};await doc.destroy();return result}""",u)
        check(result['version']=='3.11.174' and result['pages']>0 and result['width']>0,'PDF rendering failed');return result
    run('Archived ASV PDF renders locally',pdf_test)
    def absent():
        r=page.evaluate("""async()=>{const x=await fetch('/api/jacob-lannom/v1/catalog.json');const y=await fetch('/api/jake/v1/catalog.json');return {jacob:x.status,jake:y.status,body:document.body.innerText}}""")
        check(r['jacob']==404 and r['jake']==404 and 'Jacob Lannom' not in r['body'] and 'Jake Lannom' not in r['body'],'Author dependency found');return {'jacob':r['jacob'],'jake':r['jake']}
    run('Removed author API unavailable',absent)
    page.set_viewport_size({'width':390,'height':844})
    run('Mobile recovery reader',lambda:passage('JHN',1,1,'BSB'))
    page.wait_for_timeout(1200)
    run('No external browser network requests',lambda:check(not blocked,'Blocked external requests: '+str(sorted(set(blocked))[:25])))
    browser.close()
result={'status':'PASS' if all(r['status']=='PASS' for r in results) else 'FAIL','scope':'Automated isolated recovery smoke tests, not exhaustive manual UI acceptance','tests':results,'blocked_external_requests':sorted(set(blocked)),'page_errors':errors,'archived_http_responses':responses}
report.write_text(json.dumps(result,indent=2)+'\n')
print(result['status'],len([r for r in results if r['status']=='PASS']),'/',len(results),flush=True)
sys.exit(result['status']!='PASS')
