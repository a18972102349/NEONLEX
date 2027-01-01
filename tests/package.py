"""Validate a self-built APK against our standalone web artifact. No third-party dependencies."""
from base64 import b64decode, b64encode
import json
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_STORED
import struct
import sys

if len(sys.argv) != 4:
    raise SystemExit("python tests/package.py app.apk standalone.html packaged.html")
apk, standalone, dest = map(Path, sys.argv[1:])
if dest.resolve() in (apk.resolve(), standalone.resolve()):
    raise ValueError("Output must be a distinct path.")
host = (Path(__file__).resolve().parents[1] / 'android' / 'host.js').read_text('utf8')
packs = json.loads((Path(__file__).resolve().parents[1] / 'src' / 'voice-index.json').read_text('utf8'))
packs += json.loads((Path(__file__).resolve().parents[1] / 'src' / 'local-model.json').read_text('utf8'))['blocks']
voice_dir = Path(__file__).resolve().parents[1] / 'src'
packs += json.loads((voice_dir/'studio-index.json').read_text('utf8'))['blocks']
with ZipFile(apk) as arc:
    if any(k.startswith('assets/voice/s7') for k in arc.namelist()):
        packs += json.loads((voice_dir/'hd-index.json').read_text('utf8'))['blocks']
assert len(packs) > 0 and len({p['file'] for p in packs}) == len(packs)
# Don't materialize the whole base64 book as one Unicode string.
markup = bytearray()
prefix = b'<script type="application/octet-stream" id="wb-sound-'
count = 0
with ZipFile(apk) as archive, standalone.open('rb') as handle:
    assert {name for name in archive.namelist() if name.startswith('assets/voice/')} == {'assets/voice/'+p['file'] for p in packs}
    for line in handle:
        i = line.find(prefix)
        if i == -1:
            markup.extend(line)
            continue
        markup.extend(line[:i])
        p = packs[count]
        tag = prefix+str(count).encode('ascii')+b'">'
        assert line[i:].startswith(tag) and line.endswith(b'</script>\n')
        blob = b64decode(line[i+len(tag):-10], validate=True)
        assert len(blob) == p['size'] == sum(p.get('lengths', [p['size']]))
        assert sha256(blob).hexdigest() == p['sha']
        assert archive.read('assets/voice/'+p['file']) == blob
        count += 1
assert count == len(packs)
print('PASS', count, 'identical offline and packaged voice packs', sum(len(p.get('keys', [])) for p in packs), 'clips')
reference = markup.decode('utf8').replace('\r\n','\n').replace('<script>\n','<script>\n'+host+'\n',1)
script = reference.split('<script>',1)[1].split('</script>',1)[0].encode('utf8')
sig = b64encode(sha256(script).digest()).decode('ascii')
policy = ("default-src 'none'; script-src 'sha256-"+sig+"' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; "
          "img-src data:; media-src blob: data:; connect-src 'none'; base-uri 'none'; "
          "object-src 'none'; form-action 'none'; frame-src 'none'")
expected = reference.replace('<head>', '<head>\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">', 1)
with ZipFile(apk,'r') as zf, apk.open('rb') as stream:
    assert zf.testzip() is None
    assert len(zf.namelist()) == len(set(zf.namelist()))
    assert {'assets/index.html','AndroidManifest.xml','classes.dex','resources.arsc'}.issubset(zf.namelist())
    assert not any(x.endswith(('.jks','.keystore','.pem','.p12','.dpapi','.key')) for x in zf.namelist())
    assert zf.read('classes.dex').startswith(b'dex\n')
    arch = zf.getinfo('resources.arsc')
    assert arch.compress_type == ZIP_STORED
    stream.seek(arch.header_offset + 26)
    namelen, extra = struct.unpack('<HH',stream.read(4))
    assert (arch.header_offset + 30 + namelen + extra) % 4 == 0
    data = zf.read('assets/index.html')
    assert data == expected.encode('utf8'), "APK HTML or CSP differs from standalone release with native adapter"
    dest.write_bytes(data)
    print("PASS APK structure, resources, alignment, CSP and complete web asset parity")
    print("SHA256", sha256(apk.read_bytes()).hexdigest())
