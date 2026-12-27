# Buds Motion

**用头部动作控制音乐，也能看清一次手势为什么触发。** 为初代 Galaxy Buds Pro（SM-R190）开发的 macOS 姿态工具、STEP7424 手势识别代码和离线测试。

[English](README.en.md) · [下载源码 ZIP](https://github.com/Lingnorm/BudsMotion/archive/refs/heads/main.zip) · [识别原理](firmware/README.md) · [复现测试](docs/tests.md) · [GPL-3.0-only](LICENSE)

**[刷机图文教程](docs/flashing.md)** · [下载原厂 AVF1（第三方存档）](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [下载 STEP7424 离线生成器](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) · [补丁与校验值](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1)

**仅限初代 SM-R190。** 原厂 `FOTA_R190XXU0AVF1.bin` 用作生成器输入。安装手势请选复验通过的 `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`，每副耳机生成一份，左右耳共用。公开成品仅经离线验证，刷写可能导致永久失联。[备用下载与原厂校验值](docs/flashing.md#下载文件) · [生成器用法](patcher/README.md)

![Buds Motion 回放合成的左转动作，三维头像和曲线显示 35° 的峰值，右侧可调整手势角度](docs/preview.png)

## 先试一分钟

下载并解压源码，用浏览器打开 [app/ui/index.html](app/ui/index.html) 即可离线试用。无需耳机、账号、服务器或网络连接。用 Git 获取源码后也可以在 Mac 上直接打开。

```sh
git clone https://github.com/Lingnorm/BudsMotion.git
cd BudsMotion
open app/ui/index.html
```

1. 在「动作回放」里选择「踏步与转弯」，点播放，观察转弯时头像和基准方向的变化。
2. 将点头、转头、仰头分别调到 **20°、26°、20°**。这一段应识别出四次切歌、两次点头和一次仰头。持续转弯本身不计入切歌。
3. 切到「手势示范」，把转头阈值调到 38°，预计切歌次数会降到零。点「恢复默认」，再看左右各一次的结果。改变阈值后会从头重算正前方，所以后续动作的相对峰值也可能变化。

浏览器只回放合成数据。拖动滑块不会连接耳机、发送媒体命令或修改设备。

## 不同环境能做什么

| 环境 | 能做的事 |
| --- | --- |
| 浏览器 | 看三维姿态、角度和动作曲线，改变阈值并重算识别结果 |
| Buds Motion 1.8 · macOS | 增加蓝牙实时测量、回正校准、读数和兼容版本的角度设置 |
| 已有兼容实验固件的耳机 | 在耳机上独立识别手势。日常控制无需运行 Mac 程序或安装 iPhone 应用 |

> **使用边界**　Mac 应用不会给原厂耳机添加手势。离线生成器需要你自己的原厂 AVF1 文件。仓库和发布附件不含三星固件、个人设置、配对信息或刷机程序。生成器输出只经过离线验证，未做实机刷写。

## STEP7424 如何判断手势

| 动作 | 回正后的操作 | 提示音条件 |
| --- | --- | --- |
| 向左或向右水平转脸 | 左转上一曲，右转下一曲 | 发出按键时响一次 |
| 低头再抬回原位 | 暂停，再做一次继续 | 发出按键时响一次 |
| 仰头再回正 | 向当前播放器请求「喜欢」 | 仅收到 iPhone 成功写入回执后响一次 |

三个角度各有 11 档，共 1,331 组。预览初始值为点头 10.5°、转头 23°、仰头 15°。仰头可选 10° 至 20°，每档 1°。[完整档位表](firmware/core/presets.json)也用于生成 C、ARM 和界面的阈值表。

- 转头从首次越过阈值起计时。约 60° 到 80° 的大幅转脸需要在半秒内回正。持续转弯会取消候选动作，方向稳定后重新确定正前方。
- 点头、仰头需要回到约 5° 内。持续低头看手机通常不会触发。只有由点头暂停后才继续等待点头恢复，摘耳或断开会结束等待。
- 仰头需要音频和低功耗蓝牙（LE）连接，以及支持「喜欢」的 Apple Media Service。手机确认命令写入后，播放器仍可能没有改变收藏状态。

一副运行实验版的 SM-R190 在 iPhone 锁屏播放时验证过网易云音乐和汽水音乐的红心、切歌、暂停与恢复，也试过踏步和转弯。公开代码的回归测试使用合成轨迹和模拟耳机，不能代表所有机型、播放器版本或步态。[查看测试数字和局限](docs/tests.md)

## 构建 Mac 应用

需要 macOS 13 或更新版本、Xcode 命令行工具和可用的 macOS SDK。在仓库根目录执行以下命令。

```sh
./app/build.sh
open "app/build/Buds Motion.app"
```

构建只在本地生成临时签名的应用，不会自动安装。测量时先把双耳连接到 Mac，允许蓝牙访问，点「连接耳机」，正视前方后点「回正校准」。应用只匹配标准名称的 Galaxy Buds Pro，重命名或同时连接多副可能无法识别。

**调整前请注意**　预览可以细调，写入时只能选择耳机支持的档位。请先停止测量，再点「写入耳机」核对设备、当前值、备份和目标值，最后点「确认写入」。此功能只支持识别出的实验版本。点头和转头复用了关闭状态下的「自定义环境音」滑块，写入会替换这些值。打开自定义环境音后，识别器使用默认角度。仰头使用独立设置字节。

Mac 会按耳机和固件版本分别保存首次确认的有效设置。**「恢复备份」仅恢复这次快照**，不能恢复系统固件或找回之前已被覆盖的滑块。备份位于本机 `~/Library/Application Support/Buds Motion Community/Presets/`，包含设备标识的散列、版本和档位。请勿公开该目录。

## 开发与验证

```sh
./scripts/test.sh
```

基础测试需要 Python 3.10+、Node.js 18+ 和 C 编译器。Mac 还会运行 Swift 测试。可单独运行 [C 语言回放示例](firmware/README.md#c-replay)，或按[测试说明](docs/tests.md)验证 ARM 和界面。

| 目录 | 内容 |
| --- | --- |
| [patcher](patcher) | 单文件生成器源码、STEP7424 补丁和命令行工具 |
| [app](app) | Swift 蓝牙通信、设置备份和 WebKit 窗口 |
| [app/ui](app/ui) | 离线三维头像、回放、曲线和手势预览 |
| [firmware/core](firmware/core) | 可在电脑上运行的定点识别器 |
| [firmware/avf1](firmware/avf1) | 手势、播放状态、提示音、调档和 AMS 的自编模块 |
| [examples](examples) · [tests](tests) · [scripts](scripts) | 可重放的合成输入、回归测试和构建工具 |

## 许可与致谢

原创代码采用 [GNU GPL 第 3 版](LICENSE)（`GPL-3.0-only`）。第三方组件保留各自许可。感谢 [BudsPro-Headtracking](https://github.com/timschneeb/BudsPro-Headtracking)、[GalaxyBudsClient](https://github.com/timschneeb/GalaxyBudsClient) 和 [Three.js](https://github.com/mrdoob/three.js)。详见[来源与许可](NOTICE.md)及[贡献说明](CONTRIBUTING.md)。

本项目由社区独立开发，与三星、苹果及播放器厂商无隶属关系。
