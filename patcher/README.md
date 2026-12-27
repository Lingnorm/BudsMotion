# STEP7424 离线固件生成器

[English](#english) · **[刷机图文教程](../docs/flashing.md)** · [原厂 AVF1 直链（第三方存档）](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [下载单文件 HTML](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) · [发布页](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1) · [项目首页](../README.md)

**仅适用于初代 Galaxy Buds Pro（SM-R190）。** 原型在一副硬件版本为 rev0.2 的耳机上验证过。公开版使用新的随机 LE 标识和广播名称，只做过离线验证。刷写实验固件可能误触、增加耗电、发出异常声音、永久失联或无法开机。没有验证失联后的恢复方法。切勿将本项目用于 Buds2 Pro 或其他型号。

![STEP7424 单文件离线生成器的选择文件界面](../docs/patcher.png)

## 生成并核对

1. 从[发布页](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1)下载 **BudsMotion-STEP7424.html**。已内置补丁，不用另下 JSON。可以按下文核对下载文件的 SHA-256。
2. 在电脑上用近期版本的浏览器打开下载的 HTML。可以先断网。选择自己有权使用的原厂 [`FOTA_R190XXU0AVF1.bin`](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin)（[备用下载页](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin)）。原厂包用于生成，安装手势请使用第 5 步复验通过的成品。
3. 点「选择 .bin 文件」或拖入原厂包。生成器按文件内容核对型号和版本，无法检测你手中的耳机。核对实际型号之后再勾选确认，点「生成固件」。
4. 记录页面显示的 LE 广播名和 SHA-256，点「保存 .bin 固件」。输出为 `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`，其中 `XXXX` 由本次生成的标识决定。
5. 点「选择已保存的文件复验」，或重新打开 HTML 选择成品文件。确认校验通过，且哈希与刚才记录的值相同。文件本身只是实验更新包，生成器不会连接或刷写设备。

**每副耳机生成一份，左右耳使用同一份。** 每次生成都会分配新的静态随机 LE 标识。请保留自己的成品，避免不同耳机共用同一标识。重新生成并换用新文件后，可能需要重新配对 LE。广播名称用于识别，不保证唯一。请勿上传成品、原厂包、个人地址或配对记录。

## 原厂输入要求

| 项目 | 必须匹配 |
| --- | --- |
| 设备 | Galaxy Buds Pro · SM-R190 |
| 版本 | R190XXU0AVF1 |
| 大小 | 2,339,478 字节 |
| SHA-256 | `687011b78a2667d2e7d386c5968b09273a2876a91edf71893ce138f2137d8157` |

**无法通过检查时请停止使用该文件。** 改名不会改变内容。旧版 AVD1、压缩包、单独分段以及已经打过补丁的文件都不能作为生成输入。只支持复验本版生成器的成品。复验通过说明内容符合本版模板与文件校验规则，不代表设备兼容性或官方签名认证。

[发布附件](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1)中的 `SHA256SUMS.txt` 用于核对生成器和补丁自身。把三个附件存到同一目录，在该目录运行下列命令。每个人生成的成品有自己的哈希，和发布附件的哈希不同。

```sh
shasum -a 256 -c SHA256SUMS.txt
```

## 源码与命令行

下载[本次发布的源码](https://github.com/Lingnorm/BudsMotion/archive/refs/tags/step7424-r1.zip)并解压。在根目录运行以下命令，需要 Node.js 18+，无需安装 npm 依赖。把示例输入路径替换为自己的原厂文件路径。命令行拒绝覆盖已有文件。

```sh
node scripts/bundle-patcher.cjs
node patcher/cli.cjs "/path/to/FOTA_R190XXU0AVF1.bin" --out my-STEP7424.bin
node patcher/cli.cjs --verify my-STEP7424.bin
```

第一行会在 `build/patcher/` 生成可独立打开的 HTML、补丁及校验清单。命令行也可以直接用源码附带的 [STEP7424.bm.json](STEP7424.bm.json)，或用 `--patch 文件路径` 指定同版附件。工具只接受经过校验的配套补丁。请勿把 HTML 或 JSON 交给固件更新程序。

- [scripts/build-patch.py](../scripts/build-patch.py) 只编译项目自编代码和固定布局。23 个补丁段共 5,844 字节，补丁中不含原厂配置行或完整镜像。
- [rows.js](rows.js) 从输入提取 45 张表的 823 行，重排为 2,348 字节，最终逐行回读。
- [engine.js](engine.js) 核对原厂哈希和输入布局，对更新结果检查七个分段、两处加载区、元数据和整体校验值。复验还会临时将两处可变字段还原为占位符，检查整包是否匹配固定参考哈希。所有操作都在内存中完成。
- [测试说明](../docs/tests.md#patcher)列出复现命令。网页不会读取耳机、查询本机蓝牙地址、连接服务器或保存输入到本地数据库。

## English

**[Illustrated flashing guide](../docs/flashing.en.md)** · [Stock AVF1 direct download (third-party archive)](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [Backup file page](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin)

Use **only the original Galaxy Buds Pro SM-R190**. The prototype was tested on one rev0.2 pair. The public generator's fresh LE identity and name have only been tested offline. Experimental firmware can cause unintended gestures, additional battery use, unexpected sounds, a permanent loss of connectivity or failure to boot. Recovery after loss of Bluetooth remains unverified.

1. Download the [standalone HTML](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) and open it locally in a modern desktop browser. Select **English**. The patch is built in. No browser extension, internet connection or device access is required.
2. Choose an authorized stock `FOTA_R190XXU0AVF1.bin` matching the size and SHA-256 in the table above. The stock image is hosted externally. Use it as builder input and select only the verified output when installing gestures. A different model or revision, a single segment or an already modified file cannot be used as the base.
3. Verify the model of your physical earbuds separately. Confirm the risk, select **Build firmware**, record the LE name and resulting hash, then **Save .bin file**.
4. Select **Check a saved file** and open the downloaded image. Compare the displayed hash to your record. This does not check hardware compatibility, flash your earbuds or certify the file as an official update.
5. Keep one private output per pair and use that same file for both sides. Every build creates a fresh random LE identity. Changing images can require a new LE pairing. The short name is a visual hint only.

To use the CLI, run the Node.js commands above from the source tree. The standalone JSON patch is intended for this version of the builder. It cannot be flashed directly. To verify the release files, download the HTML, JSON and checksum list from [the release page](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1) and run `shasum -a 256 -c SHA256SUMS.txt`.
