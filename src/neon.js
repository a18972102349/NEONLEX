/* NEONLEX. The visible identity can change without renaming existing files, databases,
   Android app IDs, speech hosts, book keys or offline packs. */
const nlReduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const nlScenes=()=>[
 ['harbor',L('雨夜海港','Night harbor'),L('戴上耳机，听雨里的列车。','Headphones on. A train crosses the bay.')],
 ['dawn',L('晨光列车','Sunrise train'),L('窗外是海，天刚刚亮。','A window seat by the morning sea.')],
 ['orbit',L('星环天台','Rooftop orbit'),L('耳机猫和你一起等晚班车。','Your little co-pilot watches the sky.')],
 ['auto',L('随明暗切换','Automatic'),L('浅色用晨光，深色用雨夜。','Sunrise by day, city lights at night.')],
 ['plain',L('极简','Minimal'),L('收起首页大图和装饰动效。','Hide the banner art and effects.')]
];
const nlSpot=key=>SCENES.find(scene=>key==='city-'+scene.id);
const nlTheme=()=>[['dark',L('深色','Dark'),'Moon'],['light',L('浅色','Light'),'Sun'],['system',L('跟随系统','System'),'Smartphone']];
let nlDraft=null;
const nlPreferences=()=>modal==='neon'&&nlDraft?nlDraft:modal==='settings'&&settings?settings:state.prefs;
const neonMotion=()=>!nlReduced.matches&&!nlPreferences()?.still&&nlPreferences()?.visual!=='plain';
function neonLogo(){
 const label=L('霓语首页','NEONLEX home');
 const mark='<svg aria-hidden="true" viewBox="0 0 139 17" width="108" height="15" fill="currentColor" class="nl-mark"><g transform="skewX(-10) translate(3 0)" fill-rule="evenodd">'+
  '<path d="M0 16V1h4l9 9V1h4v15h-4L4 7v9Z M20 1h16v3H20Z M20 7h14v3H24v3h12v3H20Z M42 1h11l3 3v9l-3 3H42l-3-3V4Zm2 3-1 1v7l1 1h7l1-1V5l-1-1Z M59 16V1h4l9 9V1h4v15h-4l-9-9v9Z"/>'+
  '<path d="M80 1h4v12h11v3H80Z M98 1h16v3H98Z M98 7h14v3h-10v3h12v3H98Z M116 1h5l5 5 5-5h5l-7.5 7.5L136 16h-5l-5-5-5 5h-5l7.5-7.5Z" class="nl-mark-suffix"/></g></svg>';
 return button('nav','<img alt="" src="'+LOGO+'" width="40" height="40">'+L('<strong>霓语</strong>','')+mark,'logo nl-logo','home',label);
}
function nlTop(switches){
 return '<div class="nl-mode-row">'+switches+button('neon','<i class="nl-colors" aria-hidden="true"><i></i><i></i><i></i></i><span>'+L('换景','Style')+'</span>','nl-change','',L('换景与外观','Artwork and theme'),'aria-haspopup="dialog"')+'</div>';
}
function neonLinks(book=false){
 return '<div class="nl-features">'+epLaunch()+labLaunch(book)+(book?vxLink():'')+litLaunch(book)+'</div>';
}
function nlWeather(){
 return '<span class="nl-sky" aria-hidden="true"><i></i><i></i><i></i></span>';
}
function nlWaves(){
 // A graphic equalizer, deliberately not a progress bar. It only moves during speech.
 const bars=[6,11,20,31,17,8,6,13,28,50,40,17,25,45,70,44,18,10,7,18,37,51,32,16,9,6,8,16,28,17,8,16,37,24,47,69,86,56,40,16,29,51,42,28,17,11,8,5,13,24,34,24,15,20,28,21,11,6,9,15,10,5];
 return '<span class="nl-wave" aria-hidden="true">'+bars.map((v,i)=>'<i style="height:'+v+'%;--lag:-'+(i*137%830)+'ms"></i>').join('')+'</span>';
}
function nlApply(dark){
 const p=nlPreferences(),r=document.documentElement;
 const city=nlSpot(p.visual);
 const wall=city?'city':p.visual==='auto'?(dark?'harbor':'dawn'):p.visual||'harbor';
 // A CSS crop of one of the same four local scene atlases. Read only the
 // bundled scene index, never CSS or file paths from the imported preference.
 if(city){
  const k=city.art;
  const plate=['town','away','city','friends'][Math.floor(k/6)];
  r.style.setProperty('--map-plate','var(--map-'+plate+')');
  r.style.setProperty('--map-x',k%3*50+'%');
  r.style.setProperty('--map-y',Math.floor(k%6/3)*100+'%');
 }
 r.dataset.wall=wall;r.dataset.still=neonMotion()?'no':'yes';
 const h=document.querySelector('#nl-preview');
 if(h){
  const item=nlScenes().find(([id])=>id===wall)||nlScenes()[0];
  h.textContent=city?city.title:item[1];
 }
}
function nlMotionControl(p){
 return '<label class="pref-row nl-still"><span><b>'+L('减少动效','Reduce motion')+'</b><small>'+
 (nlReduced.matches?L('系统已开启减少动态效果。','Your device already limits motion.'):L('关闭装饰动画，保留播放进度与逐词提示。','Keep timing cues while hiding decorative motion.'))+
 '</small></span><input type="checkbox" role="switch" id="nl-still" '+(p.still?'checked':'')+'></label>';
}
function nlLooks(p,small=false){
 const all=nlScenes(),a=small?'pref':'neon-pick';
 const wall=p.visual||'harbor';
 const label=L('首页插画','Home artwork');
 const options=all.map(([k,t,detail],i)=>button(a,
   (i<3?'<span class="nl-thumb nl-'+k+'"></span>':ico(i===3?'CloudSun':'Square',17))+
   '<span>'+t+'</span><i class="nl-check">'+ico('Check',14,3)+'</i>',
   'nl-choice'+(i<3?' nl-art-choice':'')+(wall===k?' current':''),'visual|'+k,t+' · '+detail,A(wall===k))).join('');
 const chosen=nlSpot(wall);
 const jump=small?(chosen?'<p class="meta">'+L('已选城市插画 · ','Selected artwork · ')+chosen.title+'</p>':''):
     button('neon-collection',ico('Map',19)+'<b>'+L('城市画廊','City gallery')+'</b><span>'+L('24 张插画','24 artworks')+'</span>'+ico('LayoutGrid',17),'nl-map-link','','','aria-controls="nl-gallery"');
 return '<fieldset class="nl-palette"><legend>'+label+'</legend><div class="nl-choices">'+options+'</div>'+jump+'</fieldset>'+nlMotionControl(p);
}
function nlCityGrid(){
 const collection=SCENES.map(s=>{
   const id='city-'+s.id,on=nlDraft.visual===id,seen=state.doneScenes.includes(s.id);
   const title=s.title+(seen?L('，已完成理解题',', answered'):'');
   const badge=seen?'<i class="nl-stamp">'+ico('CheckCheck',14)+'</i>':'';
   return button('neon-pick',imageScene(s)+'<b>'+s.title+'</b>'+badge,'nl-spot'+(on?' current':''),'visual|'+id,title,A(on));
 }).join('');
 return '<div id="nl-gallery" hidden>'+button('neon-return',ico('ChevronLeft',18)+L('外观','Appearance'),'text-btn')+
  '<span class="nl-map-count">'+ico('CheckCheck',17)+L('已答题 ','Answered ')+state.doneScenes.length+' / '+SCENES.length+'</span>'+
  '<div class="nl-print-grid">'+collection+'</div></div>';
}
function nlShow(sceneId){
 nlDraft={theme:state.prefs.theme,visual:state.prefs.visual||'harbor',still:!!state.prefs.still};
 if(sceneId&&SCENES.some(s=>s.id===sceneId))nlDraft.visual='city-'+sceneId;
 const t=nlDraft.theme;
 const opts=nlTheme().map(([k,title,icon])=>button('neon-pick',ico(icon,17)+title,'chip'+(k===t?' active':''),'theme|'+k,'',A(k===t))).join('');
 const contents='<div class="nl-preview">'+nlWeather()+'<strong id="nl-preview" aria-live="polite"></strong></div>'+
   '<div class="settings-body nl-panels"><fieldset><legend>'+L('界面明暗','Appearance')+'</legend><div class="pref-options">'+opts+'</div></fieldset>'+nlLooks(nlDraft)+'</div>'+nlCityGrid()+
   '<div class="panel-footer">'+button('neon-apply',L('应用外观','Apply style'),'primary wide')+'</div>';
 sheet('neon',L('换景与外观','Artwork and theme'),contents,'nl-studio settings-panel');
 setAppearance();if(sceneId)nlMapView(true);
}
function nlMapView(inside){
 const gallery=$('#nl-gallery'),opts=$('.nl-panels');
 if(!gallery||!opts)return;
 gallery.hidden=!inside;opts.hidden=inside;
 $('#panelTitle').textContent=inside?L('城市画廊','City gallery'):L('换景与外观','Artwork and theme');
 const scroller=panel.querySelector('.sheet-scroll');
 scroller.scrollTop=0;
 const target=inside?gallery.querySelector('.current')||gallery.querySelector('button'):opts.querySelector('[data-a="neon-collection"]');
 target?.focus?.({preventScroll:true});
 if(inside&&target?.classList.contains('current'))target.scrollIntoView({block:'center'});
}
function nlClick(a,p,el){
 if(a==='neon'){nlShow(p);return}
 if(modal!=='neon'||!nlDraft)return;
 if(a==='neon-collection'||a==='neon-return'){nlMapView(a==='neon-collection');return}
 if(a==='neon-pick'){
   const [k,v]=p.split('|'),list=k==='theme'?nlTheme():k==='visual'?nlScenes():[];
   if(!list.some(item=>item[0]===v)&&!(k==='visual'&&nlSpot(v)))return;
   nlDraft[k]=v;
   for(const n of panel.querySelectorAll('[data-a="neon-pick"]')){
     if(!n.dataset.p.startsWith(k+'|'))continue;
     n.classList.toggle(k==='theme'?'active':'current',n===el);
     n.setAttribute('aria-pressed',String(n===el));
   }
   setAppearance();return;
 }
 if(a==='neon-apply'){
   Object.assign(state.prefs,nlDraft);
   const ok=persist();closePanel();
   if(ok)toast(L('外观已保存','Style saved'));
 }
}
nlReduced.addEventListener?.('change',()=>nlApply(document.documentElement.dataset.theme==='dark'));
