"""Accelerated offline reading via the same HD bundle and phoneme rules as the app."""
from pathlib import Path
import hashlib, subprocess, gzip, shutil, json, os, sys
import numpy as np

ROOT=Path(__file__).resolve().parent
HD={'Heart':'af_heart','Michael':'am_michael','Bella':'af_bella','Fenrir':'am_fenrir'}
TOKENS={";":1,":":2,",":3,".":4,"!":5,"?":6,"—":9,"…":10,"\"":11,"(":12,")":13,"“":14,"”":15," ":16,"̃":17,"ʣ":18,"ʥ":19,"ʦ":20,"ʨ":21,"ᵝ":22,"ꭧ":23,"A":24,"I":25,"O":31,"Q":33,"S":35,"T":36,"W":39,"Y":41,"ᵊ":42,"a":43,"b":44,"c":45,"d":46,"e":47,"f":48,"h":50,"i":51,"j":52,"k":53,"l":54,"m":55,"n":56,"o":57,"p":58,"q":59,"r":60,"s":61,"t":62,"u":63,"v":64,"w":65,"x":66,"y":67,"z":68,"ɑ":69,"ɐ":70,"ɒ":71,"æ":72,"β":75,"ɔ":76,"ɕ":77,"ç":78,"ɖ":80,"ð":81,"ʤ":82,"ə":83,"ɚ":85,"ɛ":86,"ɜ":87,"ɟ":90,"ɡ":92,"ɥ":99,"ɨ":101,"ɪ":102,"ʝ":103,"ɯ":110,"ɰ":111,"ŋ":112,"ɳ":113,"ɲ":114,"ɴ":115,"ø":116,"ɸ":118,"θ":119,"œ":120,"ɹ":123,"ɾ":125,"ɻ":126,"ʁ":128,"ɽ":129,"ʂ":130,"ʃ":131,"ʈ":132,"ʧ":133,"ʊ":135,"ʋ":136,"ʌ":138,"ɣ":139,"ɤ":140,"χ":142,"ʎ":143,"ʒ":147,"ʔ":148,"ˈ":156,"ˌ":157,"ː":158,"ʰ":162,"ʲ":164,"↓":169,"→":171,"↗":172,"↘":173,"ᵻ":177}
SWAPS=(('aɪ','I'),('aʊ','W'),('eɪ','A'),('oʊ','O'),('ɔɪ','Y'),('dʒ','ʤ'),('tʃ','ʧ'),('ɐ','ə'),('ɹ̩','ɚ'),('l̩','ᵊl'),('n̩','ᵊn'),('ɫ','l'),('ɝ','ɜɹ'),('g','ɡ'))

def ids(phones):
    for old,new in SWAPS:phones=phones.replace(old,new)
    digits=[TOKENS[c] for c in phones if c in TOKENS]
    if not 1<=len(digits)<=508:raise ValueError('length')
    return np.array([[0,*digits,0]],dtype=np.int64)

def pack():
    path=os.environ.get('WORDBAY_HD')
    return Path(path) if path else ROOT.parent/'voice'/'wordbay-hd.wbv'

def runtime():
    node=os.environ.get('WORDBAY_NODE') or shutil.which('node')
    if not node:raise FileNotFoundError('Node')
    return str(node)

def available():
    try:
        from importlib.util import find_spec
        return bool(find_spec('onnxruntime') and pack().is_file() and runtime() and (ROOT/'quick.cjs').is_file() and (ROOT.parent/'src'/'hd-index.json').is_file())
    except OSError:return False

def plan(lines):
    env={k:v for k,v in os.environ.items() if k.upper() not in ('NODE_OPTIONS','NODE_EXTRA_CA_CERTS','NODE_PATH','NODE_DEBUG')}
    proc=subprocess.run([runtime(),str(ROOT/'quick.cjs')],cwd=ROOT,env=env,input=json.dumps(lines).encode(),stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=90,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    if proc.returncode:raise FileNotFoundError('dictionary')
    return json.loads(proc.stdout)

class QuickEngine:
    def __init__(self,library):
        self.library=library
        self.model=None
        self.device='Kokoro · CPU'
        self.styles={}
        self.info=json.loads((ROOT.parent/'src'/'hd-index.json').read_bytes())
        self.word=''
    def read(self,k):
        part=self.info['assets'][k]
        with pack().open('rb') as f:
            if pack().stat().st_size!=self.info['bytes']:raise FileNotFoundError('pack')
            f.seek(part['start']);buf=f.read(part['bytes'])
        # Verify approved compressed blocks before inflating any bytes.
        span=self.info['blocks'][part['first']:part['first']+part['count']]
        i=0
        for v in span:
            if hashlib.sha256(buf[i:i+v['size']]).hexdigest()!=v['sha']:raise FileNotFoundError('pack')
            i+=v['size']
        if i!=len(buf):raise FileNotFoundError('pack')
        raw=gzip.decompress(buf)
        if len(raw)!=part['size'] or hashlib.sha256(raw).hexdigest()!=part['sha']:raise FileNotFoundError('pack')
        return raw
    def load(self):
        if self.model is not None:return
        import onnxruntime as ort
        opts=ort.SessionOptions()
        opts.intra_op_num_threads=min(os.cpu_count() or 2,4)
        opts.inter_op_num_threads=1;opts.log_severity_level=3
        opts.add_session_config_entry('session.intra_op.allow_spinning','0')
        self.model=ort.InferenceSession(self.read('model'),sess_options=opts,providers=['CPUExecutionProvider'])
    def release(self):
        self.model=None;self.styles.clear()
    def speak(self,indices,lines,voice,stop,stage,commit):
        from engine import master,encode
        if voice not in HD:raise ValueError('voice')
        self.word=''
        stage('load',indices[0])
        plans=plan([lines[i] for i in indices])
        for i,item in zip(indices,plans):
            if not item.get('parts'):
                self.word=str(item.get('skip') or '')[:26];stage('load',i)
                raise ValueError('quick-word')
        if stop.is_set():return
        self.load()
        if voice not in self.styles:
            self.styles[voice]=np.frombuffer(self.read(HD[voice]),'<f4').reshape(510,256)
        styles=self.styles[voice]
        for i,item in zip(indices,plans):
            if stop.is_set():return
            stage('working',i)
            segments=[]
            for phones in item['parts']:
                if stop.is_set():return
                x=ids(phones);at=min(509,x.shape[1]-3)
                values={'input_ids':x,'style':styles[at:at+1],'speed':np.ones((1,),dtype=np.float32)}
                audio=self.model.run(['waveform'],values)[0].reshape(-1)
                if not np.isfinite(audio).all():raise ValueError('audio')
                if segments:segments.append(np.zeros(2600,np.float32))
                segments.append(master(audio))
            if stop.is_set():return
            y=np.concatenate(segments);secs=len(y)/24000
            if secs>45:raise ValueError('duration')
            count=len(lines[i].split())
            commit(i,dict(text=lines[i],sound=y,mp3=encode(y),seconds=round(secs,2),review=secs>max(4,count*.85+1) or secs<count*.10,verified=False))
