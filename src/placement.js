/* Optional low-stakes course sampler. Recommendations never write a learning event. */
(function(root){
'use strict';
const read=(scene,line,ask,options,key,why)=>({type:'read',scene,line,ask,options,key,why});
const spell=(scene,line,ask,key,why)=>({type:'spell',scene,line,ask,key,why});
const sets={
 日常:[
  read('cafe','I’ll have it here, thanks.','这位顾客打算怎么做？',['打包带走','坐下来喝','再加一杯'],1,'have it here 指在店里享用。想带走可以说 to go。'),
  spell('market','These pears are _ enough to eat.','这些梨已经熟到可以吃了。','ripe','ripe 表示水果成熟了，enough 放在形容词后。'),
  read('exchange','Would you like a refund or a different size?','店员提供了哪两种选择？',['退钱或换码','换色或修理','退货或打折'],0,'refund 是退款，a different size 是另一个尺码。'),
  spell('flowers','Could you _ the flowers in brown paper?','可以用牛皮纸把花包起来吗？','wrap','wrap … in paper 是用纸包住物品。开头的 w 不发音。'),
  read('books','It’s out of stock, but we can order it for you.','店里这本书目前是什么情况？',['只剩一本','已被预订','没有现货，可以代订'],2,'out of stock 是缺货，in stock 是有现货。'),
  spell('parcel','Can I _ my package online?','我能在线追踪自己的包裹吗？','track','track a package 是跟踪包裹的物流信息。')
 ],
 旅行:[
  read('street','It’s next to the museum, across from the park.','你要去的地方在哪里？',['博物馆对面','公园里面','博物馆旁边'],2,'next to 表示紧邻，across from 表示在对面。'),
  spell('rail','Which _ does the train leave from?','这班列车从几号站台发车？','platform','问火车从哪个站台发车可以用 which platform。'),
  read('bike','The first hour is free. After that, it’s five dollars per hour.','骑两小时一共要付多少钱？',['五美元','十美元','十五美元'],0,'首小时免费，只需要算第二个小时的费用。'),
  spell('air','Is there an _ seat on this flight?','这趟航班有靠过道的座位吗？','aisle','靠过道是 an aisle seat，aisle 的 s 不发音。'),
  read('hotel','Please check out by eleven. We can keep your bags until six.','酒店允许你做什么？',['六点退房','退房后寄存行李至六点','十一点后才能取行李'],1,'by eleven 是最迟十一点，until six 是一直到六点。'),
  spell('dinner','Could we pay _ tonight?','我们今晚能分开付款吗？','separately','pay separately 表示分开结账。注意 separate 中间的 a。')
 ],
 职场:[
  read('desk','I got your message, but the attachment is missing.','同事还需要什么？',['邮件主题','缺失的附件','会议邀请'],1,'the attachment is missing 表示收到正文却没有收到附件。'),
  spell('interview','I have five years of _ in design.','我有五年的设计经验。','experience','谈积累的经验时，experience 通常不可数。'),
  read('meet','Could we move our call up from four to three?','对方希望怎样调整通话？',['提前一小时','延后一小时','改到明天'],0,'from four to three 说明从四点改到三点。'),
  spell('desk','I can read the file, but I can’t _ it.','我可以读这个文件，但没法编辑它。','edit','read 是读取，edit 是编辑。两种权限可以分开设置。'),
  read('project','The design is on track, but the launch may be delayed.','哪件事可能会推迟？',['设计','招聘','产品发布'],2,'on track 是按计划进行，but 引出发布可能延误。'),
  spell('meet','I’ve added the budget to the _.','我已把预算加进会议议程。','agenda','add an item to the agenda 表示把一项内容加入议程。')
 ],
 社交:[
  read('meetup','We live in the same building. What a small world!','说话的人发现了什么？',['两人住在同一栋楼','两人同一天生日','对方要搬家'],0,'What a small world! 常用来感叹巧合。'),
  spell('tennis','Could I _ your racket for a minute?','可以借用一下你的球拍吗？','borrow','从别人那里借来用 borrow。把自己的东西借出去用 lend。'),
  read('cinema','The early show is sold out. How about the one at nine?','朋友为什么提议换场次？',['票价更便宜','早场时间变了','前一场的票卖完了'],2,'sold out 表示售罄，the one at nine 指九点那场。'),
  spell('hobby','Would you like to _ our painting group?','你想加入我们的绘画小组吗？','join','join 后可以直接接想加入的团体。'),
  read('visit','Please leave out the cheese. I’ll bring some fruit.','主人准备食物时需要注意什么？',['多放奶酪','不要加奶酪','不必买饮料'],1,'leave out 在这里指制作食物时不放某种配料。'),
  spell('birthday','Let’s keep the party a _ until Friday.','周五前，我们先对派对的事保密吧。','secret','keep something a secret 表示对一件事保密。')
 ]
};
function correct(item,value){
 if(value==null)return false;
 return item.type==='read'?value===item.key:String(value).normalize('NFKC').trim().toLowerCase().replace(/[.。!?！？」”]+$/,'')===item.key;
}
function result(group,answers,scenes,words,memo){
 const list=sets[group];
 if(!list||list.length!==answers.length)return null;
 const unseen=sc=>words.some(w=>w.scene===sc&&!memo[w.id]);
 const scores=list.map((item,i)=>correct(item,answers[i]));
 const missed=list.filter((_,i)=>!scores[i]);
 const candidates=scenes.filter(sc=>sc.group===group);
 const advanced=candidates.filter(sc=>sc.level==='B1').map(sc=>sc.id);
 const order=[...new Set([...missed.map(q=>q.scene),...advanced,...candidates.map(s=>s.id)])];
 const scene=order.find(unseen)||order[0];
 const byType=type=>scores.reduce((n,ok,i)=>n+Number(ok&&list[i].type===type),0);
 return {scene,read:byType('read'),spell:byType('spell'),scores,complete:!unseen(scene),strategy:missed.length?'guided':'test'};
}
const api={sets,correct,result};
root.WordbayPlacement=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
