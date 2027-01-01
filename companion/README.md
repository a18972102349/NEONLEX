# 霓语 · 电脑配音室

在电脑上把英文配成逐句可听的读物。快速朗读采用 Kokoro 82M 和 Heart、Michael、Bella、Fenrir 四种声音。大模型配音使用 [Qwen3-TTS 0.6B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice) 的三个预设声音 Ryan、Aiden、Vivian。模型在本机推理。服务只监听 127.0.0.1，不用 API 密钥，不收集用户声音。

## 已安装的电脑

1. 双击交付文件里的「霓语-电脑大模型配音.cmd」。如果没有自动打开浏览器，请把启动窗口中的本地网址复制到浏览器。保留启动窗口。
2. 输入标题，粘贴英文，选声音。先用两三句试音。快速模式每次最多 9,000 个字符、120 个分段。大模型模式每次最多 3,000 个字符、60 个分段。长句会拆成较短的段落。推荐试读 *I read a little every morning. I read this story last night.* 听听两处 read。
3. 先回听再导出。重配不满意的句子，点「改读法」可以把 Dr. 展开为 Doctor，把人名写成发音相近的英文。导出读物时保留原文。保留最近一次单句重配的撤回机会。快速模式遇到无法识别的拼写时会标出该句，改完可继续配音。生成时可能漏字、重读或读错专名。装有本地转写器时会提示可疑片段，仍需自己听一遍。
4. 导出 **WBA**，把文件传到手机，进入「阅读 → 添加读物」，选这个文件。保留原件便于换机。WAV 和 MP3 适合在其他播放器听，不包含逐句定位数据。导出的文件包含私人文字或声音，请自行保管。
5. 结束前先保存作品，再退出服务。当前任务只在内存中，关闭进程会丢失未导出的内容。空闲约 3 分钟后释放模型，闲置 30 分钟后服务退出。电脑启动器依赖本机工作目录中的 work/v6、work/v7 以及 Node.js，单独复制启动器无法运行。

## 快速朗读的依赖

从交付的源码包解压完整目录。安装 64 位 Node.js 22 或更新版本，保留 voice/wordbay-hd.wbv、src/phonetics.js、src/hd-index.json、src/local-model.json、src/classics/speech.tsv 和 dist/voice 目录。可以用 WORDBAY_HD 指定本机 WBV 文件位置，用 WORDBAY_NODE 指定 Node.js 程序。快速路径通过本机进程的标准输入传递选中的语句。模型在 CPU 上执行。

## 在另一台电脑部署

Windows 参考环境为 64 位 Python 3.12、RTX 3060 Laptop 6 GB 和支持 CUDA 12.6 的驱动。CPU 也可运行，耗时明显更久。首次安装需联网。模型配置和权重约 2.50 GB，另需 Python 环境与计算库的空间。源码压缩包不含这些外部依赖。命令从源码根目录运行。

```powershell
py -3.12 -m venv companion/runtime
$python = (Resolve-Path companion/runtime/Scripts/python.exe).Path
& $python -m pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu126
& $python -m pip install -r companion/requirements.txt
& $python companion/fetch_model.py
& $python companion/fetch_model.py --check
& $python -B companion/studio.py
```

没有兼容 NVIDIA 显卡时，将上方 PyTorch 软件源的末尾 cu126 换成 cpu。首次下载只请求清单中的 JSON、文本和 safetensors 文件，按固定版本和摘要核对。模型与配置以[原始版本](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice/tree/85e237c12c027371202489a0ec509ded67b5e4b5)为准。下载完成后，配音引擎禁用模型库的在线请求。若需分离安装位置，在下载、校验和启动三条命令中均追加 `--library <目录>`。

可选的转写检查使用 faster-whisper，如需启用请将兼容的 [tiny.en](https://huggingface.co/Systran/faster-whisper-tiny.en) 版本预置在模型目录的 models/asr，并安装 faster-whisper。缺少转写环境时仍可配音和回听。软件不会自动联网补齐它。网页和安卓仅播放导出的读物，不访问电脑服务。
