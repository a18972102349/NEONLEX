package app.wordbay.study;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The page is compiled into the APK. The only data exchange is a port to that exact origin. */
public final class StudyActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int AUDIO = 101, CREATE = 102, OPEN = 103, BOOK = 104;
    private static final int MAX_JSON = 6 * 1024 * 1024;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private final List<Voice> voices = new ArrayList<>();
    private FrameLayout frame;
    private WebView web;
    private TextView startup;
    private PermissionRequest audioRequest;
    private WebMessagePort port;
    private TextToSpeech tts;
    private boolean active, pageReady, ttsReady, ttsFailed, picking;
    private volatile boolean englishOnly, destroyed;
    private String label(String zh,String en){return englishOnly?en:zh;}
    private JSONObject queued;
    private byte[] saveData;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        englishOnly=getPreferences(MODE_PRIVATE).getBoolean("englishOnly",false);
        frame = new FrameLayout(this);
        setContentView(frame);
        startup = new TextView(this);
        startup.setGravity(Gravity.CENTER);
        startup.setTextSize(21);
        startup.setTypeface(Typeface.DEFAULT_BOLD);
        startup.setText(label("霓语  NEONLEX","NEONLEX"));
        startup.setLetterSpacing(.055f);
        final float dp = getResources().getDisplayMetrics().density;
        final int iconSize = Math.round(dp*86);
        android.graphics.drawable.Drawable mark = getApplicationInfo().loadIcon(getPackageManager());
        if(mark!=null){
            mark.setBounds(0,0,iconSize,iconSize);
            startup.setCompoundDrawables(null,mark,null,null);
            startup.setCompoundDrawablePadding(Math.round(16*dp));
        }
        startup.setPadding(Math.round(24*dp),0,Math.round(24*dp),0);
        frame.addView(startup, new FrameLayout.LayoutParams(-1, -1));
        applyColors(getPreferences(MODE_PRIVATE).getBoolean("launchDark",true));
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((view, in) -> {
                int left=in.getSystemWindowInsetLeft(),top=in.getSystemWindowInsetTop();
                int right=in.getSystemWindowInsetRight(),bottom=in.getSystemWindowInsetBottom();
                if (in.getDisplayCutout()!=null) {
                    left=Math.max(left,in.getDisplayCutout().getSafeInsetLeft());
                    right=Math.max(right,in.getDisplayCutout().getSafeInsetRight());
                    top=Math.max(top,in.getDisplayCutout().getSafeInsetTop());
                    bottom=Math.max(bottom,in.getDisplayCutout().getSafeInsetBottom());
                }
                view.setPadding(left,top,right,bottom);
                return in.consumeSystemWindowInsets();
            });
            frame.requestApplyInsets();
        }
        try {
            web = new WebView(this);
            web.setBackgroundColor(Color.TRANSPARENT);
            web.setVisibility(View.INVISIBLE);
            frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
            configure();
        } catch (Throwable e) {
            startup.setText(label("请启用或更新 Android 系统 WebView，再重新打开霓语。","Enable or update Android System WebView, then reopen NEONLEX."));
            return;
        }
        files.execute(() -> {
            try (InputStream in=getAssets().open("index.html")) {
                String html=read(in,24*1024*1024);
                ui.post(() -> {
                    if (destroyed || web==null) return;
                    web.loadDataWithBaseURL(ORIGIN+"/",html,"text/html",null,ORIGIN+"/");
                });
            } catch (Exception e) { ui.post(() -> startup.setText(label("无法读取内置课程，请检查安装包。","Cannot open lessons. Check your installation."))); }
        });
        initSpeech();
    }

    private boolean isNight() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }
    private void applyColors(boolean dark) {
        int bg=dark?Color.rgb(9,12,24):Color.rgb(242,245,253);
        frame.setBackgroundColor(bg);
        startup.setTextColor(dark?Color.rgb(91,249,231):Color.rgb(0,105,102));
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        View decor=getWindow().getDecorView();
        int prev=decor.getSystemUiVisibility();
        decor.setSystemUiVisibility(dark?prev & ~flags:prev | flags);
    }
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        post(object("type","mode","dark",isNight()));
    }
    private boolean trusted(Uri uri) {
        return uri!=null && "https".equals(uri.getScheme()) &&
                "appassets.androidplatform.net".equals(uri.getEncodedAuthority());
    }
    private void configure() {
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        // Only our bundled document can run in this view. A tap can schedule
        // many clips, including those synthesized well after the initial tap.
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, android.webkit.WebResourceRequest req) {
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,String url) { return true; }
            @Override public void onPageFinished(WebView v,String url) {
                if (destroyed || pageReady || port!=null || !trusted(Uri.parse(url))) return;
                WebMessagePort[] endpoints = v.createWebMessageChannel();
                port = endpoints[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort inlet, WebMessage event) {
                        // Compare the registered channel, independent of callback wrapper identity.
                        if (destroyed || endpoints[0]!=port || event.getData()==null ||
                                event.getData().length()>MAX_JSON*2) return;
                        try { receive(new JSONObject(event.getData())); }
                        catch (Exception e) { notice(label("无法完成操作，请重试。","Unable to complete this action. Try again.")); }
                    }
                });
                v.postWebMessage(new WebMessage("wordbay-local-v2",new WebMessagePort[]{endpoints[1]}),Uri.parse(ORIGIN));
                // A returning learner can land on either the scene or book home.
                // Check the shared application root and its handler, never a card.
                v.evaluateJavascript("!!(window.wordbayBack && window.WordbayHost.onBack && document.querySelector('#screen > main#main'))",result->{
                    if(destroyed)return;
                    if(!"true".equals(result)) {
                        startup.setText(label("请更新 Android 系统 WebView 后重新打开。","Update Android System WebView and try again."));
                        return;
                    }
                    pageReady=true;
                    startup.setVisibility(View.GONE);
                    web.setVisibility(View.VISIBLE);
                    web.requestFocus();
                });
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                String[] res=r.getResources();
                if(!active||!pageReady||!trusted(r.getOrigin())||audioRequest!=null||
                        res.length!=1||!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res[0])){
                    r.deny();return;
                }
                if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)
                    r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else {
                    audioRequest=r;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},AUDIO);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) {
                if(audioRequest==r)audioRequest=null;
            }
        });
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results) {
        super.onRequestPermissionsResult(code,names,results);
        if(code!=AUDIO||audioRequest==null)return;
        PermissionRequest r=audioRequest;audioRequest=null;
        if(!destroyed&&results.length==1&&results[0]==PackageManager.PERMISSION_GRANTED&&trusted(r.getOrigin()))
            r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else r.deny();
    }
    private static JSONObject object(Object...kv) {
        JSONObject j=new JSONObject();
        try{for(int i=0;i<kv.length;i+=2)j.put((String)kv[i],kv[i+1]);}
        catch(Exception ignored){}
        return j;
    }
    private void post(JSONObject j) {
        if(port==null||destroyed)return;
        try{port.postMessage(new WebMessage(j.toString()));}catch(IllegalStateException ignored){}
    }
    private void receive(JSONObject j) throws Exception {
        String type=j.optString("type","");
        switch(type) {
            case "ready":
                sendVoices();post(object("type","mode","dark",isNight()));break;
            case "englishOnly":
                boolean useEnglish=j.optBoolean("value",false);
                if(useEnglish!=englishOnly){
                    englishOnly=useEnglish;
                    getPreferences(MODE_PRIVATE).edit().putBoolean("englishOnly",useEnglish).apply();
                    sendVoices();
                }
                break;
            case "pickBook": chooseBook();break;
            case "theme":{
                boolean dark=j.optBoolean("dark",true);
                applyColors(dark);
                if(j.optBoolean("save",true)&&getPreferences(MODE_PRIVATE).getBoolean("launchDark",true)!=dark)
                    getPreferences(MODE_PRIVATE).edit().putBoolean("launchDark",dark).apply();
                break;
            }
            case "silence":
                queued=null;
                if(tts!=null)tts.stop();break;
            case "clip":
                if(active)readClip(j);break;
            case "speak":
                if(!active)break;
                if(!ttsReady&&!ttsFailed){queued=j;break;}
                say(j);break;
            case "save":
                if(active&&!picking)pickFile(true,j.getString("data"),j.optBoolean("raw",false));break;
            case "open":
                if(active&&!picking)pickFile(false,null,false);break;
            case "research":
                String href=j.optString("href");
                if(active&&(href.equals("https://doi.org/10.1126/science.1152408")||
                            href.equals("https://doi.org/10.1111/lang.12479")))
                    startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(href)).addCategory(Intent.CATEGORY_BROWSABLE));
                break;
            default: break;
        }
    }
    // Serve only a bounded slice of our own bundled MP3 packs. No file or network URLs.
    private void readClip(JSONObject j) throws Exception {
        final int serial=j.getInt("serial"),start=j.getInt("start"),length=j.getInt("length");
        final String file=j.getString("file");
        if (!file.matches("s[0-9]{4}-[0-9a-f]{12}[.]bin") || serial<1 || start<0 ||
                start>512*1024 || length<1 || length>128*1024 || start+length>512*1024) return;
        files.execute(() -> {
            try (InputStream in=getAssets().open("voice/"+file)) {
                int pos=0;
                while(pos<start) {
                    long n=in.skip(start-pos);
                    if(n<=0){if(in.read()<0)throw new IOException();n=1;}
                    pos+=(int)n;
                }
                byte[] piece=new byte[length];
                for(int i=0;i<length;){
                    int n=in.read(piece,i,length-i);
                    if(n<1)throw new IOException();
                    i+=n;
                }
                final String raw=android.util.Base64.encodeToString(piece,android.util.Base64.NO_WRAP);
                ui.post(()->post(object("type","clip","serial",serial,"data",raw)));
            } catch(Exception error) {
                ui.post(()->post(object("type","clip","serial",serial,"data","")));
            }
        });
    }
    private void initSpeech() {
        try{
            tts=new TextToSpeech(getApplicationContext(),status->ui.post(()->{
                if(destroyed)return;
                try{
                    if(status!=TextToSpeech.SUCCESS||tts==null)throw new IllegalStateException();
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                        public void onStart(String id){notifySpeech(id,"start");}
                        public void onDone(String id){notifySpeech(id,"done");}
                        public void onError(String id){notifySpeech(id,"error");}
                        public void onError(String id,int code){notifySpeech(id,"error");}
                    });
                    refreshVoices();ttsReady=true;
                }catch(Exception e){ttsFailed=true;}
                if(queued!=null&&active){JSONObject q=queued;queued=null;say(q);}
            }));
        }catch(Exception ex){ttsFailed=true;}
    }
    private void refreshVoices(){
        if(tts==null)return;
        voices.clear();
        try {
            Set<Voice> set=tts.getVoices();
            if(set!=null)for(Voice v:set) {
                if("en".equals(v.getLocale().getLanguage())&&!v.isNetworkConnectionRequired()
                        &&(v.getFeatures()==null||!v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)))
                    voices.add(v);
            }
            Collections.sort(voices,(a,b)->{
                int usA="US".equals(a.getLocale().getCountry())?1:0;
                int usB="US".equals(b.getLocale().getCountry())?1:0;
                int cmp=usB-usA;
                if(cmp==0)cmp=Integer.compare(b.getQuality(),a.getQuality());
                return cmp==0?a.getName().compareTo(b.getName()):cmp;
            });
        } catch(Exception ignored){}
        sendVoices();
    }
    private void sendVoices(){
        JSONArray rows=new JSONArray();int i=0;
        for(Voice v:voices){
            String name=label("英语 ","English ")+(++i);
            rows.put(object("name",name,"voiceURI",v.getName(),"lang",v.getLocale().toLanguageTag(),"localService",true));
        }
        post(object("type","voices","voices",rows));
    }
    private void say(JSONObject j) {
        String id=String.valueOf(j.optInt("id",0));
        String text=j.optString("text","");
        try{
            if(tts==null||!ttsReady||text.length()==0||text.length()>500)throw new IllegalStateException();
            Voice chosen=voices.isEmpty()?null:voices.get(0);
            for(Voice v:voices)if(v.getName().equals(j.optString("voice"))){chosen=v;break;}
            if(chosen!=null){
                if(tts.setVoice(chosen)!=TextToSpeech.SUCCESS)throw new IllegalStateException();
            }else {
                if(tts.setLanguage(Locale.US)<TextToSpeech.LANG_AVAILABLE)throw new IllegalStateException();
                Voice actual=tts.getVoice();
                if(actual==null||actual.isNetworkConnectionRequired()||
                      !"en".equals(actual.getLocale().getLanguage()))throw new IllegalStateException();
            }
            tts.setSpeechRate((float)Math.max(.6,Math.min(1.4,j.optDouble("rate",1))));
            if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,id)!=TextToSpeech.SUCCESS)
                throw new IllegalStateException();
        }catch(Exception e){notifySpeech(id,"error");}
    }
    private void notifySpeech(String id,String status) {
        try{
            final int n=Integer.parseInt(id);
            ui.post(()->post(object("type","speech","id",n,"status",status)));
        }catch(NumberFormatException ignored){}
    }
    // The system picker grants temporary access to just the chosen document.
    // Do not give the WebView any direct file or content URL access.
    private void chooseBook() {
        if(!active||!pageReady||picking){post(object("type","bookError"));return;}
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/epub+zip","text/plain","text/markdown","text/x-markdown","application/octet-stream","application/zip"});
        try{picking=true;startActivityForResult(intent,BOOK);}
        catch(Exception e){picking=false;post(object("type","bookError"));notice(label("设备未提供文件选择器。","File picker unavailable."));}
    }
    private void readSelectedBook(Uri uri) {
        files.execute(()->{
            String name="Reading.txt";
            String kind="application/octet-stream";
            try(android.database.Cursor c=getContentResolver().query(uri,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){
                if(c!=null&&c.moveToFirst()&&!c.isNull(0)){
                    String s=c.getString(0);
                    if(s!=null&&!s.isEmpty()&&s.length()<240)name=s;
                }
            }catch(Exception ignored){}
            try{String m=getContentResolver().getType(uri);if(m!=null&&"application/epub+zip".equals(m))kind=m;}catch(Exception ignored){}
            try(InputStream in=getContentResolver().openInputStream(uri)){
                if(in==null)throw new IOException();
                final String title=name,mime=kind;
                byte[] block=new byte[144*1024];
                int total=0,n;
                while((n=in.read(block))!=-1){
                    if(destroyed||Thread.interrupted())return;
                    if(n<1||n>24*1024*1024-total)throw new IOException();
                    total+=n;
                    final String part=android.util.Base64.encodeToString(block,0,n,android.util.Base64.NO_WRAP);
                    ui.post(()->post(object("type","bookPart","data",part)));
                }
                if(total==0)throw new IOException();
                final int size=total;
                ui.post(()->{picking=false;post(object("type","bookEnd","size",size,"name",title,"mime",mime));});
            }catch(Exception e){
                ui.post(()->{picking=false;post(object("type","bookError"));});
            }
        });
    }
    private void pickFile(boolean save,String json,boolean raw) {
        Intent i=new Intent(save?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        if(save){
            saveData=json.getBytes(StandardCharsets.UTF_8);
            if(saveData.length>MAX_JSON){saveData=null;notice(label("备份超过 6 MB，请缩小后重试。","This backup exceeds 6 MB. Reduce its size and retry."));return;}
            String day=new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(new Date());
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_TITLE,"NEONLEX-"+day+(raw?"-raw":"")+".json");
        }else{
            i.setType("*/*");
            i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
        }
        try{picking=true;startActivityForResult(i,save?CREATE:OPEN);}
        catch(Exception e){picking=false;saveData=null;notice(label("设备未提供文件选择器。","File picker unavailable."));}
    }
    @Override public void onActivityResult(int request,int result, Intent data){
        super.onActivityResult(request,result,data);
        if(request==BOOK){
            if(!picking)return;
            if(result!=RESULT_OK||data==null||data.getData()==null){
                picking=false;post(object("type","bookCancel"));return;
            }
            final Uri selected=data.getData();
            if(!"content".equals(selected.getScheme())){picking=false;post(object("type","bookError"));return;}
            readSelectedBook(selected);return;
        }
        if(request!=CREATE&&request!=OPEN)return;
        final byte[] bytes=saveData;saveData=null;picking=false;
        if(result!=RESULT_OK||data==null||data.getData()==null)return;
        final Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){notice(label("请选择系统文件管理器中的备份。","Choose a backup using your file manager."));return;}
        files.execute(()->{
            try{
                if(request==CREATE){
                    if(bytes==null)throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"w")){
                        if(out==null)throw new IOException();
                        out.write(bytes);
                    }
                    ui.post(()->notice(label("已保存学习备份。","Backup saved.")));
                }else{
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        final String text=read(in,MAX_JSON);
                        ui.post(()->post(object("type","file","data",text)));
                    }
                }
            }catch(Exception e){ui.post(()->notice(label("无法读写文件，请检查文件位置与大小。","Check the location and size of the file.")));}
        });
    }
    private static String read(InputStream in,int limit)throws IOException{
        if(in==null)throw new IOException();
        ByteArrayOutputStream buf=new ByteArrayOutputStream();
        byte[] part=new byte[16384];int n;
        while((n=in.read(part))!=-1){
            if(buf.size()+n>limit)throw new IOException();
            buf.write(part,0,n);
        }
        return buf.toString("UTF-8");
    }
    private void notice(String text){if(!destroyed)Toast.makeText(this,text,Toast.LENGTH_SHORT).show();}
    @Override public void onBackPressed(){
        if(web==null||!pageReady){finish();return;}
        web.evaluateJavascript("window.wordbayBack && window.wordbayBack()",result->{
            if(!destroyed&&!"true".equals(result))moveTaskToBack(true);
        });
    }
    @Override protected void onPause(){
        active=false;queued=null;
        if(tts!=null)tts.stop();
        if(web!=null){
            if(pageReady&&audioRequest==null)web.evaluateJavascript("window.wordbayPause && window.wordbayPause()",null);
            web.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();active=true;
        if(web!=null)web.onResume();
        if(ttsReady)refreshVoices();
    }
    @Override protected void onDestroy(){
        destroyed=true;queued=null;saveData=null;
        if(audioRequest!=null){audioRequest.deny();audioRequest=null;}
        if(tts!=null){tts.stop();tts.shutdown();tts=null;}
        if(port!=null){port.close();port=null;}
        if(web!=null){frame.removeView(web);web.destroy();web=null;}
        files.shutdownNow();ui.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
