#!/usr/bin/env python3
"""Stage the separately locked outline release. Never edit source/ or recovery/."""
import argparse, concurrent.futures, hashlib, json, re, shutil, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OVER=ROOT/'release-overlay'
LOCK=json.loads((OVER/'OUTLINE_LOCK.json').read_text())
SOURCE=ROOT/'source'
def require(ok,msg):
    if not ok: raise RuntimeError(msg)
def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def author_free(b):
    return not re.search(rb'lannom|jacob-verse|api/(?:jacob-lannom|jake)(?:/|["\x27])',b,re.I)
def source_data(rec,allow_import):
    name=rec['name']
    require(re.fullmatch(r'[a-z0-9-]+\.json',name),'Invalid name')
    p=OVER/'api/outlines/v1'/name
    if not p.exists():
        require(allow_import,'Missing local locked outline: '+name)
        url='https://raw.githubusercontent.com/'+LOCK['upstream_repository']+'/'+LOCK['upstream_commit']+'/api/outlines/v1/'+name
        with urllib.request.urlopen(url,timeout=60) as response: b=response.read(rec['bytes']+1)
        require(len(b)==rec['bytes'] and blob(b)==rec['git_blob'] and author_free(b),'Imported bytes mismatch: '+name)
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    b=p.read_bytes()
    require(len(b)==rec['bytes'] and blob(b)==rec['git_blob'] and author_free(b),'Local outline bytes mismatch: '+name)
    return name,json.loads(b)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('site',type=Path)
    parser.add_argument('--import-missing',action='store_true')
    args=parser.parse_args()
    site=args.site.resolve()
    require(site.is_dir() and site!=SOURCE and SOURCE not in site.parents,'Unsafe stage destination')
    require(hashlib.sha256((SOURCE/'SHA256SUMS.txt').read_bytes()).hexdigest()==LOCK['source_snapshot_manifest_sha256'],'Recovery source manifest changed')
    require(not (site/'api/jacob-lannom').exists() and not (site/'api/jake').exists(),'Author data found')
    js=(OVER/'outline-mode.js').read_bytes()
    require(blob(js)==LOCK['independent_outline_js_blob'] and author_free(js),'Outline JS mismatch')
    records=LOCK['files']
    require(len(records)==68 and len({r['name'] for r in records})==68,'Invalid data lock')
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        data=dict(pool.map(lambda r:source_data(r,args.import_missing),records))
    require({p.name for p in (OVER/'api/outlines/v1').iterdir()}==set(data),'Unexpected overlay data file')
    cat=data['catalog.json'];report=data['validation.json']
    require(cat['source_id']=='berean-book-outlines' and cat['coverage']=={'available':66,'total':66} and len(cat['books'])==66,'Incomplete catalog')
    require(report['navigation_status_counts']=={'canonical_index_verified':3474} and report['unresolved_navigation']==[] and len(report['authorized_corrections'])==3,'Unresolved source ranges')
    indexes={}
    for key,e in report['chapter_index_evidence'].items():
        path=Path(e['path'])
        require(not path.is_absolute() and '..' not in path.parts and str(path).startswith('api/v3/snapshots/'),'Unsafe chapter path')
        b=(SOURCE/path).read_bytes();idx=json.loads(b)
        require(idx['canonical_chapter']==key and int(idx['verse_count'])==e['verse_count'],'Independent canonical index mismatch: '+key)
        indexes[key]=int(idx['verse_count'])
    require(len(indexes)==1034,'Chapter evidence count')
    count=0
    for entry in cat['books']:
        book=data[entry['path']];require(book['book_code']==entry['book_code'] and book['source_id']==cat['source_id'] and book['translation_independent'] is True,'Book identity mismatch')
        require(blob((OVER/'api/outlines/v1'/entry['path']).read_bytes())==entry['git_blob_sha'] and len(book['nodes'])==entry['node_count'],'Book blob/count mismatch')
        seen={}
        for n in book['nodes']:
            require(n['id'] not in seen and (n['parent_id'] is None or n['parent_id'] in seen),'Hierarchy mismatch')
            seen[n['id']]=n
            ends=[]
            for name in ('start_verse_id','end_verse_id'):
                code,ch,vs=n['range'][name].split('.');ch=int(ch);vs=int(vs)
                require(code==book['book_code'] and 1<=vs<=indexes[code+'.'+str(ch)],'Invalid range: '+n['id'])
                ends.append((ch,vs))
            require(ends[0]<=ends[1] and n['navigation']['status']=='canonical_index_verified','Invalid navigation: '+n['id'])
            count+=1
    require(count==3474,'Outline node total mismatch')
    print('PASS: 66 books, 3,474 ranges, 1,034 independent chapter indexes; 68 pinned outline files; no author payload',flush=True)
    target=site/'api/outlines/v1'
    require(not target.exists(),'Unexpected existing outline data')
    shutil.copytree(OVER/'api/outlines/v1',target)
    html=site/'mobile-bible-sotw/index.html';sw=site/'mobile-bible-sotw/sw.js'
    require(blob((SOURCE/'mobile-bible-sotw/index.html').read_bytes())==LOCK['base_html_blob'] and blob((SOURCE/'mobile-bible-sotw/sw.js').read_bytes())==LOCK['base_sw_blob'],'Independent entrypoint changed')
    t=html.read_text(encoding='utf-8')
    require(author_free(t.encode()),'Unexpected author markup in staged reader')
    old='This commitment to freely distributing Scripture closely reflects the mission of Servants of the Way and is an important reason for its inclusion in our library."]]);'
    new='This commitment to freely distributing Scripture closely reflects the mission of Servants of the Way and is an important reason for its inclusion in our library.","The book-level Outline view uses the public-domain Berean Book Outlines. Original headings and references are preserved in source metadata; three authorized reference corrections restore valid navigation. Outline navigation is independent of the selected Bible translation."]]);'
    require(t.count(old)==1 and t.count('</body>')==1,'Attribution/entrypoint mismatch')
    t=t.replace(old,new).replace('</body>','<script src="../mobile-bible-beta/outline-mode.js?v=20261218-outline6"></script>\n</body>')
    html.write_text(t,encoding='utf-8')
    s=sw.read_text(encoding='utf-8')
    require("const PREFIX='sotw-independent-shell-';" in s and s.count("const CACHE=PREFIX+'v0090';")==1 and s.count('const SHELL=[')==1,'Unexpected cache baseline')
    s=s.replace("const CACHE=PREFIX+'v0090';","const CACHE=PREFIX+'v0097';").replace('const SHELL=[','const SHELL=["../mobile-bible-beta/outline-mode.js?v=20261218-outline6",')
    sw.write_text(s,encoding='utf-8')
    (site/'mobile-bible-beta/outline-mode.js').write_bytes(js)
    preview=(OVER/'verse-word-preview.js').read_bytes()
    require(author_free(preview),'Unexpected author payload in verse preview')
    (site/'mobile-bible-beta/verse-word-preview.js').write_bytes(preview)
    t=html.read_text(encoding='utf-8')
    require(t.count('</body>')==1,'Unexpected preview entrypoint')
    html.write_text(t.replace('</body>','<script src="../mobile-bible-beta/verse-word-preview.js?v=20261218-preview1"></script>\\n</body>'),encoding='utf-8')
    s=sw.read_text(encoding='utf-8')
    require(s.count('const SHELL=[')==1,'Unexpected preview cache baseline')
    sw.write_text(s.replace('const SHELL=[','const SHELL=["../mobile-bible-beta/verse-word-preview.js?v=20261218-preview1",'),encoding='utf-8')
    print('PASS: independent UI overlay applied; original source and recovery remain untouched',flush=True)
if __name__=='__main__': main()
