"""Private, local NEONLEX Studio. The worker retains only the current take in RAM."""
import os,sys,json,time,threading,secrets,webbrowser,argparse,socket
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
from engine import Engine,VOICES,join,wave,book,encode,split_text
from quick import QuickEngine,HD,available
ROOT=Path(__file__).resolve().parent
TOKEN=secrets.token_urlsafe(29)
class Session:
    def __init__(self,library):
        self.library=library;self.quick=available();self.engine=Engine(library)
        self.finished=0;self.previous=None
        self.lock=threading.RLock()
        self.stop=threading.Event()
        self.worker=None
        self.active=time.monotonic()
        self.phase='empty';self.title='';self.voice='Ryan';self.lines=[];self.rows=[]
        self.cursor=0;self.version=0;self.startTime=0;self.lastJob=0
    @property
    def busy(self):return self.phase in ('load','working','check','stopping')
    def report(self):
        with self.lock:
            return dict(phase=self.phase,fast=self.quick,word=getattr(self.engine,'word',''),cursor=self.cursor,total=len(self.lines),count=sum(x is not None for x in self.rows),version=self.version,title=self.title,voice=self.voice,device=self.engine.device if self.engine.model else '',seconds=int(time.monotonic()-self.startTime) if self.startTime else self.finished,lines=[dict(text=t,say=r.get('say','') if r else '',undo=bool(self.previous and self.previous[0]==i),seconds=r['seconds'] if r else 0,review=r['review'] if r else False,verified=r['verified']if r else False)for i,(t,r) in enumerate(zip(self.lines,self.rows))])
    def stage(self,name,i):
        with self.lock:
            if not self.stop.is_set():self.phase=name;self.cursor=i
    def commit(self,i,data,spoken):
        with self.lock:
            if not self.stop.is_set():
                # Change the reading only after audio has been verified. Never
                # replace the original transcript in a downloaded book.
                if self.rows[i]:self.previous=(i,self.rows[i])
                data['say']=spoken if spoken!=self.lines[i] else ''
                data['text']=self.lines[i]
                self.rows[i]=data;self.version+=1
    def work(self,indices,script):
        final='ready'
        try:
            self.engine.speak(indices,script,self.voice,self.stop,self.stage,lambda i,d:self.commit(i,d,script[i]))
            if not all(self.rows):final='partial'
        except FileNotFoundError:final='missing'
        except ValueError as e:
            final='pronunciation' if str(e)=='quick-word' else 'failed'
        except Exception as e:
            final='memory' if 'memory' in str(e).lower() else 'failed'
            try:self.engine.release()
            except Exception:pass
        with self.lock:
            self.phase='stopped'if self.stop.is_set()else final
            self.active=self.lastJob=time.monotonic();self.finished=int(self.lastJob-self.startTime);self.startTime=0
    def command(self,path,data):
        with self.lock:
            self.active=time.monotonic()
            if path=='/stop':
                if self.busy:self.stop.set();self.phase='stopping'
                return self.report()
            if self.busy:raise ValueError('busy')
            if path=='/clear':
                self.rows=[];self.lines=[];self.previous=None;self.title='';self.phase='empty';self.version+=1
                self.engine.release();self.finished=0;return self.report()
            script=None
            if path=='/generate':
                voice=data.get('voice');title=data.get('title')
                if not isinstance(voice,str) or not isinstance(title,str)or len(title)>100:raise ValueError('input')
                fast=voice in HD
                if not (fast and self.quick or voice in VOICES):raise ValueError('input')
                rows=split_text(data.get('text'),fast)
                if fast!=isinstance(self.engine,QuickEngine):
                    self.engine.release()
                    self.engine=(QuickEngine if fast else Engine)(self.library)
                self.lines=rows;self.voice=voice;self.title=' '.join(title.split())or rows[0][:52]
                self.previous=None;self.rows=[None]*len(rows);self.version+=1
                indices=list(range(len(rows)))
            elif path in ('/redo','/undo'):
                i=data.get('line')
                if type(i)is not int or i<0 or i>=len(self.lines):raise ValueError('index')
                if data.get('version',self.version)!=self.version:raise ValueError('conflict')
                if path=='/undo':
                    if not self.previous or self.previous[0]!=i:raise ValueError('index')
                    self.rows[i]=self.previous[1];self.previous=None;self.version+=1
                    self.phase='ready' if all(self.rows) else 'partial'
                    return self.report()
                current=self.rows[i]
                value=data.get('say',current.get('say','') if current else '')
                if not isinstance(value,str) or len(value)>300:raise ValueError('line')
                value=value.strip() or self.lines[i]
                if value!=self.lines[i]:
                    try:spoken=split_text(value,self.voice in HD)
                    except ValueError:raise ValueError('line')
                    if len(spoken)!=1:raise ValueError('line')
                    value=spoken[0]
                script=self.lines.copy();script[i]=value
                indices=[i]
            elif path=='/continue':
                indices=[i for i,r in enumerate(self.rows)if r is None]
                if not indices:raise ValueError('complete')
            else:raise ValueError('request')
            self.stop.clear();self.phase='load';self.cursor=indices[0];self.startTime=time.monotonic()
            self.worker=threading.Thread(target=self.work,args=(indices,script or self.lines),daemon=True);self.worker.start()
            return self.report()
    def export(self,key):
        with self.lock:
            self.active=time.monotonic()
            if key.startswith('/clip/'):
                i=int(key[6:])
                if not 0<=i<len(self.rows)or not self.rows[i]:raise ValueError('clip')
                return self.rows[i]['mp3'],'audio/mpeg'
            if self.busy or not self.rows or not all(self.rows):raise ValueError('incomplete')
            rows=list(self.rows);title=self.title;voice=self.voice
        if key=='/book':return book(rows,title,voice),'application/octet-stream'
        if key=='/wav':return wave(join(rows)),'audio/wav'
        if key=='/mp3':return encode(join(rows)),'audio/mpeg'
        raise ValueError('type')

class Handler(BaseHTTPRequestHandler):
    server_version='Wordbay'
    def log_message(self,*args):pass
    def setup(self):
        super().setup();self.connection.settimeout(12)
    def reply(self,body,mime='application/json',status=200):
        if mime=='application/json':body=json.dumps(body,ensure_ascii=False).encode('utf8')
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.end_headers()
        try:self.wfile.write(body)
        except (ConnectionError,TimeoutError):pass
    def valid(self,api=True):
        if self.headers.get('Host')!=self.server.host or self.client_address[0]!='127.0.0.1':return False
        if self.headers.get('Origin',self.server.origin)!=self.server.origin:return False
        if self.headers.get('Sec-Fetch-Site','none')not in ('same-origin','none'):return False
        return not api or self.headers.get('X-Wordbay')==TOKEN
    def do_GET(self):
        path=urlsplit(self.path).path
        files={'/':('studio.html','text/html; charset=utf-8'),'/ui.js':('ui.js','application/javascript; charset=utf-8'),'/ui.css':('ui.css','text/css; charset=utf-8')}
        # These are fixed, bundled art assets. No caller-supplied paths are used.
        files.update({'/cat.png':('../src/assets/icon-192.png','image/png'),
                      '/station.webp':('../src/assets/night.webp','image/webp')})
        if not self.valid(path not in files):return self.reply({},status=403)
        if path in files:
            name,kind=files[path];raw=(ROOT/name).read_bytes()
            if path=='/':raw=raw.replace(b'@@TOKEN@@',TOKEN.encode())
            self.server.data.active=time.monotonic()
            return self.reply(raw,kind)
        if path=='/status':return self.reply(self.server.data.report())
        try:body,mime=self.server.data.export(path)
        except (ValueError,IndexError):return self.reply({},status=404)
        return self.reply(body,mime)
    def do_POST(self):
        if not self.valid():return self.reply({},status=403)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 1<=size<=60000 or self.headers.get_content_type()!='application/json':raise ValueError('input')
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict):raise ValueError('input')
            if self.path=='/exit':
                self.server.data.stop.set();self.reply({'closed':True});threading.Thread(target=self.server.shutdown,daemon=True).start();return
            self.reply(self.server.data.command(self.path,data))
        except (ValueError,TypeError)as e:self.reply({'error':str(e)if str(e)in ('busy','length','english','complete','line','conflict')else'input'},status=400)

class Server(ThreadingHTTPServer):
    daemon_threads=True
    def service_actions(self):
        with self.data.lock:
            if self.data.busy:return
            now=time.monotonic()
            if self.data.engine.model and now-self.data.lastJob>180:self.data.engine.release()
            if now-self.data.active>30*60:
                threading.Thread(target=self.shutdown,daemon=True).start()
def main():
    opts=argparse.ArgumentParser()
    opts.add_argument('--library',type=Path,default=ROOT)
    opts.add_argument('--no-browser',action='store_true')
    args=opts.parse_args()
    with Server(('127.0.0.1',0),Handler)as http:
        http.data=Session(args.library.resolve())
        http.host='127.0.0.1:'+str(http.server_port)
        http.origin='http://'+http.host
        if sys.stdout:print(http.origin+'/',flush=True)
        if not args.no_browser:webbrowser.open(http.origin+'/',new=2)
        try:http.serve_forever()
        finally:
            http.data.stop.set()
            if http.data.worker:http.data.worker.join(timeout=120)
if __name__=='__main__':main()
