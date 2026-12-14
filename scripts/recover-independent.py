#!/usr/bin/env python3
"""Restore pinned archived resources; serve them without contacting original hosts."""
import argparse, base64, hashlib, json, os, re, shutil, subprocess, sys, tarfile, urllib.parse, zipfile
from pathlib import Path, PurePosixPath
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT=Path(__file__).resolve().parents[1]
LOCK=json.loads((ROOT/'recovery/RECOVERY_LOCK.json').read_text())
def require(ok,msg):
    if not ok:raise RuntimeError(msg)
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def safe(s):
    p=PurePosixPath(s);require(str(p)==s and not p.is_absolute() and '..' not in p.parts and '\\' not in s,'Unsafe path '+s);return p
def download(out):
    out.mkdir(parents=True,exist_ok=True)
    repo='SOTW-Historical-Commentaries/sotw-independent-edition'
    token=os.environ.get('GH_TOKEN') or subprocess.check_output(['gh','auth','token'],text=True).strip()
    for a in LOCK['assets']:
        p=out/a['name']
        if not p.exists():
            tmp=p.with_suffix(p.suffix+'.partial')
            subprocess.run(['curl','--silent','--show-error','--fail','--location','--retry','3','-H','Accept: application/octet-stream','-H','Authorization: Bearer '+token,'-o',str(tmp),f'https://api.github.com/repos/{repo}/releases/assets/{a["id"]}'],check=True)
            require(tmp.stat().st_size==a['bytes'] and sha(tmp)==a['sha256'],'Remote asset bytes mismatch '+a['name']);tmp.rename(p)
        require(p.stat().st_size==a['bytes'] and sha(p)==a['sha256'],'Asset checksum mismatch '+a['name'])
    print('PASS: 13 locked release assets verified',flush=True)
def restore(assets,work):
    require(not work.exists(),'Recovery destination already exists')
    work.mkdir(parents=True)
    for a in LOCK['assets']:
        p=assets/a['name'];require(p.stat().st_size==a['bytes'] and sha(p)==a['sha256'],'Asset mismatch '+p.name)
    index=json.loads((assets/'RECOVERY_INDEX.json').read_text())
    require(len(index['resources'])==11,'Incorrect archive count')
    routing={}
    for rec in index['resources']:
        p=assets/rec['archive'];dest=work/'snapshots'/rec['repository']/rec['commit']
        require(sha(p)==rec['sha256'],'Archive index mismatch')
        with zipfile.ZipFile(p) as z:
            meta=json.loads(z.read('SNAPSHOT.json'))
            require((meta['repository'],meta['commit'],meta['tree'])==(rec['repository'],rec['commit'],rec['tree']),'Snapshot identity mismatch')
            entries=meta['files'];require(len(entries)==rec['file_count'],'File count mismatch')
            names=['files/'+x['path'] for x in entries]+['SNAPSHOT.json'];require(sorted(names)==sorted(z.namelist()) and len(set(names))==len(names),'Archive inventory mismatch')
            for x in entries:
                path=safe(x['path']);b=z.read('files/'+str(path));require(len(b)==x['bytes'] and hashlib.sha256(b).hexdigest()==x['sha256'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['git_blob'],'Blob integrity '+str(path));t=dest/path;t.parent.mkdir(parents=True,exist_ok=True);t.write_bytes(b)
            routing.setdefault(rec['repository'],[]).append(rec['commit'])
    # First pin in the accepted index is the main baseline; immutable references remain exact.
    (work/'routes.json').write_text(json.dumps(routing,indent=2))
    source=ROOT/'source'
    require(sha(source/'SHA256SUMS.txt')==LOCK['source_manifest_sha256'],'Source lock changed')
    subprocess.run(['sha256sum','--check','--quiet','SHA256SUMS.txt'],cwd=source,check=True)
    subprocess.run([sys.executable,str(ROOT/'scripts/prepare-independent-pages.py'),str(source),str(work/'site')],check=True)
    print('PASS: all archived resource bytes restored; accepted site source unchanged',flush=True)

def vendor(work,archives):
    archives.mkdir(parents=True,exist_ok=True)
    vendor_root=work/'site'/'__vendor__';vendor_root.mkdir()
    records=[]
    offline=(archives/'VENDOR_INDEX.json').is_file()
    known={x['package']:x for x in json.loads((archives/'VENDOR_INDEX.json').read_text())} if offline else {}
    for spec in LOCK['vendor_packages']:
        package=spec['name']+'@'+spec['version']
        if offline:
            rec=known[package];p=archives/rec['archive'];require(p.stat().st_size==rec['bytes'] and sha(p)==rec['sha256'],'Archived vendor mismatch '+package)
        else:
            output=subprocess.check_output(['npm','pack',package,'--ignore-scripts','--json','--pack-destination',str(archives)],text=True)
            rec=json.loads(output)[0];p=archives/rec['filename']
        integrity='sha512-'+base64.b64encode(hashlib.sha512(p.read_bytes()).digest()).decode()
        require(rec['integrity']==integrity,'Package integrity mismatch '+package)
        dest=vendor_root/spec['folder'];dest.mkdir()
        with tarfile.open(p,'r:gz') as t:
            for m in t.getmembers():
                if m.isdir():continue
                require(m.isfile() and m.name.startswith('package/'),'Unsupported vendor entry '+m.name)
                relative=safe(m.name.removeprefix('package/'));q=dest/relative;q.parent.mkdir(parents=True,exist_ok=True)
                with t.extractfile(m) as f:q.write_bytes(f.read())
        require(any(p.name.lower().startswith(('license','ofl')) for p in dest.iterdir()),'Vendor license missing '+package)
        records.append({'package':package,'archive':p.name,'sha256':sha(p),'integrity':integrity,'bytes':p.stat().st_size})
    if offline:
        require(records==list(known.values()),'Vendor index mismatch')
        subprocess.run(['sha256sum','--check','--quiet','VENDOR_SHA256SUMS.txt'],cwd=archives,check=True)
    else:
        (archives/'VENDOR_INDEX.json').write_text(json.dumps(records,indent=2)+'\n')
        (archives/'VENDOR_SHA256SUMS.txt').write_text(''.join(sha(p)+'  '+p.name+'\n' for p in sorted(archives.iterdir()) if p.is_file() and p.name!='VENDOR_SHA256SUMS.txt'))
    # Generated recovery copy only. Replace font stylesheets with local package CSS.
    site=work/'site'
    for p in [site/'mobile-bible-sotw/index.html',site/'mobile-bible-beta/index.html']:
        if not p.exists():continue
        s=p.read_text()
        links=''.join('<link rel="stylesheet" href="/__vendor__/'+family+'/'+str(weight)+'.css">' for family,weights in [('literata',[400]),('m-plus-1p',[300,400,500,700])] for weight in weights)
        for family,weights in [('literata',[400]),('m-plus-1p',[300,400,500,700])]:
            for weight in weights:require((vendor_root/family/(str(weight)+'.css')).is_file(),'Font stylesheet missing')
        s=re.sub(r'<link\b[^>]*href=["\']https://fonts\.(?:googleapis|gstatic)\.com[^"\']*["\'][^>]*>', '',s,flags=re.I)
        bootstrap='<script src="/__recovery_bootstrap.js"></script>'
        s=re.sub(r'<head\b[^>]*>',lambda m:m.group(0)+bootstrap+links,s,count=1)
        p.write_text(s)
    fac=site/'mobile-bible-beta/asv-facsimile.js'
    s=fac.read_text()
    require("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/" in s,'PDF.js source changed')
    s=s.replace("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/","/__vendor__/pdfjs/build/")
    # Preserve PDF.js version, avoid eval on the recovery reader (CVE-2024-4367).
    require('lib.getDocument({url:pdfUrl,withCredentials:false})' in s,'PDF rendering call changed')
    s=s.replace('lib.getDocument({url:pdfUrl,withCredentials:false})','lib.getDocument({url:pdfUrl,withCredentials:false,isEvalSupported:false})')
    # Direct scan hyperlinks must resolve locally, too.
    s=s.replace("https://raw.githubusercontent.com/SOTW-ASV-1901/asv-1901-resources/main/","/__raw__/SOTW-ASV-1901/asv-1901-resources/main/")
    fac.write_text(s)
    (site/'__recovery_bootstrap.js').write_text(r"""(()=>{const original=window.fetch.bind(window);
function local(v){const u=new URL(v,location.href);if(u.hostname==='raw.githubusercontent.com')return '/__raw__'+u.pathname+u.search;
if(u.hostname==='api.github.com'&&u.pathname.startsWith('/repos/'))return '/__github_api__'+u.pathname+u.search;
return v;}
window.fetch=(input,init)=>{if(input instanceof Request){let x=local(input.url);return original(x===input.url?input:new Request(new URL(x,location.href),input),init);}return original(local(String(input)),init);};
})();""")
    print('PASS: local PDF and font assets prepared',flush=True)

def serve(work,port):
    site=work/'site';routing=json.loads((work/'routes.json').read_text())
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*a,**kw):super().__init__(*a,directory=str(site),**kw)
        def do_GET(self):
            u=urllib.parse.urlsplit(self.path)
            if u.path.startswith('/__raw__/') or u.path.startswith('/__github_api__/repos/'):
                try:
                    if u.path.startswith('/__raw__/'):
                        parts=urllib.parse.unquote(u.path.removeprefix('/__raw__/')).split('/',3);owner,repo,ref,relative=parts;api=False
                    else:
                        parts=urllib.parse.unquote(u.path.removeprefix('/__github_api__/repos/')).split('/',3);owner,repo,verb,relative=parts;require(verb=='contents','Unsupported API');ref=urllib.parse.parse_qs(u.query).get('ref',['main'])[0];api=True
                    key=owner+'/'+repo;versions=routing[key];commit=versions[0] if ref=='main' else ref;require(commit in versions,'Unpinned source revision')
                    p=work/'snapshots'/key/commit/safe(relative);require(p.is_file(),'Archived file missing')
                    data=p.read_bytes()
                    if api:data=json.dumps({'type':'file','encoding':'base64','content':base64.b64encode(data).decode()}).encode()
                    self.send_response(200);self.send_header('Content-Type','application/json' if api else self.guess_type(str(p)));self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
                except (KeyError,ValueError,RuntimeError) as e:self.send_error(404,str(e));return
            super().do_GET()
    ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('action',choices=['download','restore','vendor','serve']);ap.add_argument('work',type=Path);ap.add_argument('--assets',type=Path);ap.add_argument('--port',type=int,default=8765);a=ap.parse_args()
    if a.action=='download':download(a.work)
    elif a.action=='restore':restore(a.assets,a.work)
    elif a.action=='vendor':vendor(a.work,a.assets)
    else:serve(a.work,a.port)
