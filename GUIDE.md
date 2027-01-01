# 霓语 NEONLEX 8.0.0 使用与开发指南

霓语面向用中文学英语的人。可以按八本分级词书背词，用「霓语双解」查释义、听例句，也可以从一段听不清的英语开始。核心练习无需申请模型密钥。场景英语包含 24 个场景、192 个义项、768 个双语语境、144 句对话和 216 种替换造句。A2、B1 为编辑估计的难度。

## 8.0 从词屿升级为霓语

首页点「换景」，可以预览雨夜海港、晨光列车、星环天台，或从「城市画廊」里挑选 24 张本地场景插画。场景页也能用「设为首页」直接预览。完成过理解题的场景有双勾标记，所有插画从第一次打开时便可选用。选择「应用外观」保存，关闭弹窗则恢复之前的样式。

首次启动使用深色与雨夜海港。旧记录保留明暗偏好与学习进度。选择「随明暗切换」会自动在日景和夜景间切换，也可以只用固定插画。极简模式隐藏首页大图和装饰动画。减少动效支持系统设置和手动开关，保留语音播放和学习提示。词卡可按 0.8 倍慢听。

图片索引和图像提示词见 [ART.md](ART.md)。场景映射和换景逻辑见 `src/neon.js`，共用颜色和组件样式见 `src/neon.css`、`src/station.css` 与 `src/prism.css`。安卓用自适应图标，启动时使用上次应用的明暗模式。为保留升级兼容性，原始包名、备份格式、离线文件名、浏览器存储键和语音工具内部接口继续沿用 Wordbay 的标识。

## 在《绿野仙踪》里听清轻读的 a

在「今日」找到「每日听读」，点右侧的「全部 9」，再点「有声原著」就能进入《绿野仙踪》第一章 *The Cyclone*，也能从书架上的书籍详情进入。第一章按原著保留 20 个自然段。AI 旁白由 Qwen3-TTS 的 Aiden 合成，原速约 6 分 34 秒。连听会自动翻页，在章末停止。

1. 打开「短语精听与听写」。在第 02 节「多萝西的笑声」点 *a little black dog*，选择循环听。展开听音提示，比较 *A little more time would help.* 和 *Let’s go with plan A.*。第一句开头的 a 是轻读的冠词，第二句末尾的 A 是字母名。第三句 *Plan A should give us a little more time.* 包含两种读法。
2. 点「只听写短语」或列表右侧的「听写」。可以先听整段，再只听空缺处。核对时会指出第一个需要重听的词。直接揭晓会留待重练，自己拼对才点亮进度。答错的原句和目标短语会进入复听本。
3. 在正文点 *dog* 可以看本词、搭配和英文解释。点「听原声」只听短语，点引文旁的喇叭听完整句，包括后面描述小狗眼睛的部分。收藏到阅读摘词后也能听完整原句。原文的一句话可能跨多段音频，完整回放会按顺序接播。跟读和循环仍以当前一段为单位。
4. 六个场景各有一幅插画和三个重点短语。全章有 77 段配音、77 条中文释义、414 个不同词形的中英文解释、93 处按上下文选定的词义和搭配，以及 6 道理解题。英英模式隐藏中文。章节得分、错题和续听位置跟《傲慢与偏见》分别保存。7.0 的备份可直接恢复。
5. 自行托管网页后，可进入「学习设置 → 离线学习」检查更新。安卓版自带本章。

## 先听一个故事

1. 点「今日 → 每日听读」。在第一篇 *Two Cups of Tea* 先看问题，切到盲听。第一遍只猜今天是谁泡的茶。下一遍回到原文，点 *a little note* 里的 *a*，听录音中的短语。
2. 点「精听这句」可以循环重点短语，也能拖动进度并依次标出 A 和 B。点「清除」解除循环。在「听音提示」里，部分句子能对照听相关用法。试试 *The Library Garden* 第一、三句里的 *read*。麦克风只在主动录音时使用，跟读和原声可以交替回放，本次录音不随备份导出。
3. 每篇有两道理解题和一道原句填空。答完保留首轮得分，重做时分别显示本轮情况。答错的句子会进入「复听本」，支持手动收藏原著和导入读物的句子。点来源可定位原文。新句安排在次日，独立复习通过后间隔依次为 1、3、7、14、30、60 天。提前练习不会延后到期时间。错答或依赖提示后，次日重新练习。复听排期与词书排期分开。
4. 从短篇目录底部或书籍详情进入《傲慢与偏见》第一章。三种 AI 声音分别扮演旁白和班纳特夫妇，按原文顺序连听 73 段，原速约 5 分 35 秒。支持从 8 个片段选择起点、跨页换句、续听和章末停止。读后六问可播放对话证据，答题进度和首轮得分随学习记录保存。这是完整第一章，其余章节仍可由本机朗读。
5. 在阅读详情或正文上方打开「读前预习」。根据本节实际出现的单词、复习日期、当前词书和语境选择候选词，可仅看当前词书内的词。点一下揭晓释义，点「摘录原句」进入阅读摘词，点「定位原文」回到准确位置。预习不会更改词书成绩。

使用「设置 → 全英模式」可以隐藏释义和练习中的汉语。七篇短文包括六篇霓语原创和一篇英文寓言。A1 到 B2+ 标签用于选材，不代表经过标准化分级测评。

### 本地声音如何分配

- 固定内容优先使用预录音频。7 篇短文和两部原著的第一章共增加 185 段 Qwen3-TTS 录音。逐词对齐使用本机 [wav2vec2-base-960h](https://huggingface.co/facebook/wav2vec2-base-960h) 辅助定位，短篇 35 处和《绿野仙踪》18 处重点片段单独听校。不同音素连在一起，切片边缘和界面高亮仍可能存在细小偏差。
- 新文章直接用手机本机的语音模型或选用设备语音。电脑配音室可选 Kokoro 快速模式与 Qwen3-TTS 大模型模式。大模型需要额外的电脑运行环境。新文章不会被自动上传到合成服务器。
- *Pride and Prejudice* 的正文来自项目中的英文版，原文来源见 [内置读物记录](src/classics/SOURCES.md)，另参考 [Virginia 大学原著页面](https://anthology.lib.virginia.edu/work/Austen/austen-pride) 与 [Michaelmas 的发音](https://dictionary.cambridge.org/us/pronunciation/english/michaelmas)。角色声音是合成音。电子书正文和逐段音频以分段号对应，重配不会改写书中拼写。

## 试音和自己的文章

1. 在「今日 → 声音工作室」选 *a little*、*Plan A* 或两种 *read*，用「AI 配音」和「原版对比」听同一句话。可关闭「优先播放 AI 配音」。这项偏好只影响有对应录音的内容。
2. 在「阅读」打开第一章，点「朗读本节」。用底栏切换上、下一句，暂停，再从断点继续。点「单句」循环，点「跟读」选择每句留白 2 秒或留出和示范音等长的时间。需要连续听完一章时，点「Aa → 连听本章」。部分已配音的录音会随播放标出大致读到的单词，其他材料使用句段提示。
3. 已发布的安卓包内置高清朗读包，独立 HTML 可在构建时选配。网页版在「声音工作室 → 导入高清朗读包」选择发布页提供的 .wbv 文件，约 65 MB。启用「高清声音」后，点 Heart、Michael、Bella、Fenrir 切换并试听自选文章的朗读音色。音色选择不会改写已经录好的课程或配音书。
4. 使用[电脑配音室](companion/README.md)把英文变成带逐句录音的 .wba 文件。手机上从「阅读 → 添加读物」选文件，可边听边点词。学习备份只保存书的文字和进度，逐句音频另存在这台设备的 IndexedDB。请保留原始 .wba，换机恢复 JSON 后重新导入同一文件。移除读物会清除对应音频。高清朗读包、声音偏好和麦克风录音也不在 JSON 里。

## 先读一段英文

底栏进入「阅读」，选《爱丽丝梦游仙境》，打开第一章。点第一段的 *bank*，可以看见河岸这一义项。点喇叭能听单词或引文，选「从这句接着听」会回到正文，从当前句继续播放。点 *once* 或 *twice* 还能在单词与短语 *once or twice* 之间切换。已移除第三方在线查词入口。点词和查词都在本机完成。

- **找书与查用法**　按标题、作者或难度查找。书架的搜索框也支持输入英文单词或短语。点「在正文中查找」可以跨当前分类搜索。例如查 *a little*，点结果即定位到那本书的那一行。霓语双解中也能从词条进入原著用法。跨书检索按完整拼写匹配，每本展示前 3 个相关段落。查一本书的其他段落可用「目录 → 搜索」。
- **收藏与复习**　点「收藏词和原句」保留它在这里的意思和拼写，长句会按目标词位置摘录。阅读摘词独立于词书排期。每组最多 10 项，先回忆原文中的词形，再看反馈。首次独立拼对后，按 1、3、7、14、30、60 天递进。拼错或揭示答案，次日再练。同一天每项只计一次。这套间隔是可测试的设计选择。
- **设置与进度**　点正文右上角 Aa 调整字形、字号、间距、背景和语速。可切换本机合成或系统语音。语音会标示正在读的句子或长句片段。位置包含当前小节和节内的相对滚动位置。离开时保存。点下一节或完成时才计入今日阅读，重复读同一节不重复累计。键盘用户可用 Tab 进入正文、方向键选词、回车查词。
- **英英模式**　「学习设置 → 英英模式 · English only」切换界面、释义、例句辅助信息和练习提示。关掉 Settings 里的 English only 即可回到双语。切换沿用原来的词书、场景、进度和收藏。用户输入的原文、书名和自建内容不翻译或删除。
- **自带文章**　「阅读 → 添加读物」可直接粘贴，或选择 TXT、Markdown、未加密的 EPUB 或霓语配音书 WBA。纯文本可用 Chapter 1 或 # 小标题分章。EPUB 按书脊顺序抽取正文，不执行脚本或载入图片和外链。推荐 UTF-8，另支持带字节序标记的 UTF-16 纯文本。遇到本地词库未收录的词，可以补写释义并和原句一起保存。查词和本机合成不上传读物。系统语音可能由设备厂商联网处理。
- **文件边界**　每个 EPUB 最大 24 MiB，纯文本最大 4,000,000 字节，单本最多 150 万字符、900 章。个人书架最多 40 本、600 枚书签、1,300 条阅读摘词。所有导入书的存储字符串合计最多 170 万字符，展开正文合计最多 800 万字符。浏览器剩余空间也会限制可导入的数量。移除自导入的书会移除书签和位置，保留摘词和摘录。

### 九本内置读物

| 读物 | 作者 | 难度估计 | 篇或章 | 正文词次 |
| --- | --- | --- | ---: | ---: |
| [伊索寓言](https://github.com/standardebooks/aesop_fables_v-s-vernon-jones/tree/49abec07cd551bd012cc1a5653898e29ff35f66c) | Aesop | B1 | 284 | 36,687 |
| [爱丽丝梦游仙境](https://github.com/standardebooks/lewis-carroll_alices-adventures-in-wonderland_john-tenniel/tree/22e95777836f210049106f953983af7fc13cf40a) | Lewis Carroll | B1+ | 12 | 26,570 |
| [绿野仙踪](https://github.com/standardebooks/l-frank-baum_the-wonderful-wizard-of-oz/tree/d302aeba0373fcef5224c12e36728c477f22fbb8) | L. Frank Baum | B1 | 24 | 39,185 |
| [王尔德童话](https://github.com/standardebooks/oscar-wilde_childrens-stories/tree/d211c56e1f751d0423b2464f4b86b13880bb9429) | Oscar Wilde | B2 | 9 | 49,549 |
| [秘密花园](https://github.com/standardebooks/frances-hodgson-burnett_the-secret-garden/tree/092c49544e2120ebbd6f5f3a270bacb919285015) | Frances Hodgson Burnett | B2 | 27 | 81,048 |
| [金银岛](https://github.com/standardebooks/robert-louis-stevenson_treasure-island/tree/5fcd77dc7a3814c11d258ad2364b9303c387b687) | Robert Louis Stevenson | B2+ | 34 | 68,292 |
| [野性的呼唤](https://github.com/standardebooks/jack-london_the-call-of-the-wild/tree/72ac0731dd311963f207a576fa28580e8f26640d) | Jack London | B2+ | 7 | 31,962 |
| [福尔摩斯历险记](https://github.com/standardebooks/arthur-conan-doyle_the-adventures-of-sherlock-holmes/tree/c01033faf1a518ce2d24cc1bfa0f7b96c6a370a4) | Arthur Conan Doyle | B2+ | 12 | 104,929 |
| [傲慢与偏见](https://github.com/standardebooks/jane-austen_pride-and-prejudice/tree/91ffbebc833e7e4d06730afbb81a6024dc92e7cc) | Jane Austen | C1 | 61 | 122,103 |

取自 Standard Ebooks 的英文故事正文和章节，共 470 章或篇，按手机阅读节奏分为 3,710 小节。文前说明、插图和注释未收录。正文包括 560,325 个英文词次，统一大小写和撇号后有 18,240 种拼写。自动检查每一次点击均可取得中英文信息，具体义项仍需结合语境核对。本地词典同时使用独立编写的双解、ECDICT 和 Princeton WordNet 3.0 数据，另补充旧拼写、人物与地名。详见[版本和来源](src/classics/SOURCES.md)与[WordNet 许可](src/classics/WORDNET-LICENSE.txt)。

**阅读朗读的验收**　合成前对缩写、重音、货币、分数、古典拼写和专名作处理，保留原文用于显示。九本书共 33,185 个可朗读片段，分成 37,827 段待合成输入，通过音素、词表和推理长度检查。实际播放另在浏览器抽样验证。并非逐句人工审听，罕见人名、方言和同形词可能与读者习惯不同。

## 先听一次 a little

1. 在「今日 → 长句精听」选第 01 句。先听整句，再点「a little more time」听短语。a 通常弱读为 /ə/，little 的重音在第一音节。换成第 32 句，比较 Plan A 里的字母名 /eɪ/ 和后面轻读的 a。可用 0.75 倍慢听、逐段播放、循环、录音回听和整句听写。
2. 在「长句精听 → 粘贴朗读」放入自己的英文，最多 2,400 个字符。点「进入精听」，再点「本机合成」。试试 *Plan A should give us a little more time.* 完整收录的内容会优先用合成好的示范音，点句旁的喇叭能重听某一句。可展开「选择读音」，给同一句里不同位置的 read 指定不同发音。超长单句会按标点和意群再拆分。连续听时会在本机提前准备下一句。网页版只保存了本机合成包时，粘贴朗读可用它补读缺失的示范音。
   - 点「逐句练习」，从刚才听到的句子开始。可在「跟读」里自愿录音、回听，再点「连听示范和我的录音」。在「听写」中先遮住原文，核对后用标记看多写和漏听的词。点「看全文」回到这句话。换句清除录音，退出逐句练习清除听写草稿。自选材料不计入课程成绩。
   - 在「跟读 → 分段跟读」里，点一段重听，或按「逐段跟读」在相邻段落之间留出停顿。点「0.75× 慢听」单独调节分段速度。32 组精听课使用编好的段落。支持本机合成时，自选的较长句子可按标点和短语自动分段，依据整句判断读音。少于 8 词、符号复杂或没有合适断点时，保留整句。自动断句可能与个人习惯不同。
3. 词典和单词本的搜索框也支持短句。把超过 380 个字符的英文直接粘贴到搜索框会打开长文编辑器。点句中单词即可查义。试试拼错的 a litte，搜索结果会提示 a little。未收录的自由文本没有自动中文翻译。
4. 在「今日 → 一词两音」做语境辨音。128 个词各有两组示例，包含重音、词性、词义和轻重读差异。可对比连听、只练错音。随身听支持按词书、计划、错词、收藏等建立听单。每组最多 20 词，整本词书可以跳组和续听。离开页面、锁屏或切换应用可能中止播放。听过一个词不会自动改变它的复习日期。

### 录音与本机朗读

- **预制的 AI 配音**　共 390 段，音频约 28 分钟。Qwen3-TTS 负责 24 个场景的 144 句对话、7 篇短文的 35 句、《傲慢与偏见》第一章的 73 段和《绿野仙踪》第一章的 77 段。Sound 用于 32 句完整精听、6 条专项示范和 9 本书的 23 条开篇片段。未预配的正文由本机合成，福尔摩斯只预配首句。分段读音与整句可能来自不同音色。预配录音可直接播放，不需要电脑或联网生成。
- **原版教学音频**　保留 39,542 个按文本或读音键去重的合成示范，包括词头、不同读音、短语、整句、意群与对话。Kokoro-82M 配合音素修订规则生成美式英语。
- **本机合成**　高清声音使用 Kokoro-82M 的量化模型和四组音色，轻量声音使用 KittenTTS Nano 0.8 INT8。发音索引覆盖 126,840 种拼写。需要支持 Worker 和 WebAssembly SIMD 的较新浏览器。首次加载模型和合成速度取决于设备。英文输入在本地处理。人名、方言、罕见词、缩写、同形异音词仍会有误。内存不足时可关掉高清声音。设备无法完成本机合成时可选设备语音。
- 在兼容性或发音有问题时可以试「设备语音」。系统语音服务可能联网，声音也会随厂商、语言包和系统设置变化。带 |alt 标记的变读示范只使用课程音频。少数设备只有基础的解码回退，慢放时可能保持原速。

## 在手机上开始

- **已使用旧版**　先在旧设备的「学习设置 → 备份与恢复」保存 JSON。安卓 8.0.0 的应用标识和签名证书与 3.0.0、4.0.0、5.0.0、6.0.0、7.0.0、7.1.0 相同，优先直接更新。网页版请沿用原浏览器、同一账号与站点。不同设备和入口的进度分别保存。
- **安卓版**　使用[发布页](https://github.com/a18972102349/NEONLEX/releases)提供的签名 APK。需要 Android 8.0 或更高版本及较新的系统 WebView。只安装能确认来源的文件。安卓包内置本地双解、课程、发音包和本机合成模型，设备无法安装时可用网页版。
- **手机网页版**　用浏览器打开你部署的 HTTPS 地址。支持时，在「学习设置 → 离线学习」点「保存课程和词典」，再点「保存全部」或展开「按需保存」分别选择精听与辨音、词书单词、本机合成。要离线听全部搭配、例句和场景对话，请补齐全部发音。建议使用 Wi-Fi 并保持页面打开。支持暂停、续传与已保存分片校验。新版本上线后可在相同位置更新。浏览器可能限制离线启动或清理副本。移除副本保留进度，清除整个站点数据会同时移除进度。
- **独立 HTML**　按构建选项生成的单文件可内置语音、课程和图像，体积较大，适合电脑或内存充足的手机。请保存到本地，等待下载完成后用支持 JavaScript 的浏览器打开。手机文件预览器可能只显示静态内容。在 file 协议下，浏览器对持久化、语音和麦克风权限的处理存在差异。

### 在词书中背单词

1. 初次打开「今日」点「选书背单词」，也可点底栏「词书」。点封面后可预览词表，再选择每日新词数（5、10、15、20、30、50 或 100）、推荐顺序、A–Z 或打乱，以及记忆方式。点「选用这本书」后开始。
2. 建议先试每天 5 到 10 个新词。「先认后拼」在新学时看词选义，到期后看义拼写。另外可选「看词选义」「看义拼写」「听音拼写」。听音拼写先听完单词再作答，能慢听和听搭配。系统没有声音时可手动切换到看义拼写。先复习到期词，每组最多 10 词。复习另计，调整计划会保留本组，从下一组生效。新词与复习同时存在时可点「只复习到期词」。
3. 看到单词先想一想。「认识」后要从四项中选义，「模糊」可排除两项，「不认识」先看答案。遇到有共同中文义的另一种写法，部分拼写题会先提示再试一次。用提示、揭晓或答错的词会在本组重练，次日继续复习。重练与加练不抬高独立首答成绩。
4. 同一主拼写在八本词书间共用排期和收藏。手动标为「熟词」会在所有词书暂停复习，从「熟词」移出后恢复记录。换书保留各册计划与当天未完的一组。跨日保留已经作答的成绩，未答词重新排队。「场景英语」按具体义项另计。
5. 用「全书词表」可跳到分组，遮住释义，或按未学、待复习、错词等条件筛选。每页 20 词，「练这组」提供每轮最多 10 词的选义、拼写、听写或例句填空。例句填空遮住目标词的完整匹配，用译文和句意还原原句，接受已列出的替代拼写。提示后可听原句，错词会在本组再练。每组小结或单词详情页也能进入。进度页按模式区分近 7 天练习、近 30 天首答与未来 7 天到期量。

### 词书与查词

| 词书 | 收词 | 词书 | 收词 |
| --- | ---: | --- | ---: |
| 小学英语 | 720 | 大学英语六级 | 5,500 |
| 初中英语 | 1,600 | 英语专业八级 | 8,500 |
| 高中英语 | 3,500 | 雅思 | 4,800 |
| 大学英语四级 | 4,500 | 托福 | 6,500 |

以上为分级学习选编，收词量按单册统计，与考试机构大纲可能有差异。专八含 3,500 个进阶词和 5,000 个大学阶段巩固词。合计 35,620 个收录位置，按主拼写去重后为 **12,585 词**。所有词书词头提供中文解释、简明英文释义、词性、美式音标、常用搭配和至少一句可听的完整双语例句。1,922 个词附有第二义项。完整句子索引共 12,483 条，词条之间会共享句子。另有 80 组易混搭配、200 组辨析和 128 个双读音词。加上 971 个补充词和 132 个表达，霓语双解共 **13,688 个词与表达**。词条按常用义编写，不能覆盖所有地区、专业领域或语境的用法。

点顶部放大镜、词书搜索框或「单词本 → 词书词典」均可查询。试试输入大学、wrote、children、colour 或 record。拼写有误且无匹配时，部分英文输入会出现本地建议。建议只作候选，不替换查询或自动联网。

**一词多义**　进入「词书 → 霓语双解 → 一词多义」，或在 get、little、by 等词条里展开同名区域。73 个常用词共有 256 组用法、简明英文解释和有声例句，覆盖单词义项和常见短语。选义后可对照本句和译文、查看全部用法或只重练错句。选项顺序与句子顺序分别打乱。词典内点词再返回会保留当前进度，离开词条后清除本轮答案。练习不计入排期或背词成绩。

查词、点词释义、词形检索、阅读生词本均在本机完成。词表来源、改编说明和许可详见 [NOTICE](src/shelf/NOTICE.txt)，应用内进入「词书 → 词表来源」也能查看。

### 从场景练听说

1. 在设置选择 5、10 或 15 分钟。初次可用 5 分钟学 4 个词。系统给的是计划容量，实际用时因人而异。
2. 初学者可直接点「开始学习」。有基础时，可在「场景 → 6 题选课」选方向。每个方向包含 3 道句意题和 3 道提示拼写。点「采用建议」才调整优先场景和新词策略，当前练习保留。小测只帮助选课，答案不写入进度。
3. 默认按每小组最多 4 个新词依次看词卡、选义、换句填空。用户也能选择「直接填空」。点击首字母、拼字提示或揭晓后，本次保留为需要提示。点错题可在本轮重试，首答不会被覆盖。
4. 在「角色对练」选择对话一方。看中文先自己回应，再对照英文。三轮后可只重练卡住的句子，或者交换角色。「换条件造句」改变两个条件，参考句可以收藏到单词本。
5. 隔天回到同一入口。到期词先排，有余量再学新词。完成今日容量后，可以另外练一组。

### 个人词库与备份

「单词本 → 批量添加」可从表格粘贴四列。每行一个词，前两列必填，后两列选填。支持竖线或制表符分列，简单词义对也能用中英文逗号分隔。英文例句中的目标词须完整出现一次。每批至多 200 行，自建词上限 1000 个。先预览，再选择是否保存有效行。

```text
take a break | 休息一下
cozy | 舒适的 | This room feels cozy. | 这个房间很舒适。
```

学习记录在当前应用或浏览器的 localStorage 中，使用 `wordbay.zh.study.v1` 键，主体版本为 2，books 字段使用独立版本 1，lab 字段记录听课进度、听写通过、收藏、听单位置、辨音表现和播放设置。阅读模块单独使用 reading v1，语言选择为 prefs.englishOnly。旧档缺少相应字段时将创建空白记录，默认双语。程序可读取 v1 与 v2 的本机进度和 JSON，导入没有词书字段的旧档会使词书进度为空。浏览器、站点地址、独立文件和安卓应用各自保存。换机、清理缓存、卸载或升级前，请在「学习设置 → 备份与恢复」把 JSON 导出到可信位置。新端选文件后先核对词条数，确认替换才会生效。当前版本没有自动跨设备同步。备份包含导入的书、摘词、书签和阅读进度，未加密，请妥善保存。导入旧版备份会用旧版数据替换当前记录。未完成的词书练习可能包含本组作答和拼写草稿。结束本组后只保留排期、学习标记和统计。

麦克风只用于自愿录音回听，单次最多 30 秒，换题、离开或切到后台时释放。可以不开麦练习。口语采用自评。应用没有音频上传接口，不保存录音或推荐小测的原始答案。原始听写内容和粘贴朗读文字不会写入备份。系统英语声音不可用时，可在手机安装相应的语音包或使用自带发音。

## 场景课的记忆规则与测量

- 5、10、15 分钟的今日计划分别安排最多 4、8、12 个义项。按本地日历日排队，先处理逾期最久的词。手动选课或加练可以超过今日容量。
- 同一义项同一天最多排期一次。独立填对后的下次间隔依次为 1、3、7、14、30、60 天，最后一级维持 60 天。答错或借助提示会重置为次日再见，并尽量隔开两题纠错。
- 词形识别、独立写出、跨日复习和满一周新句分别统计。首次学习满 7 天后的第一次到期复习才会使用预留的新句。若从首次作答日开始都按期独立答对，依次在第 1、4、11 天后复习，第四个语境会在第 11 天后出现。手动提前练习不会提前触发。自建词没有该统计。
- 只采纳已收录的拼写变体。例如英式 practise 可以替代美式动词 practice。在语境填空遇到已知的其他说法，如用 check 表示餐厅的 bill，先肯定表达，给一次回忆目标词的机会。听写要求所读词。可接受表达的集合有限。
- 五类错题按题型与义项分别记录，下次同类独立完成可以移出对应清单。同轮纠错不清除错题，专项练习不改变到期日。自评与客观填空成绩分开。
- 设计参考[主动提取研究](https://pubmed.ncbi.nlm.nih.gov/18276894/)和[二语间隔练习元分析](https://doi.org/10.1111/lang.12479)。具体间隔是初始产品参数，真实学习效果有待受控试用。

## 源码结构

| 文件 | 职责 |
| --- | --- |
| src/shelf/、book-data.cjs | 八册索引、释义、词形、例句、易混词、许可与构建校验 |
| src/book-core.js | 本地搜索与纠错、跨书排期、去重、作答和存档恢复 |
| src/books.js、book-learn.js、book-actions.js、books.css | 书架、词典、选书、专注学习和进度 |
| src/offline.js、wordbay-worker.js | 仅托管版启用的可选离线副本与断网启动 |
| src/words.txt、transfer.txt | 每个义项的音标、用法、例句、填空、跨日语境和预留新句 |
| src/scenes.js、patterns.txt | 24 段双语对话、理解题、两方角色和造句选项 |
| src/memory.js | 词形校验、排期、计划、首答、错题、批量导入和存档校验 |
| src/placement.js、sampler.js | 独立小测题、推荐与界面 |
| src/classics/、reading-data.cjs | 版本信息、故事正文、词形、词义、专名、补充读音、压缩和校验 |
| src/reading-core.js、reading-files.js | 文本解析、EPUB 书脊、压缩备份、读物分节、原句定位、摘词复习 |
| src/reading.js、reading-room.js、reading-lex.js、reading-notes.js、reading.css | 书架、正文、点词、搜索、摘词和回到原文 |
| src/language.js、language-data.cjs、en/ | 双语与全英视图、词义和练习题的对应关系 |
| src/app.js、pages.js、actions.js | 导航、进度恢复、页面与交互事件 |
| src/learn.js、role.js、phrases.js、extras.js | 专注练习、角色对话、收藏句、目标和个性化 |
| src/lexicon.js、reader.js、context-index.js | 双解、词形与例句索引、长文分段和读音选择 |
| src/ear-data.js、ear.js、pairs.js、radio.js、listen-core.js | 32 组精听课、辨音、随身听和听写反馈 |
| src/voice-lab.js、voice.css、speech-quality.js | 录音对比、声音偏好、高清包导入与本地校验 |
| src/story-core.js、stories.js、stories.json、sentence-lab.js | 每日听读、逐词高亮、听力小测、原声片段、跟读和复听间隔 |
| src/chapter-core.js、chapter.js、chapter.json | 按原段落索引角色配音、关键词和章节理解题，支持原句跨录音连听 |
| src/cyclone.js、cyclone.json、assets/cyclone.webp | 《绿野仙踪》场景、双语释义、时间点和短语听写 |
| src/preview-words.js、reading-core.js | 按词书、复习记录和本节原句生成读前建议 |
| src/narrator.js、audio-book.js | 正文朗读控制、跟读节奏、配音书验证和单独保存 |
| src/studio-index.json、studio-cues.json、hd-index.json、hd-data.cjs | 新录音清单、词级时间、高清包索引和构建校验 |
| companion/ | 离线电脑配音室、安装说明、可重复核对的模型清单 |
| src/media.js、buffer-audio.js、voice-store.js | 独占播放器、载入与缓存、录音、回听与清理 |
| src/phonetics.js、local-speech.js、voice-worker.js | 文本分析、逐词语音选择、单线程推理与波形处理 |
| src/voice-list.cjs、voice-index.json、local-model.json、dist/voice/ | 教学录音清单、分片与校验值、模型和发音数据 |
| src/web-transport.js、src/assets/pako-inflate.txt | 网页无损解压，保留原始资源的校验值与离线缓存格式 |
| src/assets、illustrations.js、style.css、polish.css、night.css | 八张词书封面、海边与场景插画、矢量图标、响应式布局与主题 |
| build.cjs | 静态站点、清单与独立 HTML |
| android/ | 原生 Activity、WebView 消息通道、权限、资源和构建 |
| tests/ | 逻辑、内容、跨引擎界面、可访问性、迁移、包校验与设备接口模拟 |

**离线副本**　站点只在用户操作后注册同源 Service Worker，缓存由静态模板、样式和程序组成的课程页，不复制用户界面、登录信息、网络响应或进度。仅在网络请求失败时回退到无查询参数的根目录或 index.html。网络返回的拒绝或登录响应优先。应用的访问权限由托管平台管理，已存到设备的副本需在设备上移除。

**语音资产**　网页只读取同源、按内容命名的分片。每次下载对照索引检查长度，在提供 Web Crypto 的环境中核对 SHA-256。离线版本仅缓存通过核对的内容。独立 HTML 按条读取内置数据，Android 消息通道每次最多返回 128 KiB，限定本地页面和允许的资源标识。设备合成音频与用户录音不会进入课程缓存。

**保持标识稳定**　词书以小写主拼写为键。义项的 ID 由场景和主拼写共同生成。例如 change 的「找零」与「换乘」分别排期。更改已有 ID 前需提供迁移映射。transfer.txt 与 words.txt 顺序一致，patterns.txt 中选项顺序关联已收藏句子。更新词库后请运行全部测试。

## 构建网页版

在源码根目录使用 Node.js 20 或更高版本。运行构建、内容和逻辑测试时仅需标准库。保留 dist/voice/，其中的音频和模型二进制文件是构建输入。源码包提供每一条已生成的教学音频，可直接从这些资产重建应用。录音生产环境、模型训练和上游数据整理工具不属于应用构建。可选的 Python 本地服务器只绑定回环地址。

要在安卓、独立 HTML 和打包网页测试中内置高清声音，请先设置环境变量 `WORDBAY_HD` 为高清包的绝对路径，保持此变量直到相关测试结束。PowerShell 命令为 `$env:WORDBAY_HD = (Resolve-Path 'voice/wordbay-hd.wbv').Path`。请从[版本发布页](https://github.com/a18972102349/NEONLEX/releases/tag/v8.0.0)下载高清包并另存到该路径。未指定时仍能构建轻量版。运行 `node build.cjs` 更新 dist，托管版始终不内置高清包。

```sh
node tests/memory.test.cjs
node tests/edition.test.cjs
node --test --test-concurrency=1 tests/books.test.cjs tests/studio.test.cjs tests/pronunciation.test.cjs tests/reading.test.cjs tests/stories.test.cjs tests/buffer.test.cjs tests/cyclone.test.cjs
node build.cjs ../NEONLEX.html
node build.cjs ../shell.html android
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

### 构建体积较小的托管版

原始资源保存在 dist/voice/。托管版在 build/ 下另行生成，源码压缩包只保留一份原始资源。为适配站点 256 MiB 上限，托管版使用 gzip 无损压缩 全部 699 个资源分片，未重新编码音频。浏览器优先使用 DecompressionStream，缺少支持时使用随附的 [pako 1.0.11](https://github.com/nodeca/pako) 解压模块，许可与原始声明在 src/assets/pako-inflate.txt 中。恢复原始字节之后仍会核对长度与校验值。离线保存使用还原后的内容，所以手机占用空间会大于网络传输量。

```sh
node build.cjs --site
node tests/site-pack.cjs
python -m http.server 8080 --bind 127.0.0.1 --directory build
```

发布时只提供 build/ 下的文件。服务器按普通二进制文件提供 .bin。不要额外添加指示其内部格式的 Content-Encoding 头。网页版测试默认使用 dist/，设置环境变量 WB_SITE=1 后，offline.test-ui.cjs 和 local-voice.cjs --web 会测试 build/。同时设置 WB_NO_STREAM=1 可以覆盖浏览器不支持流式解压的情况。

## 浏览器验收

Playwright 和 axe-core 仅用于开发验证。使用隔离浏览器，不读取个人浏览器资料，不连接真实麦克风。有本机 Chromium 时可通过 BROWSER_PATH 指定可执行文件，AXE_PATH 可给出 axe.min.js 的路径。

```sh
npm install --no-save playwright axe-core@4.10.3
npx playwright install chromium webkit
node tests/browser.cjs
node tests/reading-ui.cjs ../shell.html
node tests/language-ui.cjs ../shell.html
node tests/language-ui.cjs ../shell.html --bilingual
node tests/local-voice.cjs --web --reading
node tests/voices-ui.cjs --web
node tests/stories-ui.cjs --web --audio --all --book voice/A-Little-Time.wba
node tests/cast-ui.cjs --web --study
node tests/cast-ui.cjs --web --complete --realtime
node tests/cast-ui.cjs --web --oz --all
node tests/cast-ui.cjs --web --oz --complete --realtime
node tests/preview-ui.cjs --web
node tests/decoder-ui.cjs --web
node tests/preview-ui.cjs --web --english --dark --width 320
node tests/voices-ui.cjs --web --hd voice/wordbay-hd.wbv
node tests/voices-ui.cjs --file ../NEONLEX.html
node tests/polish.cjs
node tests/neon-ui.cjs
node tests/a11y.cjs ../shell.html
node tests/shelf-ui.cjs ../shell.html
node tests/shelf-layout.cjs ../shell.html
node tests/offline.test-ui.cjs
node tests/cloze.cjs
node tests/senses.cjs
node tests/paragraph.cjs
node tests/reader-lab.cjs
node tests/reader-parts.cjs
node tests/studio-ui.cjs ../NEONLEX.html
node tests/audio.cjs ../NEONLEX.html
node tests/local-voice.cjs --web --choices
node tests/local-voice.cjs --file ../NEONLEX.html
```

用 WebKit 复跑交互检查时，预先设置环境变量 `ENGINE=webkit`。PowerShell 示例为 `$env:ENGINE='webkit'`。若有旧版独立页面，可运行 `node tests/upgrade.cjs ../v1.html ../shell.html` 、`node tests/shelf-ui.cjs ../shell.html ../v2.html` 或 `node tests/upgrade-books.cjs ../v3.html ../shell.html` 比较真实存档迁移。旧版本需另备。离线启动测试自行建立并关闭回环服务。

测试范围含 365 天模拟、216 种造句组合、256 种小测对错组合、35,620 个词书位置的四选一与二选一。自动化测试覆盖双解、句中选义、原句遮词还原、对比辨音与长句、分段跟读和停止、修改读音后重算、缓存校验、离线启动和旧版升级。在缺少输出设备的 Windows WebKit 环境中，测试将合成 WAV 数据与真实播放分开记录。无障碍扫描使用 axe-core 在浅色与深色模式下运行。自动化检查不能替代真机、读屏和长期学习试验。

使用 Python 3、NumPy、soundfile 以及支持 MP3 的 libsndfile，可运行 `python tests/speech-check.py` 依次解码全部示范音，检查时长、响度、静音和波形异常。它不评估口音或教学准确率。

## 构建安卓体验包

以相同网页逻辑生成离线应用。包标识 `app.wordbay.study`，版本 8.0.0，versionCode 80000，minSdk 26，targetSdk 35。原生壳使用本地 HTML、限定来源的消息通道、系统语音、文件选择器与可选的 RECORD_AUDIO。没有声明网络和全盘存储权限。仅在用户操作后交由系统浏览器打开允许的研究文章。

构建机使用 JDK 8、Android SDK Platform 29 和 Build Tools 29.0.3，另指定支持 queries 元素的 Google AAPT2 8.7.3-12006047。请设置 JAVA_HOME、ANDROID_HOME 和指向 AAPT2 可执行文件的 WB_AAPT2。可用 WB_API 和 WB_TOOLS 指定 SDK 目录版本。所有 APK 中间产物都输出到源码目录之外。无需 Gradle 或网络构建服务。

```sh
node android/build.cjs ../mobile-build
```

未配置签名时会生成仅供核对的 NEONLEX-unsigned.apk。若要独立签名，请在本机安全配置 WB_KEYSTORE、WB_ALIAS 和 WB_STORE_PASS。构建脚本使用相同的密钥库和私钥口令，并执行 apksigner verify 与 zipalign 检查。签名成功的文件名为 NEONLEX.apk。已发布的 APK 使用本地专用签名，签名资料不在源码中。不同签名无法直接覆盖更新，换签名前请先备份进度。

已签名 APK 可按下列方式比对。第一步需要 Python 3 标准库。第二步使用 Playwright，在隔离环境模拟安卓消息通道、系统返回键、文件保存与读取、语音回调。

```sh
python tests/package.py ../mobile-build/NEONLEX.apk ../NEONLEX.html ../packaged.html
node tests/device.cjs ../packaged.html
node tests/voices-ui.cjs --apk ../packaged.html
node tests/reading-ui.cjs ../packaged.html --android
node tests/local-voice.cjs --apk ../packaged.html --reading
node tests/local-voice.cjs --apk ../packaged.html
```

本次验证包括签名 v2 与 v3、资源对齐、页面和内容安全策略一致性，8 组打包页面模拟测试，含选书后关闭、再启动并继续上次作答。尚未实测实体安卓手机的安装、不同厂商的语音引擎、实际录音与系统软键盘。iPhone 采用网页版。

实现参考 Android 官方的[应用内网页](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)、[本机语音](https://developer.android.com/reference/android/speech/tts/TextToSpeech)、[系统文件选择器](https://developer.android.com/training/data-storage/shared/documents-files)与[APK 验签](https://developer.android.com/tools/apksigner)文档。

## 参考产品与素材

本轮参考 [LingQ 阅读器](https://forum.lingq.com/t/using-the-reader/2622089/1) 的逐句听读方式，按词书选择预习内容，保留原文定位和自己的复听间隔。

声音工作室的试听和阅读控制参考了 [Speechify 的听读功能](https://speechify.com/blog/listening-features/)和 [LingQ 的阅读器](https://forum.lingq.com/t/using-the-reader/2622089/1)。霓语把选音、练停顿和原文查词放在同一个学习流程中。电脑配音室可在安装模型后用 `node tests/desktop.cjs --runtime companion/runtime/Scripts/python.exe --library companion --render` 验证实际配音与导出。

阅读部分对照 [Readlang](https://readlang.com/about) 的阅读查词和语境复习、[LingQ](https://www.lingq.com/blog/lingq-review/) 的材料导入与听读、[欧路词典](https://apps.apple.com/cn/app/id367278030) 的本地词典与阅读功能。霓语把这几步放在同一段正文里，还能从词条查找不同书中的用法。

对照四款产品的公开说明，本版把[扇贝单词](https://apps.apple.com/cn/app/id698013609)的语境训练思路用于组后例句填空，参考[不背单词](https://apps.apple.com/cn/app/id698570469)的例句与搭配学习、[墨墨背单词](https://apps.apple.com/cn/app/id888483369)的复习负荷展示和[百词斩](https://apps.apple.com/cn/app/id557545298)的生活情境学习。没有使用这些产品的课程、音频、标识或专有复习算法。

读音核对可查阅剑桥词典的 [a](https://dictionary.cambridge.org/pronunciation/english/a) 与 [little](https://dictionary.cambridge.org/pronunciation/english/little)。模型、音素数据与运行库的来源和再分发声明见 [NOTICE](src/shelf/NOTICE.txt) 及 src/assets/ 中的 Apache、ORT 和第三方许可文件。


海边与场景插画由内置图像生成工具创作，详见 ART.md。矢量练习插图随应用本地分发。线性图标来自 Lucide，许可声明在 src/assets/LUCIDE-LICENSE.txt，并随构建写入页面。
