# 构建与校验 · 8.0.0

只想在安卓手机上学习，可以从[发布页](https://github.com/a18972102349/NEONLEX/releases/tag/v8.0.0)获取已签名的 APK。下面的步骤面向自行构建或核对文件的读者。

## 运行网页版

使用 Node.js 20 以上版本，以下命令可在装有 Git 和 Python 3 的终端中运行。构建和单元测试仅使用 Node.js 标准库。

```sh
git clone https://github.com/a18972102349/NEONLEX.git
cd NEONLEX
node build.cjs
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

在这台电脑打开 [http://127.0.0.1:8080](http://127.0.0.1:8080)。使用 Ctrl+C 停止服务器。在手机上访问自建网页时请部署到 HTTPS 站点。部署目录只需构建输出。仓库的 `dist/voice` 目录有 699 个二进制资源分片，是构建输入，请保留。一般网页使用轻量本机朗读，可在「声音工作室」中导入[高清包](https://github.com/a18972102349/NEONLEX/releases/download/v8.0.0/NEONLEX-8.0.0-HD.wbv)。

## 执行测试

```sh
node --test --test-concurrency=1 tests/books.test.cjs tests/buffer.test.cjs tests/cyclone.test.cjs tests/edition.test.cjs tests/memory.test.cjs tests/pronunciation.test.cjs tests/reading.test.cjs tests/stories.test.cjs tests/studio.test.cjs
```

8.0.0 公开目录在 Node.js 24.20.0 完成构建，77 项测试通过。更多浏览器交互测试需要 Playwright 和相应的浏览器，详见[开发指南](GUIDE.md)。

## 生成独立网页和安卓包

先按需下载高清包，另存到 `voice/wordbay-hd.wbv`。若要把高清声音装进独立 HTML 或自己构建的安卓包，以下为 PowerShell 示例。也可以跳过环境变量这一步，使用轻量模型。

```powershell
$env:WORDBAY_HD = (Resolve-Path 'voice/wordbay-hd.wbv').Path
node build.cjs ../NEONLEX.html
```

如需构建 APK，按[安卓构建说明](GUIDE.md)配置 JDK、Android SDK、Build Tools 和 AAPT2，再运行以下命令。构建目录需在项目之外。

```sh
node android/build.cjs ../mobile-build
```

未配置签名时输出未签名包。自行签名要使用自己的密钥并在项目之外保管。发布版已检查 v2/v3 签名、对齐和打包资源，并在模拟的安卓消息通道中回测。尚未在实体安卓手机上验证安装、录音和厂商语音引擎。

## 核对下载

[SHA256SUMS.txt](https://github.com/a18972102349/NEONLEX/releases/download/v8.0.0/SHA256SUMS.txt) 列出 APK 与可选高清包的 SHA-256。可在下载目录执行相应命令，将输出逐字比对。

```powershell
Get-FileHash ./NEONLEX-8.0.0-android.apk -Algorithm SHA256
```

```sh
shasum -a 256 NEONLEX-8.0.0-android.apk
```

和发布版相同的安装包摘要应为 `b2ad6a9bf347801247e8294faba06a2fc87e6ec22c8db1e84281b479bd62e44f`。
