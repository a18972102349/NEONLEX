"""Fetch and check the pinned Qwen3-TTS preset weights. Python 3.11+."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse, hashlib, json, shutil, time, urllib.request

ROOT = Path(__file__).resolve().parent
META = json.loads((ROOT / 'qwen-files.json').read_bytes())
MODEL = 'Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice'
REV = '85e237c12c027371202489a0ec509ded67b5e4b5'


def valid(path, rec):
    if not path.is_file() or path.stat().st_size != rec['size']:
        return False
    if 'lfs' in rec:
        with path.open('rb') as f:
            return hashlib.file_digest(f, 'sha256').hexdigest() == rec['lfs']['sha256']
    blob = b'blob ' + str(rec['size']).encode() + b'\0' + path.read_bytes()
    return hashlib.sha1(blob).hexdigest() == rec['blobId']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--library', type=Path, default=ROOT)
    parser.add_argument('--check', action='store_true', help='Verify local files without network access')
    args = parser.parse_args()
    out = args.library.resolve() / 'models' / 'qwen'
    if (META['id'], META['sha']) != (MODEL, REV):
        raise SystemExit('Unexpected model manifest')

    def fetch(rec):
        name = rec['rfilename']
        path = out / name
        if out not in path.resolve().parents or not name.endswith(('.json', '.txt', '.safetensors')):
            raise ValueError('Invalid model path')
        if valid(path, rec):
            return True
        if args.check:
            print('Missing or invalid', name)
            return False
        path.parent.mkdir(exist_ok=True, parents=True)
        partial = path.with_suffix(path.suffix + '.partial')
        if partial.is_symlink():
            raise ValueError('Unexpected partial file')
        url = f'https://huggingface.co/{MODEL}/resolve/{REV}/{name}'
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Wordbay Offline Voice'})
                with urllib.request.urlopen(req, timeout=180) as response, partial.open('wb') as f:
                    shutil.copyfileobj(response, f, 1024 * 1024)
                if valid(partial, rec):
                    partial.replace(path)
                    print('Verified', name, path.stat().st_size, flush=True)
                    return True
                print('Length or digest mismatch', name, flush=True)
            except OSError as exc:
                print(name, type(exc).__name__, getattr(exc, 'code', ''), flush=True)
            if attempt < 2:
                time.sleep(2 ** attempt)
        return False

    with ThreadPoolExecutor(max_workers=3) as pool:
        passed = list(pool.map(fetch, META['siblings']))
    if not all(passed):
        raise SystemExit('Incomplete model. Check storage and connectivity, then retry.')
    print('Qwen preset weights and configuration verified')


if __name__ == '__main__':
    main()
