/* Supplementary phrases reuse the appropriate lesson/scene examples in all builds. */
'use strict';
const path=require('node:path'),fs=require('node:fs');
module.exports=function expressions(words){
 const {lessons}=require('./ear-data.js');
 const examples=new Map(words.map(w=>[w.en.toLowerCase().replace(/[’‘]/g,"'"),w]));
 const seen=new Set();
 const phrases=fs.readFileSync(path.join(__dirname,'shelf/expressions.tsv'),'utf8').trimEnd().split(/\r?\n/).map(line=>{
    const [key,zh,en,ipa,ex,tr,note,...other]=line.split('\t');
    if(!key||!en||other.length||seen.has(key))throw Error('Invalid phrase '+key);
    seen.add(key);
    const coach=lessons.findIndex(x=>x.key===key),lesson=lessons[coach],w=examples.get(key);
    const row={key:key.toLowerCase(),en:key,ipa:ipa||w?.ipa,pos:w?.pos||'表达',zh:zh||w?.zh,def:en,coach,
       ex:ex||lesson?.line||w?.ex,tr:tr||lesson?.zh||w?.tr,note:note||lesson?.note||w?.note||'',scene:w?.id||''};
    if(!row.ipa||!row.zh||!row.tr||!row.ex||!row.ex.toLowerCase().replace(/[’‘]/g,"'").includes(row.key))throw Error('Missing phrase data for '+key);
    return row;
 });
 const names=new Set(phrases.map(w=>w.key));
 const supplements=fs.readFileSync(path.join(__dirname,'shelf/supplement.tsv'),'utf8').trimEnd().split(/\r?\n/).map(line=>{
   const [en,ipa,pos,zh,def,ex,tr,note='',...excess]=line.split('\t'),key=en.toLowerCase();
   if(names.has(key)||excess.length||!/^[a-z]+(?:[-'][a-z]+)*$/i.test(en)||!ipa||ipa.includes('/')||!pos||
      !/[\u4e00-\u9fff]/.test(zh)||!def||!ex||!/[\u4e00-\u9fff]/.test(tr)||/[<>\u4e00-\u9fff]/.test(ex+def)||
      !new RegExp('\\b'+key+'\\b','i').test(ex.replace(/[’‘]/g,"'")))throw Error('Invalid supplemental entry '+en);
   names.add(key);
   return {key,en,ipa,pos,zh,def,ex,tr,note,scene:'',coach:-1,supplement:true};
 });
 const standard=new Map(supplements.map(w=>[w.key,w]));
 for(const row of fs.readFileSync(path.join(__dirname,'shelf/supplement-forms.tsv'),'utf8').trimEnd().split(/\r?\n/)){
   const [key,plural='',forms='',other='',...extra]=row.split('\t'),w=standard.get(key);
   const variants=[...new Set([plural.toLowerCase(),...forms.split('/'),...other.split(' ')].filter(Boolean))];
   if(!w||w.variants||extra.length||!variants.length||variants.some(v=>!/^[a-z]+$/.test(v))||
      (forms&&forms.split('/').length!==4))throw Error('Invalid supplementary forms '+key);
   Object.assign(w,{plural,forms,variants});
 }
 return phrases.concat(supplements);
};
