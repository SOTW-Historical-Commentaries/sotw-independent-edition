#!/usr/bin/env python3
"""Create immutable exact-tree ZIP snapshots, not a public site deployment."""
import hashlib,json,re,subprocess,sys,tempfile,zipfile
from pathlib import Path,PurePosixPath

def check(ok,msg):
    if not ok: raise RuntimeError(msg)
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def git(cwd,*args):return subprocess.check_output(['git','-C',str(cwd),*args])
def dump(obj):return (json.dumps(obj,indent=2,ensure_ascii=False)+'\n').encode()
def entry(z,path,data,mode=0o100644):
    i=zipfile.ZipInfo(path,(1980,1,1,0,0,0));i.create_system=3;i.external_attr=mode<<16
    z.writestr(i,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
def safe(p):
    x=PurePosixPath(p)
    check(str(x)==p and not x.is_absolute() and '..' not in x.parts and '.git' not in x.parts and '\\' not in p,'Unsafe tracked path: '+p)

def snapshot(spec,out):
    repo,commit=spec['repository'],spec['commit']
    check(re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+',repo) and re.fullmatch(r'[a-f0-9]{40}',commit),'Invalid source identity')
    name=repo.replace('/','--')+'--'+commit+'.zip';target=out/name
    with tempfile.TemporaryDirectory() as tmp:
        work=Path(tmp);git(work,'init','-q');git(work,'remote','add','origin','https://github.com/'+repo+'.git')
        git(work,'-c','protocol.file.allow=never','fetch','--quiet','--depth=1','--no-tags','origin',commit)
        check(git(work,'rev-parse','FETCH_HEAD').decode().strip()==commit,'Pinned commit mismatch')
        tree=git(work,'rev-parse',commit+'^{tree}').decode().strip()
        inventory=[];rights=[];author_hits=[];seen=set()
        with zipfile.ZipFile(target,'w',allowZip64=True) as z:
            with subprocess.Popen(['git','-C',str(work),'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as cat:
                try:
                    for row in git(work,'ls-tree','-rz',commit).split(b'\0'):
                        if not row:continue
                        header,path=row.split(b'\t',1);mode,kind,sha=header.decode().split();p=path.decode('utf-8');safe(p)
                        check(p not in seen,'Duplicate path');seen.add(p)
                        check(kind=='blob' and mode in ('100644','100755'),'Unsupported symlink/submodule: '+p)
                        cat.stdin.write((sha+'\n').encode());cat.stdin.flush()
                        fields=cat.stdout.readline().decode().split();check(len(fields)==3 and fields[:2]==[sha,'blob'],'Git blob unavailable: '+p)
                        n=int(fields[2]);data=cat.stdout.read(n);check(len(data)==n and cat.stdout.read(1)==b'\n','Truncated Git blob: '+p)
                        check(hashlib.sha1(b'blob '+str(n).encode()+b'\0'+data).hexdigest()==sha,'Git blob mismatch: '+p)
                        check(not data.startswith(b'version https://git-lfs.github.com/spec/v1\n'),'LFS backing object not archived: '+p)
                        entry(z,'files/'+p,data,int(mode,8));inventory.append({'path':p,'mode':mode,'git_blob':sha,'bytes':n,'sha256':hashlib.sha256(data).hexdigest()})
                        if re.search(r'license|licence|copyright|rights|attribution|notice|provenance|readme',p,re.I):rights.append(p)
                        if re.search(r'(?i)lannom|(?:^|[/_-])jake(?:[/_.-]|$)',p) or (p.lower().endswith(('.json','.md','.txt','.html','.js','.xml','.csv','.tsv','.yml','.yaml')) and re.search(rb'jacob[ _-]+lannom|jake[ _-]+lannom',data,re.I)):author_hits.append(p)
                finally:cat.stdin.close()
                check(cat.wait()==0,'Git batch reader failed')
            meta={'repository':repo,'commit':commit,'tree':tree,'role':spec['role'],'files':inventory,'rights_record_paths':rights,'author_review_paths':author_hits,'rights_status':'PRESERVATION_ONLY_NOT_PUBLICATION_APPROVAL'}
            entry(z,'SNAPSHOT.json',dump(meta))
        verify_snapshot(target,repo,commit,tree)
        return {'archive':name,'sha256':digest(target),'archive_bytes':target.stat().st_size,'repository':repo,'commit':commit,'tree':tree,'file_count':len(inventory),'source_bytes':sum(x['bytes'] for x in inventory),'rights_record_count':len(rights),'author_review_count':len(author_hits),'role':spec['role']}

def verify_snapshot(target,repo,commit,tree):
    with zipfile.ZipFile(target) as z:
        meta=json.loads(z.read('SNAPSHOT.json'));check((meta['repository'],meta['commit'],meta['tree'])==(repo,commit,tree),'Snapshot identity mismatch')
        names=['files/'+x['path'] for x in meta['files']]+['SNAPSHOT.json'];check(len(set(names))==len(names) and sorted(names)==sorted(z.namelist()),'Snapshot inventory mismatch')
        for x in meta['files']:
            b=z.read('files/'+x['path']);check(len(b)==x['bytes'] and hashlib.sha256(b).hexdigest()==x['sha256'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['git_blob'],'Snapshot checksum mismatch: '+x['path'])

def main():
    root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=False)
    baseline='3890e93d8c7b60e56698cda8fa11b60d0cfd3503';source=root/'source'
    check(digest(source/'SHA256SUMS.txt')=='cc170a90829e5c967c19efbe4da7143b054dff267f2a0ddedea16c327e48fc90','Independent source manifest changed')
    subprocess.run(['sha256sum','--check','--quiet','SHA256SUMS.txt'],cwd=source,check=True)
    specs=json.loads((source/'INDEPENDENT_DEPENDENCIES.json').read_text())['repositories']
    specs=specs+[{'repository':'SOTW-Original-Languages-2/original-language-resources','commit':'2fb39e56cc633cfd10f6abbe529e504023959ce0','role':'Second original-language partition: later Old Testament and New Testament word study'}]
    check(len(specs)==11 and len({(x['repository'],x['commit']) for x in specs})==11,'Unexpected dependency inventory')
    records=[]
    for spec in specs:
        print('Preserving',spec['repository'],spec['commit'],flush=True);record=snapshot(spec,out);records.append(record);print('PASS',record['file_count'],'files',record['sha256'],flush=True)
    idx={'format':'sotw-recovery-index-v1','status':'EXACT_RESOURCE_SNAPSHOTS_VERIFIED_LOCALLY_RIGHTS_AND_RECOVERY_PENDING','independent_source_commit':baseline,'independent_manifest_sha256':digest(source/'SHA256SUMS.txt'),'resources':records,'unresolved':['Review source-specific rights and author findings before public release','Audit and archive PDF.js 3.11.174 and Google Fonts Literata/M PLUS 1p with licenses','Build and browser-test localized recovery routing with all original source hosts blocked','Verify separate durable backup copy and restoration instructions']}
    (out/'RECOVERY_INDEX.json').write_bytes(dump(idx))
    (out/'SHA256SUMS.txt').write_text(''.join(digest(p)+'  '+p.name+'\n' for p in sorted(out.iterdir())),encoding='utf-8')
    print('PASS: eleven pinned resource snapshots, seven repositories; no production deployment.',flush=True)
if __name__=='__main__':main()
