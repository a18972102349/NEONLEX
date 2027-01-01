/* Builds with the local Android SDK (no network and no Gradle). Work outside the source tree.
   node android/build.cjs <empty-or-work-directory>    See README for optional signing env. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const {createHash}=require('node:crypto');
const src=path.resolve(__dirname,'..'), env=process.env;
if(!process.argv[2])throw Error('Provide a working directory outside the source tree.');
const work=path.resolve(process.argv[2]);
if(work===src||work.startsWith(src+path.sep))throw Error('Use a separate output directory.');
fs.mkdirSync(work,{recursive:true});
const dir=fs.mkdtempSync(path.join(work,'build-')),P=(...xs)=>path.join(dir,...xs),S=(...xs)=>path.join(src,...xs);
const sdk=env.ANDROID_SDK_ROOT||env.ANDROID_HOME;
if(!sdk||!env.JAVA_HOME)throw Error('Set ANDROID_HOME and JAVA_HOME');
const tools=path.join(sdk,'build-tools',env.WB_TOOLS||'29.0.3'),api=path.join(sdk,'platforms','android-'+(env.WB_API||'29'),'android.jar');
const exe=n=>n+(process.platform==='win32'?'.exe':'');
const android=n=>n==='aapt2'&&env.WB_AAPT2?env.WB_AAPT2:path.join(tools,exe(n));
const java=n=>path.join(env.JAVA_HOME,'bin',exe(n));
const run=(command,args,sign=false)=>{
 const local={...env};if(!sign)delete local.WB_STORE_PASS;
 const r=cp.spawnSync(command,args,{cwd:dir,stdio:'inherit',windowsHide:true,env:local});
 if(r.error||r.status!==0)throw Error(path.basename(command)+' failed: '+(r.error?.message||r.status));
};
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n');
for(const sub of ['res/drawable-nodpi','assets','classes'])fs.mkdirSync(P(sub),{recursive:true});
run(process.execPath,[S('build.cjs'),P('standalone.html'),'android']);
fs.mkdirSync(P('assets','voice'));
const assets=JSON.parse(read(S('src','voice-index.json'))).concat(JSON.parse(read(S('src','local-model.json'))).blocks,JSON.parse(read(S('src','studio-index.json'))).blocks);
for(const {file} of assets)fs.copyFileSync(S('dist','voice',file),P('assets','voice',file));
for(const [file,raw] of require('../src/hd-data.cjs')(true).parts)fs.writeFileSync(P('assets','voice',file),raw);
const original=read(P('standalone.html')),host=read(S('android','host.js'));
const data=original.replace('<script>\n',()=>'<script>\n'+host+'\n');
if(!data.includes('wordbay-local-v2'))throw Error('Host integration failed');
const source=data.split('<script>')[1].split('</script>')[0];
const hash=createHash('sha256').update(source).digest('base64');
const csp="default-src 'none'; script-src 'sha256-"+hash+"' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src data:; media-src blob: data:; connect-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-src 'none'";
const html=data.replace('<head>','<head>\n<meta http-equiv="Content-Security-Policy" content="'+csp+'">');
fs.writeFileSync(P('assets/index.html'),html);
fs.cpSync(S('android/res'),P('res'),{recursive:true});
fs.copyFileSync(S('src/assets/icon-512.png'),P('res/drawable-nodpi/wordbay.png'));
run(java('javac'),['-encoding','UTF-8','-source','8','-target','8','-bootclasspath',[path.join(tools,'core-lambda-stubs.jar'),api].join(path.delimiter),'-d',P('classes'),S('android/StudyActivity.java')]);
run(java('jar'),['cf','study.jar','-C','classes','.']);
run(java('java'),['-cp',path.join(tools,'lib/d8.jar'),'com.android.tools.r8.D8','--release','--min-api','26','--lib',api,'--output',dir,'study.jar']);
run(android('aapt2'),['compile','--dir','res','-o','res.zip']);
run(android('aapt2'),['link','--manifest',S('android/AndroidManifest.xml'),'-I',api,'-A','assets','-o','app.apk','res.zip']);
run(android('aapt'),['add','app.apk','classes.dex']);
run(android('zipalign'),['-p','-f','4','app.apk','aligned.apk']);
const sign=Boolean(env.WB_KEYSTORE&&env.WB_ALIAS&&env.WB_STORE_PASS);
const signer=['-jar',path.join(tools,'lib/apksigner.jar')];
if(sign) {
 run(java('java'),[...signer,'sign','--ks',env.WB_KEYSTORE,'--ks-key-alias',env.WB_ALIAS,'--ks-pass','env:WB_STORE_PASS','--key-pass','env:WB_STORE_PASS','--out','signed.apk','aligned.apk'],true);
 run(java('java'),[...signer,'verify','--verbose','--print-certs','signed.apk']);
}
const result=sign?'signed.apk':'aligned.apk';
run(android('zipalign'),['-c','4',result]);
run(android('aapt'),['dump','badging',result]);
fs.copyFileSync(P(result),path.join(work,sign?'NEONLEX.apk':'NEONLEX-unsigned.apk'));
fs.writeFileSync(path.join(work,'latest.txt'),dir);
console.log(sign?'Verified signed Android application.':'Unsigned test build. Provide signing variables to produce an installable package.');
console.log('Build folder',dir);
