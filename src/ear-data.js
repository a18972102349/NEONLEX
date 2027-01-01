/* Phrases are recorded both in context and on their own. The bar marks a sense group, never a request to pause within the full sentence. */
(function(root){
'use strict';
const groups=['弱读','连读','意群','长句'];
const lessons=[
 ['a little','I need|a little more time|before I can give you|a clear answer.','我还需要一点时间，才能给你明确的答复。','冠词 a 在这里轻读 /ə/，和 little 连成一组。把重音放到 little 的第一拍和 time 上。'],
 ['a cup of','Would you like|a cup of tea|while you wait?','你等的时候要不要喝杯茶？','把 a 读得短而轻，of 可以弱读为 /əv/。听清 cup 和 tea 这两个重音。'],
 ['can you','Can you show me|how to get to the station?','你能告诉我去车站怎么走吗？','普通请求里的 can 常弱读为 /kən/。听听重音怎样落在 show 和 station 上。'],
 ['to the','We took the bus|to the museum|after lunch.','午饭后，我们坐公交车去了博物馆。','to the 放轻。这里 to 接辅音，常读成 /tə/。'],
 ['an hour','It took us|an hour and a half|to get there.','我们花了一个半小时才到那儿。','hour 开头的 h 不发音。把 an 的 /n/ 轻轻带到后面的元音上。'],
 ['for a','I went out|for a walk|before dinner.','晚饭前我出去散了会儿步。','美式英语里 for 可以弱读为 /fɚ/，后面接轻读的 a，重音落在 walk 上。'],
 ['and a','I ordered|a sandwich and a salad|for lunch.','午饭我点了一个三明治和一份沙拉。','中间的 and a 轻快带过。让 sandwich 和 salad 各占一个重拍。'],
 ['should have','We should have left|a little earlier|this morning.','今天早上我们本该早一点出发。','should have 里的 have 常读得很轻。先模仿 left 和 earlier 的节奏，再补进小词。'],
 ['pick it up','I can pick it up|on my way home|this evening.','今晚回家的路上我可以顺便去取。','把 pick 末尾的 /k/ 接到 it，再把 it 和 up 连起来。不要在三个词之间停顿。'],
 ['turn it on','Could you turn it on|and check the sound?','你能打开它，检查一下声音吗？','turn 的尾音 /n/ 连向 it。美式口语里，元音之间的 t 常会轻轻一弹。'],
 ['an apple','I packed|an apple and some bread|for the trip.','我为这趟旅行带了一个苹果和一些面包。','听 an 的尾音怎样贴到 apple 前面。连读时不需要增加新的音节。'],
 ['look it up','If you forget the word,|look it up|in your dictionary.','如果忘了这个词，就查查词典。','把 look it up 当作一整组来读。先听清 up，再模仿前面两个音节。'],
 ['take a look','Come over|and take a look|at this map.','过来看看这张地图。','让 take 的尾音 /k/ 带出轻读的 a。注意 look 和 map 两处重音。'],
 ['out of','We ran out of milk|just before|the guests arrived.','就在客人到来之前，我们的牛奶用完了。','听 out 和 of 怎样连起来。先抓住 ran、milk 和 arrived，再补齐中间的词。'],
 ['leave it open','Please leave it open|until the paint dries.','油漆干之前请让它一直开着。','leave 结尾的 /v/ 不能丢掉，让它直接过渡到 it 的元音。'],
 ['in an hour','The next train|will be here|in an hour.','下一班火车一小时后到。','把 in an hour 放在一口气里说完，注意两个 /n/ 分别衔接后面的元音。'],
 ['if you have time','If you have time|after the meeting,|could you help me|check these numbers?','会后如果你有空，能帮我核对一下这些数字吗？','先交代时间条件，再提出请求。逗号处稍作停顿，check these numbers 放在一起。'],
 ['even though','Even though it was raining,|we decided to walk|the rest of the way.','尽管下着雨，我们还是决定走完剩下的路。','让步从句交代背景，主句传达决定。听一听 raining 后的停顿。'],
 ['as soon as','As soon as I get home,|I’ll send you the photos|we took at the beach.','我一到家就把我们在海滩拍的照片发给你。','先抓住 send you the photos。最后一组说明是哪些照片，不要拆散 at the beach。'],
 ['a little more','Could you speak|a little more slowly|so I can write down|the address?','你能说慢一点吗？这样我能记下地址。','中间是一整组礼貌请求。a 弱读，重音落在 slowly 和最后的 address 上。'],
 ['by the time','By the time we arrived,|the last bus|had already left.','我们赶到时，末班车已经开走了。','第一组交代时间。后面先说主语 the last bus，再完整说出 had already left。'],
 ['instead of','Instead of taking a taxi,|we rented two bikes|and rode along the river.','我们没有打车，租了两辆自行车沿河骑行。','先说放弃的方案，再说实际做的两件事。rented 和 rode 的重音相互呼应。'],
 ['the reason why','The reason why I called|was to ask|if we could move the meeting|to Friday.','我打电话是想问一下能不能把会议改到周五。','第一组整体作主语。别在 reason 和 why 之间断开，最后把 Friday 说清楚。'],
 ['what I mean','What I mean is|that we need a little more time|to understand the results|before we make a decision.','我的意思是，在作决定前，我们还需要一点时间来理解这些结果。','先说核心内容 we need a little more time。后两组依次补充目的和时间。'],
 ['a little earlier','If we leave a little earlier|than we did last Friday,|we can take the train|and still have time for breakfast|before the meeting starts.','如果我们比上周五早走一点，就能坐火车去，开会前还来得及吃早饭。','条件句先听 leave 和 earlier，比较的对象到 Friday 才说完。后半句里 take 和 have 共用前面的 can。'],
 ['as long as','As long as you keep the receipt|and bring the jacket back|within a month,|you can exchange it for a different size|at any of our stores.','只要保留收据，在一个月内把外套拿回来，就能到我们任何一家门店换尺码。','keep 和 bring 是并列的两个条件。听到 you can 时，留意接下来能做什么。把 for a 接起来轻读。'],
 ['a little more slowly','Because the line kept breaking up,|I asked her to speak|a little more slowly|and to repeat the last three numbers|of the address.','因为电话断断续续，我请她说慢一点，把地址里的最后三个数字再说一遍。','先听清原因 breaking up。然后找出两个请求 speak 和 repeat，夹在中间的 a little more slowly 只修饰 speak。'],
 ['because of','We missed the last bus|because of the heavy rain,|so a friend who lived nearby|offered to drive us home|after she finished work.','大雨让我们错过了末班车。一位住在附近的朋友主动提出，下班后开车送我们回家。','because of 后接名词组，so 引出结果。who lived nearby 说明是哪位朋友，先连起来听 a friend offered。'],
 ['a little practice','A little practice before class|might seem like a small thing,|but it can make it easier|to follow a fast conversation|without translating every word.','课前稍微练习一下看似不起眼，却能帮你跟上语速很快的对话，不用逐字翻译。','句首 A 是轻读的冠词 /ə/。先听清 practice 和 small，再抓住 but 后真正想说的 make it easier。'],
 ['in fact','I thought the walk back to the hotel|would take at least an hour,|but in fact|we were sitting down to dinner|less than twenty minutes later.','我以为走回酒店至少得一小时，结果不到二十分钟，我们就已经坐下来吃晚饭了。','听听 an hour 和 twenty minutes 的对比。but in fact 把预期转向实际情况，跟读时把两个时间说清楚。'],
 ['a couple of','The small bookshop by the station,|which opened a couple of years ago,|has become a place|where people meet after work|to talk about books.','车站旁的小书店开了两三年，如今成了大家下班后碰面聊书的地方。','两处逗号之间是在补充开店时间。先试着连读 The small bookshop has become a place，再加回中间那一段。'],
 ['according to','Plan A,|according to the message|we got this morning,|is to spend a little time at the museum|before we head down to the river.','根据我们今天早上收到的消息，A 方案是先在博物馆待一会儿，再去河边。','同一句里有两个 a。Plan A 的字母读 /eɪ/，a little 里的冠词读 /ə/。先抓住 Plan A is to spend 这条主线。']
].map(([key,script,zh,note],i)=>({key,parts:script.split('|'),line:script.replaceAll('|',' '),zh,note,topic:groups[i>>3]}));
const api={groups,lessons};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayEar=api;
})(globalThis);
