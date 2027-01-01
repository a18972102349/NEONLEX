/* A production is indexed by source paragraph, not by pagination. This keeps
   the same performance after a font change, and allows two different takes of
   repeated text such as “My dear Mr. Bennet,”. */
(function(root){
'use strict';
function create(data,tracks,normalize){
 const table=[],lookup=new Map(),byText=new Map(),byTrack=new Map();
 let previous=-1,seconds=0;
 for(const [id,p,role] of data.parts){
   const clip=tracks.get(id);
   if(!clip||byTrack.has(id)||!Number.isInteger(p)||p<previous||p>previous+1||!Object.hasOwn(data.actors,role))throw Error('Chapter alignment '+id);
   const at=byTrack.size;
   const pause=data.gaps?.[at]??(at===data.parts.length-1?0:data.parts[at+1][1]===p?160:430);
   if(!Number.isInteger(pause)||pause<0||pause>2000)throw Error('Chapter pause '+id);
   const cue={id,p,role,pause,text:clip.text,voice:data.actors[role],clip,at:byTrack.size};
   if(!table[p])table[p]=[];
   table[p].push(cue);byTrack.set(id,cue);byText.set(normalize(cue.text),cue);
   seconds+=clip.duration+pause/1000;previous=p;
 }
 for(const cues of table){
   const text=normalize(cues.map(x=>x.text).join(' '));
   if(lookup.has(text))throw Error('Repeated paragraph');
   lookup.set(text,cues);
 }
 return {book:data.book,index:data.index,table,byTrack,seconds,actors:data.actors,
   get:t=>lookup.get(normalize(t)),match:t=>byText.get(normalize(t))};
}
// A printed sentence can span several audio takes and the saved excerpt
// may have been shortened. Find its original paragraph and preserve every
// contiguous take, including the voices before and after the tapped word.
function passage(perf,reader,card,anchor=''){
 if(!card?.term||!card.quote||card.book!==perf.book||!Number.isInteger(card.offset)||card.offset<0||
    card.quote.slice(card.offset,card.offset+card.term.length)!==card.term)return null;
 const source=anchor&&perf.byTrack.get(anchor);
 if(anchor&&!source)return null;
 const possible=source?[perf.table[source.p]]:perf.table;
 let result=null;
 for(const group of possible){
   const text=group.map(x=>x.text).join(' ');
   let pos=text.indexOf(card.quote);
   if(pos<0)continue;
   const cues=reader.cues(text,group);
   while(pos>=0){
     const at=pos+card.offset;
     const hit=cues.findIndex(c=>c.start<=at&&at<c.end);
     if(hit>=0&&(!anchor||group[hit].id===anchor)){
       const [lo,hi]=reader.excerptEdges(text,at,card.term.length);
       const rows=group.filter((v,i)=>cues[i].end>lo&&cues[i].start<hi);
       if(rows.length){
         if(result&&result[0].id!==rows[0].id)return null;
         result=rows;
       }
     }
     pos=text.indexOf(card.quote,pos+1);
   }
 }
 return result;
}
if(typeof module!=='undefined'&&module.exports)module.exports={create,passage};else root.WordbayChapter={create,passage};
})(globalThis);
