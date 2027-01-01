"""Offline preset speech. No text, recordings or learner data are sent to a model endpoint."""
from pathlib import Path
import base64,difflib,gc,io,json,math,os,re,secrets,subprocess,sys
from threading import Event
import numpy as np
import soundfile as sf
import lameenc
from scipy.signal import butter,sosfilt

for key in ('HF_HUB_OFFLINE','TRANSFORMERS_OFFLINE','HF_HUB_DISABLE_TELEMETRY','DO_NOT_TRACK'):
    os.environ[key]='1'
os.environ.setdefault('OMP_NUM_THREADS','3')
VOICES=('Ryan','Aiden','Vivian')
RATE=24000
def split_text(text,quick=False):
    length,words,characters,segments=(280,50,9000,120)if quick else(158,27,3000,60)
    if not isinstance(text,str) or not text.strip() or len(text)>characters:raise ValueError('length')
    if any(0xd800<=ord(c)<=0xdfff for c in text):raise ValueError('input')
    text=text.replace('\r\n','\n').replace('\r','\n').replace('\u200b','').replace('\u00ad','')
    if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\u4e00-\u9fff]',text):raise ValueError('english')
    def pieces(s):
        s=' '.join(s.split())
        while len(s)>length or len(s.split())>words:
            chunk=' '.join(s.split()[:words])[:length]
            n=max([i.end() for i in re.finditer(r'[,;:—]\s+|\s+(?=(?:and|when|because|but|which|though|if)\s+)',chunk)if i.end()>65]or[0])
            if n<45:n=chunk.rfind(' ')
            if n<5:raise ValueError('length')
            yield s[:n].strip()
            s=s[n:].strip()
        if s:yield s
    parts=[]
    for para in text.split('\n'):
        start=0
        for m in re.finditer(r'''[.!?]+["')\]’”]*(?=\s+|$)''',para):
            line=para[start:m.end()].strip()
            if not line:continue
            if m.end()<len(para) and re.search(r'\b(?:Dr|Mrs|Prof|Mr|Ms|St|Jr|Sr|[A-Z]|e\.g|i\.e|U\.S|U\.K|a\.m|p\.m)\.$',line):continue
            parts.extend(pieces(line));start=m.end()
        parts.extend(pieces(para[start:]))
    if not parts or len(parts)>segments:raise ValueError('length')
    if not all(re.search('[a-zA-Z]',s)for s in parts):raise ValueError('english')
    return parts

def say_text(s):
    s=s.translate(str.maketrans('“”‘’','""\'\''))
    s=re.sub(r'\ba litte\b','a little',s,flags=re.I)
    s=re.sub(r'\bA (?=(?:little|couple|few|lot|bit|long|good|friend|cup|quiet)\b)','a ',s)
    # Resolve nearby grammatical clues. Only the hidden phonetic input changes.
    def read_word(m):
        before=s[:m.start()].lower().strip()
        after=s[m.end():].lower()
        sentence=re.split(r'[,;!?]',before)[-1]+' read'+re.split(r'[,;!?]',after)[0]
        if re.search(r"(?:^|\s)(?:to|will|would|can|could|must|did|didn't|should|may|might|do|don't|does|doesn't|please)\s+(?:\w+ )?$",before+' '):past=False
        elif re.search(r"(?:^|\s)(?:have|has|had|he's|she's|i've|they've|we've|you've|been|was|were|is|are|be|never once)\s+(?:\w+ )?$",before+' '):past=True
        elif before.endswith('well-'):past=True
        elif re.search(r"\b(every|usually|always|often|sometimes|regularly|daily|generally|each morning)\b",sentence):past=False
        else:past=bool(re.search(r'\b(yesterday|last (night|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|ago|already|earlier today|once upon a time|just now|this morning|in (?:19|20)\d\d)\b',s.lower()) or re.search(r'\b(he|she|it)$',before))
        return 'red' if past else 'reed'
    s=re.sub(r'\bread\b',read_word,s,flags=re.I)
    return s

def encode(y):
    enc=lameenc.Encoder()
    enc.set_bit_rate(64);enc.set_in_sample_rate(RATE);enc.set_channels(1);enc.set_quality(2)
    return enc.encode((np.clip(y,-.999,.999)*32767).astype('<i2').tobytes())+enc.flush()
def wave(y):
    buf=io.BytesIO();sf.write(buf,y,RATE,format='WAV',subtype='PCM_16')
    return buf.getvalue()
def master(y):
    a=np.asarray(y,dtype=np.float32).reshape(-1)
    if not np.isfinite(a).all() or len(a)>RATE*44:raise ValueError('invalid output')
    y=sosfilt(butter(2,56,btype='highpass',fs=RATE,output='sos'),a)
    loud=np.flatnonzero(abs(y)>.004)
    if len(loud)<500 or len(y)<6600:raise ValueError('no output')
    y=y[max(loud[0]-2300,0):loud[-1]+3850]
    if len(y)<5000:raise ValueError('short')
    level=np.sqrt(np.mean(y[:len(y)//480*480].reshape(-1,480)**2,axis=1))
    y*=min(7,.135/max(.001,np.quantile(level,.76)),.96/max(.01,np.max(np.abs(y))))
    y[:145]*=np.linspace(0,1,145);y[-300:]*=np.linspace(1,0,300)
    return y.astype('float32')

def norm(s):
    s=s.lower().replace('’',"'")
    s=s.replace(' read ',' red ').replace('colour','color').replace('favourite','favorite')
    return re.sub('[^a-z0-9]','',s)
class Checker:
    """Optional local cross-check. A transcript is a hint, never a pronunciation score."""
    def __init__(self,library):
        self.model=None
        home=library.parent/'speech'
        folder=home/'asr'
        if not folder.is_dir():folder=library/'models'/'asr'
        if not folder.is_dir():return
        packages=home/'qa-python'
        if packages.is_dir():sys.path.append(str(packages))
        try:
            from faster_whisper import WhisperModel
            self.model=WhisperModel(str(folder),device='cpu',compute_type='int8',cpu_threads=3,local_files_only=True)
        except Exception:self.model=None
    def verify(self,text,y):
        ref=norm(text);ratio=None
        seconds=len(y)/RATE
        n=len(text.split())
        unusual=seconds<max(.35,.115*n) or seconds>max(3,n*.65+1.25)
        if self.model:
            try:
                tx=np.arange(len(y));samples=np.interp(np.arange(0,len(y)-1,1.5),tx,y)
                segs,_=self.model.transcribe(np.pad(samples.astype('float32'),(3400,4800)),language='en',temperature=0,beam_size=2,condition_on_previous_text=False,without_timestamps=True)
                heard=norm(' '.join(x.text for x in segs))
                ratio=difflib.SequenceMatcher(None,ref,heard).ratio()
            except Exception:pass
        return (ratio if ratio is not None else .84)-(.35 if unusual else 0),unusual or (ratio is not None and ratio<.82),ratio is not None

class Engine:
    def __init__(self,library):
        self.library=library
        self.model=None
        self.checker=None
        self.device='CPU'
    def load(self):
        if self.model:return
        import torch
        from transformers import logging
        logging.set_verbosity_error()
        from qwen_tts import Qwen3TTSModel
        cuda=torch.cuda.is_available()
        params=dict(device_map='cuda:0' if cuda else 'cpu',dtype=(torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16)if cuda else torch.float32,attn_implementation='sdpa',local_files_only=True)
        folder=self.library/'models'/'qwen'
        if not (folder/'config.json').is_file():raise FileNotFoundError('model')
        self.model=Qwen3TTSModel.from_pretrained(str(folder),**params)
        self.device=torch.cuda.get_device_name(0)if cuda else 'CPU'
        self.checker=Checker(self.library)
    def release(self):
        if self.model is not None:
            self.model=self.checker=None
            import torch
            gc.collect()
            if torch.cuda.is_available():torch.cuda.empty_cache()
    def make(self,lines,voice,attempt=0):
        import torch
        self.load()
        use=[say_text(t)for t in lines]
        cap=max(86,min(455,int(max(map(len,use))*1.6)+42))
        torch.manual_seed(secrets.randbelow(2**30))
        with torch.inference_mode():
            signals,rate=self.model.generate_custom_voice(text=use,speaker=[voice]*len(lines),language=['English']*len(lines),do_sample=True,top_p=.86,top_k=26,temperature=.52+.07*attempt,subtalker_temperature=.72,repetition_penalty=1.08,max_new_tokens=cap)
        if rate!=RATE or len(signals)!=len(lines):raise RuntimeError('model')
        out=[]
        for t,w in zip(lines,signals):
            try:
                y=master(w)
                score,flag,verified=self.checker.verify(t,y)
                out.append(dict(text=t,sound=y,score=score,review=flag,verified=verified,seconds=round(len(y)/RATE,2)))
            except ValueError:out.append(None)
        return out
    def speak(self,indices,lines,voice,stop,stage,commit):
        if voice not in VOICES:raise ValueError('voice')
        stage('load',0);self.load()
        n=0
        while n<len(indices) and not stop.is_set():
            batch=[indices[n]]
            # Bound GPU memory and padding. Long sentences run one at a time.
            if self.device!='CPU':
                for idx in indices[n+1:n+3]:
                    if max([len(lines[t])for t in batch]+[len(lines[idx])])>78:break
                    batch.append(idx)
            stage('working',batch[0])
            results=self.make([lines[i]for i in batch],voice)
            for idx,best in zip(batch,results):
                if stop.is_set():return
                if not best or best['review']:
                    stage('check',idx)
                    other=self.make([lines[idx]],voice,1)[0]
                    if other and (not best or other['score']>best['score']):best=other
                if stop.is_set():return
                if not best:raise RuntimeError('no audio')
                best['mp3']=encode(best['sound'])
                commit(idx,best)
            n+=len(batch)
def join(rows):
    return np.concatenate([t for i,r in enumerate(rows)for t in ([np.zeros(9400,'float32'),r['sound']]if i else[r['sound']])])
def book(rows,title,voice):
    return json.dumps(dict(format='wordbay-spoken-v1',title=title,voice=voice,lines=[dict(text=r['text'],mp3=base64.b64encode(r['mp3']).decode('ascii'))for r in rows]),ensure_ascii=False,separators=(',',':')).encode('utf8')
