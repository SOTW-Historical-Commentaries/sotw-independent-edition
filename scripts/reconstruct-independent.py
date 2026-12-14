from pathlib import Path, PurePosixPath
import base64, hashlib, json, sys, zipfile, zlib
archive, destination, recipe = map(Path, sys.argv[1:])
assert not destination.exists(), 'Destination already exists'
expected_manifest = 'cc170a90829e5c967c19efbe4da7143b054dff267f2a0ddedea16c327e48fc90'
encoded = ''.join((recipe/f'part{i}.b64').read_text().strip() for i in range(1,5))
assert hashlib.sha256(encoded.encode()).hexdigest() == 'c930a86ce4fc099bf5911349fd8975d481be318b213f65b1767833862d1875ac'
d = json.loads(zlib.decompress(base64.b64decode(encoded,validate=True)))
removed = set(d['removed']); changes = d['delta']; added = d['added']; prefix = 'historical-commentary-resources-7fbb8afca492e0c723e888e707c6612c4a6b4352/'
assert len(removed)==150 and len(changes)==62 and len(added)==2
hashes = {}
def write(p,data):
    rel=PurePosixPath(p)
    assert not rel.is_absolute() and '..' not in rel.parts and '.git' not in rel.parts and str(rel)==p and p not in hashes
    target=destination/p; target.parent.mkdir(parents=True,exist_ok=True); target.write_bytes(data)
    hashes[p]=hashlib.sha256(data).hexdigest()
with zipfile.ZipFile(archive) as z:
    files=[i for i in z.infolist() if not i.is_dir()]
    assert len(files)==9049 and sum(i.file_size for i in files)==1028118493
    names={i.filename[len(prefix):] for i in files if i.filename.startswith(prefix)}
    assert len(names)==9049 and removed<=names and changes.keys()<=names and not (set(added)&names)
    for i in files:
        p=i.filename[len(prefix):]
        if p in removed: continue
        x=z.read(i)
        if p in changes:
            x=b''.join(x[v[0]:v[0]+v[1]] if isinstance(v,list) else v.encode('utf8',errors='surrogateescape') for v in changes[p])
        write(p,x)
for p,s in added.items():write(p,s.encode('utf8'))
assert len(hashes)==8901
manifest=''.join(f'{hashes[p]}  {p}\n' for p in sorted(hashes)).encode()
assert hashlib.sha256(manifest).hexdigest()==expected_manifest, 'Reconstructed bytes differ from accepted candidate'
(destination/'SHA256SUMS.txt').write_bytes(manifest)
print('PASS: 8,902 files; exact candidate manifest SHA-256 '+expected_manifest)
