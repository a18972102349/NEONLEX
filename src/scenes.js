/* Wordbay. Original mini-dialogues. Columns in each dialogue are English and Chinese.
   The comprehension key is zero-based. Levels are editorial estimates. */
(function(root){
'use strict';
const scenes = [
{
 id:'cafe', translation:'麻烦给我来一杯小杯热拿铁，打包带走，好吗？', group:'日常', title:'咖啡店点单', en:'Coffee to Go', level:'A2', aim:'说出想喝的咖啡、杯型和是否外带。', roles:['店员','顾客'],
 dialogue:[
 ["Hi! What can I get for you?","你好！想喝点什么？"],
 ["Could I get an iced latte, please?","请给我一杯冰拿铁，好吗？"],
 ["Sure. What size would you like?","好的。您要多大杯的？"],
 ["Medium, with oat milk. Is that extra?","中杯，加燕麦奶。需要额外付费吗？"],
 ["It's fifty cents more. For here or to go?","多收五十美分。堂食还是外带？"],
 ["To go, please. Can I get a receipt?","请帮我打包。能给我一张小票吗？"]
 ],
 question:'顾客为什么要多付五十美分？', options:['换成大杯','换成燕麦奶','需要外带'], key:1,
 why:'顾客问燕麦奶是否要加钱，店员紧接着回答 “It’s fifty cents more.”',
 task:'你想要一杯小杯热拿铁，带走。试着用一句话说完。', model:'Could I get a small hot latte to go, please?', focus:'把大小、冷热放在饮品前，把 to go 放在饮品后。'
},
{
 id:'flowers', translation:'我想给朋友买些黄花。我的预算是二十美元。', group:'日常', title:'挑一束鲜花', en:'A Bunch of Tulips', level:'A2', aim:'告诉店员你的预算、用途和包装要求。',roles:['顾客','店员'],
 dialogue:[
 ["I'm looking for a gift for my sister.","我想给妹妹挑份礼物。"],
 ["How about a bunch of pink tulips?","一束粉色郁金香怎么样？"],
 ["They're lovely. How much are they?","真漂亮。多少钱？"],
 ["They're fifteen dollars, including a card.","十五美元，含一张卡片。"],
 ["Perfect. Could you wrap them in brown paper?","太好了。能用牛皮纸包起来吗？"],
 ["Of course. Would you like a ribbon, too?","当然。还需要系一条丝带吗？"]
 ],
 question:'这束花的价格已经包含什么？',options:['一个花瓶','一张卡片','一次配送'],key:1,
 why:'including a card 表示价格里已经包含一张卡片。',task:'想给朋友买束黄花，预算二十美元，怎么告诉店员？',model:"I'm looking for some yellow flowers for a friend. My budget is twenty dollars.",focus:'用 I’m looking for … 说明需求，再说出预算。'
},
{
 id:'market', translation:'可以先尝一块吗？我要三磅橙子。', group:'日常', title:'逛周末市集', en:'At the Market', level:'A2', aim:'询问水果单价、挑选成熟度，并说明要买多少。', roles:['顾客','摊主'],
 dialogue:[
 ["How much are these peaches?","这些桃子怎么卖？"],
 ["Three dollars a pound. Try a sample!","每磅三美元。尝一块吧！"],
 ["So sweet! Are they all this ripe?","真甜！这些都这么熟吗？"],
 ["These are. The ones in that basket are firmer.","这些是。那个篮子里的更硬一些。"],
 ["I'll take two pounds of the firm ones.","我要两磅硬一点的。"],
 ["Here you go. That's six dollars in total.","给您。一共六美元。"]
 ],
 question:'顾客最后买了什么？',options:['一磅很熟的桃子','两磅软桃','两磅偏硬的桃子'],key:2,why:'firm ones 指代更硬的桃子。顾客说的是 two pounds。',
 task:'你想尝一块橙子，再买三磅。试着向摊主开口。',model:'Could I try a sample? I’ll take three pounds of oranges.',focus:'pound 是可数单位，三磅用 three pounds of。'
},
{
 id:'books', translation:'能推荐一本旅行书吗？现在有货吗？',group:'日常',title:'在书店找书',en:'The Last Copy',level:'B1',aim:'询问库存，在没货时预订一本书。',roles:['读者','店员'],
 dialogue:[
 ["Could you recommend a short novel?","能推荐一本篇幅短一些的小说吗？"],
 ["This one is a mystery set on an island.","这本是以海岛为背景的悬疑小说。"],
 ["It sounds great. Do you have it in paperback?","听起来不错。你们有平装版吗？"],
 ["We sold our last copy this morning.","最后一本平装版今天早上卖掉了。"],
 ["Could you order one for me, then?","那能帮我订一本吗？"],
 ["Sure. You can pick it up on Friday.","可以。你周五就能来取。"]
 ],
 question:'读者周五可以做什么？',options:['来取预订的平装书','参加签售会','退回一本旧书'],key:0,why:'店员答应订书，并说可以在周五 pick it up。',
 task:'你想请店员推荐一本旅行书，并确认是否有现货。',model:'Could you recommend a travel book? Is it in stock?',focus:'用 recommend 加书的类型，接着用 in stock 问库存。'
},
{
 id:'picnic', translation:'周日有空去野餐吗？我们一点左右在公园见吧。',group:'日常',title:'相约海边野餐',en:'A Picnic by the Sea',level:'A2',aim:'和朋友商定时间、集合地点和分工。',roles:['艾米','本'],
 dialogue:[
 ["Are you free for a picnic on Saturday?","你周六有空去野餐吗？"],
 ["Sure! The forecast says it'll be sunny.","好啊！天气预报说会是晴天。"],
 ["Let's meet by the pier around noon.","我们中午左右在码头边碰面吧。"],
 ["Sounds good. I'll bring a blanket and some fruit.","好。我带毯子和水果。"],
 ["Great. I'll pack sandwiches and lemonade.","太好了。我来装三明治和柠檬水。"],
 ["Let's find a spot in the shade this time.","这次咱们找个阴凉的地方吧。"]
 ],
 question:'本答应带哪两样东西？',options:['柠檬水和三明治','毯子和水果','毯子和三明治'],key:1,why:'本说 “I’ll bring a blanket and some fruit.”，三明治和柠檬水由艾米准备。',
 task:'邀请朋友周日野餐，提议一点左右在公园碰面。',model:'Are you free for a picnic on Sunday? Let’s meet at the park around one.',focus:'around 放在时间前，表示大约几点。'
},
{
 id:'bakery', translation:'麻烦给我一条原味面包，帮我切片，再来三个小圆面包，好吗？',group:'日常',title:'面包店的早晨',en:'Fresh from the Oven',level:'A2',aim:'选面包、问配料，并提出切片要求。',roles:['店员','顾客'],
 dialogue:[
 ["Good morning! The bread is still warm.","早上好！面包还是热的。"],
 ["Lovely. Does this loaf contain nuts?","真好。这条面包含坚果吗？"],
 ["Yes, it does. The plain one doesn't.","含有。原味的那条不含坚果。"],
 ["I'll take the plain one. Could you slice it?","我要原味的。可以帮我切片吗？"],
 ["Sure. Would you like anything else?","好。还需要别的吗？"],
 ["Two rolls, please. That's all.","再来两个小圆面包。就这些。"]
 ],
 question:'顾客请店员切哪种面包？',options:['带坚果的那条','小圆面包','原味的那条'],key:2,why:'顾客先说 the plain one，随后用 it 指代这条面包。',
 task:'要一条原味面包，请店员切片，再要三个小圆面包。',model:'Could I have a plain loaf, sliced, and three rolls, please?',focus:'loaf 指一整条面包，roll 指单个小圆面包。'
},
{
 id:'rail', translation:'有直达机场的火车吗？如果没有，我在哪里换车？',group:'旅行',title:'赶上海边列车',en:'The Coastal Train',level:'A2',aim:'确认站台、换乘地点和到站时间。',roles:['乘客','站务员'],
 dialogue:[
 ["Excuse me, which platform is the train to Bay Park on?","打扰一下，去海湾公园的车在哪个站台？"],
 ["Platform four. It leaves in ten minutes.","四号站台。十分钟后发车。"],
 ["Is it a direct train?","是直达车吗？"],
 ["No, you need to change at Central Station.","不是，你需要在中央车站换车。"],
 ["What time will I arrive at Bay Park?","我几点能到海湾公园？"],
 ["At eleven thirty, if both trains are on time.","如果两班车都准点，十一点半到。"]
 ],
 question:'乘客需要在哪一站换车？',options:['中央车站','海湾公园站','终点站'],key:0,why:'change at Central Station 表示在中央车站换乘。四号是出发站台。',
 task:'问去机场的车是否直达，如果不直达，在哪里换车。',model:'Is there a direct train to the airport? If not, where do I change?',focus:'问有没有某班车可用 Is there …?，换乘用 change。'
},
{
 id:'air', translation:'我想托运一个箱子。可以给我安排一个靠过道的座位吗？',group:'旅行',title:'机场办理值机',en:'Ready to Board',level:'B1',aim:'说明座位偏好，听懂登机时间和登机口。',roles:['地勤','乘客'],
 dialogue:[
 ["May I see your passport, please?","请出示您的护照。"],
 ["Here you are. Could I have an aisle seat?","给您。能给我一个靠过道的座位吗？"],
 ["Of course. Are you checking any bags today?","可以。今天有行李要托运吗？"],
 ["Just this suitcase. I'll keep my carry-on.","只托运这个箱子。我会带着随身行李。"],
 ["Here's your boarding pass. Your gate is twelve.","这是您的登机牌。登机口是十二号。"],
 ["Thank you. I see boarding starts at nine.","谢谢。我看到九点开始登机。"]
 ],
 question:'乘客想坐在哪里？',options:['靠窗','靠过道','中间'],key:1,why:'aisle seat 就是靠过道的座位，aisle 中的 s 不发音。',
 task:'告诉地勤你有一个箱子要托运，还想要靠过道的座位。',model:'I’d like to check one suitcase. Could I have an aisle seat, please?',focus:'用 check 加行李表示托运。Could I have …? 可以礼貌地选座。'
},
{
 id:'hotel', translation:'我用 Chen 这个姓订了房。可以晚一点退房吗？',group:'旅行',title:'酒店办理入住',en:'A Room with a View',level:'B1',aim:'核实预订，询问早餐和退房时间。',roles:['住客','前台'],
 dialogue:[
 ["Hi, I'd like to check in. I have a reservation under Lee.","你好，我想办理入住。我用 Lee 这个姓订了房。"],
 ["Welcome! A double room for two nights, right?","欢迎光临！一间大床房，住两晚，对吗？"],
 ["That's right. Is breakfast included?","没错。房费包含早餐吗？"],
 ["Yes, we serve it from seven to ten downstairs.","包含。早餐七点到十点在楼下供应。"],
 ["Great. What time do I need to check out?","太好了。我需要几点退房？"],
 ["By noon tomorrow? Sorry, I mean the day after tomorrow.","明天中午前？抱歉，我是说后天中午前。"]
 ],
 question:'前台更正后，住客最晚什么时候退房？',options:['明早十点','明天中午','后天中午'],key:2,why:'I mean 引出了更正后的时间。the day after tomorrow 是后天。',
 task:'用 Chen 这个姓办理入住，询问是否可以延迟退房。',model:'I have a reservation under Chen. Could I check out a little later?',focus:'under 后面接预订使用的名字，later 说明往后推。'
},
{
 id:'desk', translation:'我没收到附件。能改发一个链接给我吗？',group:'职场',title:'远程协作',en:'The Missing File',level:'B1',aim:'说明附件缺失，请同事补发文件或共享链接。',roles:['同事甲','同事乙'],
 dialogue:[
 ["Thanks for the email. I can't find the attachment.","谢谢你的邮件。我没找到附件。"],
 ["Sorry about that. I'll send you a link instead.","不好意思。我改发一个链接给你。"],
 ["I can open it, but I don't have permission to edit.","能打开，但我没有编辑权限。"],
 ["Try again. You should have access now.","再试一下。现在你应该有权限了。"],
 ["That worked! I'll finish the draft by four.","可以了！我会在四点前完成初稿。"],
 ["Great. Let me know when it's ready for review.","好，准备好可以审阅时告诉我。"]
 ],
 question:'打开链接后，同事甲还遇到了什么问题？',options:['没有编辑权限','忘记了密码','草稿已经被删除'],key:0,why:'but 后面说明真正的问题。能打开链接与有编辑权限是两回事。',
 task:'告诉同事你没收到附件，请对方直接发链接。',model:'I didn’t get the attachment. Could you send me a link instead?',focus:'instead 放在句末可以表示改用另一种办法。'
},
{
 id:'meet', translation:'我周一时间有冲突。能把会议改到周二三点吗？',group:'职场',title:'调整会议时间',en:'Can We Reschedule?',level:'B1',aim:'解释时间冲突、提议改期，并确认后续安排。',roles:['同事甲','同事乙'],
 dialogue:[
 ["Can we reschedule our team meeting?","我们能改一下团队会议的时间吗？"],
 ["Sure. Do you have a conflict on Tuesday?","可以。你周二有时间冲突吗？"],
 ["Yes, a client is visiting. How about Wednesday morning?","是的，有位客户来访。周三上午呢？"],
 ["I'm available after ten. Does ten thirty work for you?","我十点之后有空。十点半你方便吗？"],
 ["That works. I'll update the invite and the agenda.","可以。我来更新邀请和议程。"],
 ["Thanks. I'll share the notes with the team afterward.","谢谢。会后我会把记录分享给团队。"]
 ],
 question:'会议最后定在什么时候？',options:['周二上午十点','周三上午十点半','周三上午十点'],key:1,why:'after ten 是有空的范围，ten thirty 才是最终确认的具体时间。',
 task:'周一有冲突，提议把会议改到周二下午三点。',model:'I have a conflict on Monday. Could we reschedule the meeting for Tuesday at three?',focus:'reschedule … for 后面接新的时间。'
},
{
 id:'dinner', translation:'我们想分着吃一份沙拉，沙拉酱另放。可以分开付钱吗？',group:'旅行',title:'餐厅晚餐',en:'Dinner on the Terrace',level:'B1',aim:'询问特色菜、调整口味，并在饭后分别付款。',roles:['服务员','客人'],
 dialogue:[
 ["Are you ready to order?","准备好点菜了吗？"],
 ["Almost. What's the special tonight?","快好了。今晚的特色菜是什么？"],
 ["It's seafood pasta with a spicy tomato sauce.","是海鲜意面，配辣味番茄酱。"],
 ["Could we have the sauce on the side?","酱汁能另外放吗？"],
 ["Certainly. Would you like to share the pasta?","当然。两位是要一起分这份意面吗？"],
 ["Yes, please. And can we pay separately later?","是的，谢谢。另外，等会儿可以分开付钱吗？"]
 ],
 question:'客人对酱汁有什么要求？',options:['多放一些','完全不要','单独盛放'],key:2,why:'on the side 表示把酱汁单独放在旁边，仍然需要这份酱汁。',
 task:'你们想分一份沙拉，酱汁另放，最后分开付款。',model:'We’d like to share a salad with the dressing on the side. Can we pay separately?',focus:'share 表示分着吃，pay separately 表示分开付。'
},
{
 id:'exchange', translation:'我能试试小一码的吗？要是还不合脚，我想退款。',group:'日常',title:'商店退换货',en:'A Better Fit',level:'A2',aim:'说明鞋子不合脚，询问换码和退款。',roles:['顾客','店员'],
 dialogue:[
 ["I'd like to exchange these sneakers, please.","我想换一下这双运动鞋。"],
 ["Of course. Are they too small?","当然可以。是太小了吗？"],
 ["Yes, they're a bit tight. Do you have a larger size?","是的，有点紧。还有大一码的吗？"],
 ["We're out of blue, but we have a pair in green.","蓝色的没有了，绿色的还有一双。"],
 ["Could I try them on before I decide?","我可以先试穿一下再决定吗？"],
 ["Sure. If they don't fit, you can get a refund.","当然。如果不合脚，可以退款。"]
 ],
 question:'店里还有哪种大一码的鞋？',options:['只有蓝色的','只有白色的','绿色的'],key:2,why:'店员先说 out of blue，再说 a pair in green，说明大一码还有绿色的。',
 task:'你想试穿小一码的鞋，如果不合脚，要申请退款。',model:"Could I try on a smaller size? If they don’t fit, I’d like a refund.",focus:'try on 后面可接要试穿的衣物。用代词 them 时，放在 try 和 on 中间。'
},
{
 id:'parcel', translation:'这个包裹得在两天内送到。加急寄送要多少钱？',group:'日常',title:'邮局寄包裹',en:'In the Mail',level:'B1',aim:'比较寄送方式，确认预计到达日和查询方式。',roles:['寄件人','职员'],
 dialogue:[
 ["I'd like to mail this package to Seattle.","我想把这个包裹寄到西雅图。"],
 ["Could you put it on the scale, please?","请把它放在秤上，好吗？"],
 ["Sure. Can it get there by Friday?","好的。周五前能寄到吗？"],
 ["Standard delivery takes five days. Express takes two.","普通寄送需要五天。快递需要两天。"],
 ["I'll go with express. Can I track it online?","那就选快递。我可以在网上查物流吗？"],
 ["Yes. The tracking number is on your receipt.","可以。快递单号就在您的收据上。"]
 ],
 question:'寄件人可以在哪里找到快递单号？',options:['包裹里面','收据上','秤的屏幕上'],key:1,why:'职员最后一句中的 on your receipt 指收据上。',
 task:'一个包裹要在两天内送达，请问加急服务的价格。',model:'I need this package to arrive in two days. How much is express delivery?',focus:'用 need something to … 表达需要某物满足的条件。'
},
{
 id:'bike', translation:'我们想租两辆自行车，租一小时，可以吗？费用里包括头盔吗？',group:'旅行',title:'海边租单车',en:'Bikes by the Bay',level:'A2',aim:'询问租车时长、价格、头盔和还车时间。',roles:['游客','店员'],
 dialogue:[
 ["Can I rent a bike for half a day?","我能租半天自行车吗？"],
 ["Yes, it's fifteen dollars for four hours.","可以，四小时十五美元。"],
 ["Does that include a helmet and a lock?","这个价格包括头盔和车锁吗？"],
 ["The helmet is free. A lock costs two dollars.","头盔免费。租车锁要两美元。"],
 ["I'll take both. When should I return the bike?","两个都要。我应该什么时候还车？"],
 ["By three. The bike path starts just outside.","三点前。骑行道就在门外。"]
 ],
 question:'租四小时自行车，加头盔和车锁，一共多少钱？',options:['十七美元','十五美元','十九美元'],key:0,why:'车费十五美元，头盔免费，车锁另收两美元。',
 task:'你和朋友想租两辆车骑一小时，问是否含头盔。',model:'Could we rent two bikes for an hour? Does the price include helmets?',focus:'for 后面接租用时长。hour 开头的 h 不发音，前面用 an。'
},
{
 id:'street', translation:'直走一个街区，然后左转。车站就在书店对面。',group:'旅行',title:'在街头问路',en:'Which Way?',level:'A2',aim:'听懂转弯和地标，复述路线确认方向。',roles:['游客','路人'],
 dialogue:[
 ["Excuse me, is there a post office nearby?","打扰一下，附近有邮局吗？"],
 ["Yes. Go straight for two blocks.","有。一直往前走两个街区。"],
 ["Should I turn left at the corner?","到拐角我应该左转吗？"],
 ["Turn right at the light, then cross the street.","在红绿灯那里右转，然后过马路。"],
 ["Is it next to the bank?","邮局在银行旁边吗？"],
 ["It's across from the bank, next to a bakery.","在银行对面，紧挨着一家面包店。"]
 ],
 question:'邮局与面包店的位置关系是怎样的？',options:['隔着一条街','两家紧挨着','相距两个街区'],key:1,why:'最后一句中，across from 对应银行，next to 才对应面包店。',
 task:'告诉游客直走一个街区再左转，车站在书店对面。',model:'Go straight for one block and turn left. The station is across from the bookstore.',focus:'用 and 连接连续的动作。across from 后接用来定位的地标。'
},
{
 id:'interview', translation:'我有两年的客服经验。上一份工作中，我负责培训新员工。',group:'职场',title:'第一次面试',en:'The Interview',level:'B1',aim:'介绍相关经验，用一个具体成果说明自己的贡献。',roles:['面试官','应聘者'],
 dialogue:[
 ["What interests you about this position?","这个职位的什么地方吸引你？"],
 ["I enjoy working with people and solving problems.","我喜欢和人打交道、解决问题。"],
 ["Could you tell me about your experience in sales?","可以讲讲你的销售经验吗？"],
 ["In my last role, I was responsible for online orders.","上一份工作中，我负责线上订单。"],
 ["Can you give me an example of something you improved?","能举例说说你改进过什么吗？"],
 ["I helped our team cut delivery time by a day.","我帮助团队把配送时间缩短了一天。"]
 ],
 question:'应聘者举的例子有什么具体成果？',options:['每天多接一单','配送费用降低了','配送时间缩短了一天'],key:2,why:'cut delivery time by a day 中的 by 表示变化幅度，缩短了一天。',
 task:'你有两年客服经验，上一份工作负责培训新同事。',model:'I have two years of experience in customer service. In my last role, I was responsible for training new staff.',focus:'be responsible for 后面可以接名词，描述动作时用动词的 -ing 形式。'
},
{
 id:'project', translation:'我们进展顺利。我明天会找设计师跟进。',group:'职场',title:'汇报项目进度',en:'On Track',level:'B1',aim:'说明进展和阻碍，确认下一步由谁负责。',roles:['主管','组员'],
 dialogue:[
 ["Are we on track to launch next week?","我们有望按计划下周上线吗？"],
 ["The design is ready, but there's an issue with the app.","设计已经完成，但应用出了点问题。"],
 ["Will that affect the deadline?","这会影响截止日期吗？"],
 ["Only if we can't fix it by Thursday.","只有周四前解决不了才会。"],
 ["Let's make that our top priority. Who can help?","把这件事放在首位吧。谁能帮忙？"],
 ["I'll follow up with Sam and send an update tonight.","我会找萨姆跟进，今晚发进展说明。"]
 ],
 question:'什么情况下截止日期才会受到影响？',options:['周四前修不好应用','今晚发进展说明','下周产品上线'],key:0,why:'Only if 引出唯一提到的条件。周四前修好问题就可以保持原计划。',
 task:'告诉主管任务按计划进行，你明天会找设计师跟进。',model:"We're on track. I’ll follow up with the designer tomorrow.",focus:'on track 表示进度符合计划。follow up with 后面可以接负责的人。'
},
{
 id:'meetup', translation:'你好，我叫林。我刚搬到这一带，今天是第一次来。',group:'社交',title:'认识新朋友',en:'Nice to Meet You',level:'A2',aim:'在聚会上介绍自己，并找到一个共同话题。',roles:['米娅','里奥'],
 dialogue:[
 ["Hi, I'm Mia. Is this your first time here?","你好，我叫米娅。你第一次来这里吗？"],
 ["Yes, I'm Leo. I just moved to the neighborhood.","是的，我叫里奥。我刚搬到附近。"],
 ["Welcome! How do you know Nora?","欢迎！你是怎么认识诺拉的？"],
 ["We're neighbors. She invited me to the party.","我们是邻居。她邀请我来参加聚会。"],
 ["Oh, we went to college together. Do you like hiking, too?","哦，我们是大学同学。你也喜欢徒步吗？"],
 ["I love it! Let's keep in touch.","特别喜欢！咱们保持联系吧。"]
 ],
 question:'里奥和诺拉是什么关系？',options:['大学同学','邻居','同事'],key:1,why:'里奥说 We’re neighbors。和诺拉一起上大学的是米娅。',
 task:'你刚搬来，第一次参加聚会。向旁边的人做自我介绍。',model:"Hi, I’m Lin. I just moved to the neighborhood. It’s my first time here.",focus:'先介绍名字，再补充一个小细节，方便对方接着聊。'
},
{
 id:'hobby', translation:'我是去年开始喜欢上摄影的。周六我能和你们一起去吗？',group:'社交',title:'聊聊爱好',en:'Sketching by the Sea',level:'B1',aim:'问对方怎样开始一项爱好，并商量一起参加活动。',roles:['诺拉','周宁'],
 dialogue:[
 ["How did you get into painting?","你是怎么开始喜欢上画画的？"],
 ["I took a class last summer, just for fun.","去年夏天我报了个班，纯粹为了好玩。"],
 ["Do you usually paint outdoors?","你通常在户外画画吗？"],
 ["Yes. I try to sketch by the sea every weekend.","是的。我尽量每周末去海边写生。"],
 ["I'd love to join you. Do I need any supplies?","我很想和你一起去。需要带什么用品吗？"],
 ["Just bring a pencil. I have a spare sketchbook.","带一支铅笔就好。我有一本多余的速写本。"]
 ],
 question:'诺拉下次去写生需要自己带什么？',options:['一套水彩','速写本','铅笔'],key:2,why:'周宁说 Just bring a pencil，并主动提供多余的速写本。',
 task:'告诉朋友你去年开始喜欢上摄影，问周六能不能一起去。',model:'I got into photography last year. Could I join you on Saturday?',focus:'get into 的过去式是 got into，表示开始对某事产生兴趣。'
},
{
 id:'cinema', translation:'六点场的票卖完了。要不我们改看九点场？',group:'社交',title:'约看一场电影',en:'Movie Night',level:'A2',aim:'发出邀请，听懂场次变化，约定见面时间。',roles:['小林','艾拉'],
 dialogue:[
 ["Do you feel like seeing a movie tonight?","今晚想不想看场电影？"],
 ["Sure. How about that new comedy?","好啊。那部新喜剧怎么样？"],
 ["The early show is sold out. There's one at eight.","早场票卖完了。八点还有一场。"],
 ["Eight is fine. Can we get seats in the back row?","八点可以。咱们能坐最后一排吗？"],
 ["Yes, I'll book them now. Let's meet at the entrance at seven thirty.","可以，我现在订票。七点半在入口见吧。"],
 ["Great! I'll get the popcorn.","好！爆米花我来买。"]
 ],
 question:'两人约定什么时候在入口见？',options:['七点半','八点','八点半'],key:0,why:'八点是电影开场时间。meet at the entrance at seven thirty 才是见面安排。',
 task:'六点场卖完了，问朋友愿不愿意改看九点场。',model:"The six o’clock show is sold out. Do you feel like going to the nine o’clock show instead?",focus:'feel like 后面用名词或动词的 -ing 形式，例如 feel like going。'
},
{
 id:'tennis', translation:'我是初学者。比赛前我们能一起练练吗？',group:'社交',title:'周末打网球',en:'On the Court',level:'A2',aim:'约好运动时间，说明自己的水平和器材需求。',roles:['乔','安娜'],
 dialogue:[
 ["I've booked a tennis court for Sunday morning.","我订了周日上午的网球场。"],
 ["Can I come along? I'm still a beginner.","我能一起去吗？我还是初学者。"],
 ["Of course. We can practice together before the match.","当然。比赛前我们可以一起练习。"],
 ["Could I borrow a racket? Mine is broken.","我能借一把球拍吗？我的坏了。"],
 ["Sure. I'll bring an extra one. Let's warm up at nine.","行。我多带一把。我们九点热身吧。"],
 ["Sounds good. I'll bring the tennis balls.","好啊。我来带网球。"]
 ],
 question:'乔答应额外带什么？',options:['一双鞋','一把球拍','几颗网球'],key:1,why:'an extra one 中的 one 指前一句说的 racket。网球由安娜带。',
 task:'告诉球友你是初学者，想在比赛前一起练习。',model:"I'm a beginner. Could we practice together before the match?",focus:'practice 可以直接作动词。before the match 点明练习时间。'
},
{
 id:'visit', translation:'你周六愿意来我家吃午饭吗？能带一份自己做的甜点来吗？',group:'社交',title:'去朋友家做客',en:'Dinner at Home',level:'B1',aim:'回应晚餐邀请，商量带什么，提前说明饮食偏好。',roles:['主人','朋友'],
 dialogue:[
 ["Would you like to come over for dinner on Friday?","周五想来我家吃晚饭吗？"],
 ["I'd love to. What can I bring?","好啊。我可以带点什么？"],
 ["I’m making pasta. Could you bring a salad?","我会做意面。你能带一份沙拉吗？"],
 ["Of course. Is anyone vegetarian?","当然。有人吃素吗？"],
 ["Yes, two guests are. Could you leave out the bacon?","有，两位客人吃素。可以不加培根吗？"],
 ["Sure. I'll bring some homemade dressing, too.","没问题。我还会带些自制沙拉汁。"]
 ],
 question:'主人为什么请朋友不放培根？',options:['已经有肉酱了','没有时间准备','有两位客人吃素'],key:2,why:'two guests are 省略了前一句的 vegetarian，因此主人提出 leave out the bacon。',
 task:'邀请朋友周六来吃午饭，问对方能否带些自制甜点。',model:'Would you like to come over for lunch on Saturday? Could you bring a homemade dessert?',focus:'come over 常指到说话人家里来。用 Could you …? 礼貌提出请求。'
},
{
 id:'birthday', translation:'气球和蛋糕我来负责。你能早点来帮忙布置吗？',group:'社交',title:'筹备生日惊喜',en:'A Little Surprise',level:'B1',aim:'和朋友分配准备工作，说明要保密的安排。',roles:['阿雅','丹尼'],
 dialogue:[
 ["Let's throw a surprise party for Ben.","我们给本办个惊喜派对吧。"],
 ["Great idea! Should I send out the invitations?","好主意！我来发邀请吗？"],
 ["Yes, but keep it a secret. I'll take care of the cake.","好，但要保密。蛋糕我来负责。"],
 ["Do we have enough candles and balloons?","蜡烛和气球够吗？"],
 ["We've got balloons. Could you pick up some candles?","气球已经有了。你能顺路买几根蜡烛吗？"],
 ["Sure. I'll be there early to help decorate.","行。我会早点过去，帮忙布置。"]
 ],
 question:'丹尼还需要买什么？',options:['蜡烛','蛋糕','气球'],key:0,why:'阿雅负责蛋糕，气球已经有了。她请丹尼顺路买蜡烛。',
 task:'你负责气球和蛋糕，请朋友提前来帮忙布置。',model:"I'll take care of the balloons and the cake. Could you come early to help decorate?",focus:'take care of 在这里表示负责处理某件事。help 后可直接接动词原形。'
}
];
scenes.forEach((s,i)=>s.art=i);
root.WordbayScenes=scenes;
if(typeof module!=='undefined') module.exports=scenes;
})(globalThis);
