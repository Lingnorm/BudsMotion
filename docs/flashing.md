# Galaxy Buds Pro 初代刷机图文教程

[English guide](flashing.en.md) · [项目首页](../README.md) · [下载文件](#下载文件) · [传输固件](#传输固件) · [检查双耳](#检查双耳) · [常见问题](#常见问题)

**安装 STEP7424 后，转头可切歌，点头可暂停或继续，仰头可请求喜欢。** 先在电脑上用原厂 AVF1 和离线生成器制作手势固件，再用 GalaxyBudsClient 将成品传给双耳。日常使用无需打开电脑。只想体验动作识别，可以先看[浏览器回放](../README.md#先试一分钟)，无需刷机。

> [!WARNING]
> **仅限初代 Galaxy Buds Pro（SM-R190）。** 原型只在一副硬件版本为 `rev0.2` 的耳机上实测过，最后一次是从 WALK7423 升级。公开生成器使用随机 LE 标识，成品只做过离线验证。下面按 GalaxyBudsClient 6.0.0 的实际界面和源码说明操作，尚未用这条公开流程在原厂耳机上完成首次刷写。
>
> 实验固件可能造成异常声音、误操作、耗电增加、永久断连或无法开机。失联后没有验证可用的救援方案。如果无法接受损失这副耳机的风险，请停在文件复验这一步。

## 下载文件

在电脑上新建一个文件夹，把下面三项存好。建议单独建一个「待刷写」子文件夹，最后只放**一个**复验通过的成品。

| 下载 | 用途 | 交给谁 |
| --- | --- | --- |
| [原厂 AVF1 直链](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [备用文件页](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) | `FOTA_R190XXU0AVF1.bin`，用于生成 | 离线生成器 |
| [BudsMotion-STEP7424.html](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) · [发布页](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1) | 已内置补丁，在本机生成和复验 | 桌面浏览器 |
| [GalaxyBudsClient 6.0.0](https://github.com/timschneeb/GalaxyBudsClient/releases/tag/6.0.0) | 第三方蓝牙管理及固件传输工具 | 在电脑上安装或运行 |

原厂文件由 [timschneeb 的第三方存档](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin)托管，下载地址已固定到该文件的存档版本。若直链没有下载，请打开备用页，点击 **Download raw file** 下载原始文件，别把网页另存为 `.bin`。[三星更新记录](https://doc.samsungmobile.com/SM-R190/016945210122/eng.html)可查版本号。三星没有在该记录中为这个镜像提供下载或验证。请仅使用自己有权使用的文件。

**选择电脑客户端**　展开 GalaxyBudsClient 发布页底部的 **Assets**。Windows x64 可选 `GalaxyBudsClient_Windows_64bit_Setup.exe`，Mac 可选 `GalaxyBudsClient_macOS_universal.pkg`，Linux 按架构选相应版本。Linux 的 `Portable.bin` 是电脑程序。请阅读上游关于签名与系统警告的说明，无法核实来源时停止安装。Buds Motion 仅用于回放、读数和调角度，刷写由 GalaxyBudsClient 完成。

## 核对下载

| 检查项 | 应当看到的内容 |
| --- | --- |
| 原厂完整版本 | `R190XXU0AVF1`，开头必须是 `R190`，同样以 AVF1 结尾的 `R177` 属于另一款耳机 |
| 原厂文件长度 | 2,339,478 字节 |
| 原厂文件 SHA-256 | `687011b78a2667d2e7d386c5968b09273a2876a91edf71893ce138f2137d8157` |
| 本版 HTML 的 SHA-256 | `9702dc588d6b603120f9c9223211373b507c5a1f636dbf0053709abdaa1a76a4` |

**不熟悉命令行可以直接进入[生成并复验](#生成并复验)。** 生成器会自动核对原厂文件内容。想在打开 HTML 前自行核对两个下载文件，可在它们所在的文件夹打开终端，执行对应命令。大小写不影响比较，64 个字符要全部一致。

**Windows PowerShell**

```powershell
Get-FileHash -Algorithm SHA256 -Path .\FOTA_R190XXU0AVF1.bin, .\BudsMotion-STEP7424.html | Format-List Path, Hash
```

**macOS 终端**

```sh
shasum -a 256 FOTA_R190XXU0AVF1.bin BudsMotion-STEP7424.html
```

**Linux 终端**

```sh
sha256sum FOTA_R190XXU0AVF1.bin BudsMotion-STEP7424.html
```

[发布校验清单](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/SHA256SUMS.txt)只列出 HTML 和独立补丁。原厂包按上表核对，生成的成品按你自己的记录核对。任何一项不符都应停止，检查是否下载了错误版本、网页或未完成的文件。

## 生成并复验

1. 先核对实物、包装或原配管理软件中的型号。确认是初代 **SM-R190** 才继续。蓝牙名称可以改，不能单凭名字判断。耳机暂时不必连接电脑。
2. 在电脑上用浏览器打开下载好的 `BudsMotion-STEP7424.html`，可以断网。点「选择 .bin 文件」，选原厂 `FOTA_R190XXU0AVF1.bin`。看到「已核对原厂文件」和「SM-R190 · AVF1 匹配」后，对照上方的原厂校验值。

![生成器已识别 SM-R190 的 AVF1 原厂输入，核对实物前保持复选框未勾选](step7424-stock-cn.png)

3. 读完风险并核对型号后勾选确认，再点「生成固件」。看到「生成完成」后，记下右侧 **LE 广播名** 和左侧 **生成文件 SHA-256**。点「保存 .bin 固件」，将下载的文件单独放入「待刷写」文件夹。

![生成完成界面，左侧可以复制成品校验值和保存固件，右侧显示本次分配的 LE 广播名](step7424-save-cn.png)

4. 点「选择已保存的文件复验」，重新打开「待刷写」里的实际文件。屏幕应显示 **复验完成** 和 **STEP7424 校验通过**。逐一比较文件名、LE 广播名和生成时记录的 SHA-256。关闭过网页也可以重新打开 HTML，直接选成品复验。

![重新读入刚保存的文件后，文件名、校验值和 LE 广播名与生成时一致](step7424-recheck-cn.png)

截图来自一次离线演示。每次生成都会分配新的低功耗蓝牙（LE）标识，广播名和成品校验值通常与图中不同。**每副耳机生成一份，左右耳共用这一份。** 请私下保留这份文件和记录。重新生成再刷入可能需要重新配对 LE。

> [!IMPORTANT]
> **安装手势时只选 `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`**，其中 `XXXX` 是本次分配的四位字符。原厂包和成品大小相同。请靠文件名和复验结果区分。无需先刷一遍 AVF1。HTML、JSON、校验清单、源码压缩包和 Linux 客户端都不能用来刷耳机。

## 连接和检查

1. 给充电盒和双耳充满电，电脑接电，安排一段不会休眠或被打断的时间。先暂停音乐和通话。断开手机及其他电脑的连接，退出 Buds Motion、三星耳机管理程序和其他占用耳机的程序。
2. 打开电脑的蓝牙设置（[Windows 11](https://support.microsoft.com/zh-cn/windows/hardware/bluetooth/pair-a-bluetooth-device-in-windows)「设置 → 蓝牙和设备」，[macOS](https://support.apple.com/zh-cn/guide/mac-help/blth1004/mac)「系统设置 → 蓝牙」），连接普通的 **Galaxy Buds Pro** 音频设备。已配对可直接连接。首次配对可把双耳放进盒内，合盖约 5 至 6 秒再打开。如果之前和别的设备配过对，仍搜不到，可在**尚未开始更新**时戴好双耳，同时按住两侧触控区几秒进入配对，再在电脑上连接。[三星配对说明](https://www.samsung.com/us/support/answer/ANS10001319/)
3. **取下双耳，分别放稳在充电盒里，保持开盖。** 放回时确认两边都有充电反应，盒子放在电脑附近。若放回后断开，在开盖状态下重新连接。不要选带 `LE` 的条目或 `BM74…` 广播。
4. 打开 GalaxyBudsClient，首次使用选「设置你的耳机」（Set-up your earbuds），选择已经配对的这副耳机。按系统提示允许蓝牙访问，确认可以稳定读到左右两边的状态和电量。仅在系统里看到「已连接」还不够。
5. 进入 **系统信息 → 查看系统信息**（System → View system information），记录左右耳硬件版本、软件版本及可见的设备识别号（SKU），另记下均衡器、触控、自定义环境音等原设置。避免公开包含序列号的截图。

**有下列任一情况请先停下**

- 型号不明、不是 SM-R190，或硬件版本与实测的 `rev0.2` 不同。Buds2 Pro、Buds3 Pro 和其他型号都不在范围内。
- 左右耳版本不一致、只有一耳在线、入盒不稳、低电量、连接反复中断或耳机异常发热。
- 设备当前版本较新、兼容性未知而你没有评估降级风险。AVF1 是制作文件的基底，生成器无法判断当前耳机能否安装。不要为通过检查而指定虚假的型号或反复降级。

## 传输固件

以下菜单以 [GalaxyBudsClient 6.0.0](https://github.com/timschneeb/GalaxyBudsClient/releases/tag/6.0.0) 为准。刷写期间保持双耳在盒内、盒盖打开、电脑唤醒、蓝牙连接稳定。全程不要佩戴。

| 顺序 | 中文界面 | English | 操作 |
| --- | --- | --- | --- |
| 1 | 系统信息 → 安装固件更新 | System → Install firmware updates | 从侧栏进入。首次会显示免责声明，读完并接受风险才点「继续」。 |
| 2 | 固件更新 → 打开 | Firmware updates → Open | 点击工具栏的文件夹按钮，从硬盘选文件。无需选在线列表中的「安装」，也无需勾选「允许固件降级」。 |
| 3 | 选择本地文件 | Select firmware from disk | 打开「待刷写」文件夹，只选已复验的 `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`。 |
| 4 | 确认窗口 → 继续 | Continue | 对照文件名中的 `STEP7424`、自己的 `BM74XXXX` 和目标 `Galaxy Buds Pro`。任一项不对就取消。点「继续」会开始实际传输。 |

> [!CAUTION]
> 6.0.0 的简体中文确认标题可能出现「你终止了…」的字样。此时仍在等待选择，**点「继续」就会开始写入流程**。如果提示型号不匹配或验证失败，请停止。可核对[界面文字](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/i18n/cn.axaml#L641-L666)和[本地文件处理流程](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/Interface/ViewModels/Pages/FirmwarePageViewModel.cs#L148-L233)。

传输开始后让程序自行完成。不要合盖、移动耳机、切换到手机、关闭程序、重启电脑或同时打开其他耳机工具。双耳由一次更新会话处理，**不要再给另一只单独刷一遍**。

进度到 **100%** 后继续等待 **上传结束**（Upload finished）。此时数据已送达，耳机还要自行安装和重启。客户端说明在这期间可能有约 30 秒无响应，时间可能更长。保持原状，等双耳重新出现并稳定连接。请勿按秒数强行重连或重刷。[客户端完成提示](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/i18n/en.axaml#L712-L713) · [传输状态处理](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/Message/FirmwareTransferManager.cs#L181-L231)

## 检查双耳

先在 GalaxyBudsClient 查看左右耳是否都恢复连接，电量、硬件和软件版本是否可读且一致。**仍显示 `R190XXU0AVF1` 不能证明刷写失败或成功。** 成品保留了原厂版本字符串。若只出现一耳或两耳版本不一致，停止测试和再次刷写。

**Mac 可直接确认 STEP7424。** 完全退出 GalaxyBudsClient，保持两耳连接 Mac。打开 [Buds Motion 1.8](../README.md#构建-mac-应用)，点「仰头记录」。当看到 **STEP7424 · 只读** 和当前角度时，程序已核对双耳的版本标识及互联状态。点「完成」即可，不需要写入设置。浏览器里的演示页面读取不了蓝牙。

Windows 和 Linux 可以核对双耳状态并继续下面的功能测试。仅凭通用版本号或提示音，无法确认两耳各自的 STEP7424 标识。

## 首次试用

1. 双耳重启且状态正常后，退出电脑上的耳机客户端，断开电脑。切回手机，先连接普通音频条目。先用低音量、在静止且安全的环境试用。如有异常声响，立即取下并停止测试。
2. 双耳戴好，播放歌单，正视前方约 2 秒。动作一次只做一个，做完自然回正，间隔约 2 秒。先测切歌与暂停，再测点赞。无需大幅甩头。

| 动作 | 预期结果 |
| --- | --- |
| 水平左转脸再回正，随后右转脸再回正 | 上一曲、下一曲。发出按键时各响一次短音。 |
| 向下点头回正，暂停两秒后再做一次 | 暂停、继续，各响一次。只有点头导致的暂停才保留点头恢复。 |
| 在 iPhone 上仰头再回正 | 向当前播放器请求「喜欢」。只有收到成功写入回执才尝试响一声，最终以播放器红心为准。 |

**在 iPhone 上测试喜欢**　此功能还需要已配对的 LE 连接及播放器支持 [Apple Media Service 的相应命令](https://developer.apple.com/library/archive/documentation/CoreBluetooth/Reference/AppleMediaService_Reference/Specification/Specification.html)。双耳戴好开始播放后，及时查看「设置 → 蓝牙」。普通音频以外，可能出现生成时记下的 `BM74XXXX` 或带 `LE` 的耳机名。只在能确认是自己设备时同意配对，短名称本身不保证唯一。首次连接能否自动完成尚未验证。

确认两路连接后，在网易云音乐或汽水音乐选一首愿意收藏、尚未点红心的歌。正常速度播放并锁屏约 10 秒，正视前方，仰头稍过当前阈值再回正一次，等两秒看红心。避免连续尝试。原型曾在两款播放器上成功，手机和播放器版本会影响结果。

**调整角度**　预览初始值为点头 10.5°、转头 23°、仰头 15°，设备实际值取决于已保存的设置。先读当前值。需要改时，在 Mac 版 Buds Motion 停止测量，点「写入耳机」，核对三项当前值、备份和准备写入的值，再点「确认写入」。以后改档无需重刷。点头和转头会借用关闭状态下的自定义环境音滑块，写入会替换原值。详见[设置与备份](../README.md#构建-mac-应用)。

## 常见问题

| 遇到的情况 | 怎么处理 |
| --- | --- |
| 下载得到网页、文件大小错误或哈希不符 | 从固定的[备用文件页](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin)下载原始文件。确认完整版本是 `R190XXU0AVF1`。不要改扩展名碰运气。 |
| 「生成固件」仍为灰色 | 在浏览器中打开 HTML，先选原厂文件。只有原厂核对通过并勾选风险确认后才能生成。若选了成品，页面只做复验。 |
| 客户端找不到耳机，或「安装固件更新」不可用 | 确认使用的是 GalaxyBudsClient 6.0.0。断开其他设备，退出其他管理程序，重新连接普通音频条目。等客户端自动识别型号和双耳。不要强选型号。 |
| 在线列表提示「未找到更新」 | 本地文件入口是「打开」。如没有该入口或客户端拒绝当前设备，请停止。 |
| 传输到约 2% 报 `255, 255`，或中途断连 | 早期测试遇到过，尚未确定该错误码的具体含义。先保持开盖和供电，等客户端明确报告失败并且耳机恢复稳定。记录进度、错误和双耳版本。只有确认双耳均正常、仍为旧版本且问题已排除后，才考虑使用同一份复验文件重试。再次失败就停止。 |
| 进度 100% 后断开，没有看清结果 | 先按安装中处理，等待耳机自行重启。检查双耳和版本，不能确认时不要重复刷写。 |
| 只剩一只在线、左右版本不同或一直无法启动 | 停止操作。不要单刷、反复重置、尝试其他型号的包或强行降级。联系维修服务。 |
| 切歌点头正常，点赞不响 | 先排查音频、LE 和播放器支持。配对广播窗口约 15 秒。错过后首次仰头可能仅重开窗口。若需排查，暂停后保持双耳开机，直接切到 Mac，点「仰头记录」。入盒关机或切换主耳可能丢失刚才的记录。 |
| 走路转弯没切歌，或点头不能恢复 | 持续转弯会取消切歌并重新确定正前方。等朝向稳定后再转脸并及时回正。手动暂停、摘耳或断开后，请先正常播放。 |

### 想恢复原厂怎么办

「恢复备份」只恢复角度设置，恢复出厂设置也不会重装原厂固件。原厂 AVF1 只是特定旧版本，不能恢复你原先任意版本或个人数据。

只有在**双耳能稳定连接、版本一致、已确认该型号和当前版本可安装目标原厂包**时，才考虑用同一客户端的本地「打开」流程选经过核验的原厂文件。此时的目标是移除手势功能。仍需等待双耳重启并复查。此操作同样有风险，未验证其能救回失联设备。兼容性不明时请先咨询维修服务。

### 反馈问题

在 [GitHub Issues](https://github.com/Lingnorm/BudsMotion/issues) 提供型号、硬件版本、更新前后的版本、操作系统、客户端版本、出错步骤、进度与报错文字即可。请隐藏序列号、蓝牙地址、LE 广播名和本机路径。勿上传原厂包、个人生成包、配对信息或未脱敏的日志。

[生成器与命令行](../patcher/README.md) · [测试范围](tests.md) · [手势实现](../firmware/README.md) · [三星常规更新说明](https://www.samsung.com/us/support/answer/ANS10001316/)
