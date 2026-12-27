# 如何复现测试 / Reproducing the tests

[中文主页](../README.md) · [English](../README.en.md) · [C replay](../firmware/README.md#c-replay)

Run from the repository root. The default suite uses synthetic motion inputs. Optional positive firmware tests use your own AVF1 file. The tests do not pair with a device or send a media command. Only the optional dependency installation steps need a network connection.

## 基础测试

需要 Python 3.10 或更新版本、Node.js 18 或更新版本和 C 编译器。在 Mac 上还需要 Swift 和 macOS SDK。脚本使用系统临时目录，不依赖原始开发工程。

```sh
./scripts/test.sh
```

基础测试包含角度表一致性、C 回放示例、状态解析、阈值和时间边界、JS 与 C 逐帧对照、步态模拟以及界面逻辑。Mac 上还会验证 Swift 协议解析、两侧设置、设备选择和备份隔离。只想做快速检查时可单独运行以下两项。

```sh
python3 tests/thresholds.py
python3 tests/preview_parity.py
```

## 可选检查

### ARM / C parity

需要支持 Thumbv7-M 的 Clang。编译六个目标文件只需第一行。完整对照使用虚拟环境中的 Unicorn、pyelftools 和 Zig 提供的链接器。

```sh
./scripts/arm-objects.sh
python3 -m venv .venv
.venv/bin/python -m pip install -r tests/requirements-arm.txt
.venv/bin/python tests/arm_parity.py
```

[ARM 对照测试](../tests/arm_parity.py)在虚拟内存中链接并运行纯识别例程，检查寄存器、完整状态区和返回值。其余模块只编译，不在这里执行蓝牙或音频操作。

### Mac app and WebKit

```sh
./app/build.sh
python3 app/tests/check_bridge.py
```

需要登录 macOS 图形桌面。此测试用刚构建的界面和临时 Swift 程序，传感器、写入和备份都在隔离环境中模拟。覆盖调到 18°、遍历仰头全部 11 档和恢复备份，共 13 次模拟写入。它不会操作已安装的应用或真耳机。

### Chromium browser

需要 npm。以下命令将可选依赖装在忽略的 `build/` 目录内。如果已有 Chromium，可跳过第二行并将 `BROWSER_BIN` 设为本机可执行文件的路径。

```sh
npm install --prefix build/web-test --no-save --package-lock=false playwright@1.57.0
./build/web-test/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/build/web-test/node_modules" node tests/browser.cjs
```

浏览器从 `file://` 打开本地页面。测试切换片段、播放和暂停、修改阈值、恢复默认值，检查两个窗口尺寸下的布局，遇到脚本错误或 HTTP 请求会失败。可设置 `PREVIEW` 指定合成演示截图的输出路径。

## STEP7424 结果

以下是首次公开版本在 Apple Silicon Mac 上的本地结果。使用 Python 3.14.6、Node.js 22.22.0、Swift 6.4.2 和 [ARM 测试依赖](../tests/requirements-arm.txt)。所有计数仅适用于指定输入。

| 测试 | 样本 | 结果 |
| --- | ---: | --- |
| [三轴档位](../tests/thresholds.py) | 1,331 组，21,296 次 | 两个主耳、四个方向，在门槛上下 0.15° 的结果均符合预期 |
| [JS / C](../tests/preview_parity.py) | 16 段，12,736 帧 | 阶段、动作、参考姿态、滤波和峰值一致 |
| [ARM / C](../tests/arm_parity.py) | 29,472 次 | 返回值与 36 字节状态区一致，含异常帧和计时回绕 |
| [仅行走和转弯](../tests/gait.py) | 21,600 条路径 | 没有发出动作，转弯结束后均在两秒内恢复待命 |
| [行走中做手势](../tests/moving_gestures.py) | 25,600 次 | 正确 25,491 次，漏判 109 次，无错发或重复发出 |

**行走与转弯**　使用点头、转头、仰头分别为 7.5° / 12° / 15° 和 20° / 26° / 20° 的两组设置。方向变化范围是 15° 到 180°。测试包含五种转弯时长、五种步频、四个初始相位和两种主耳。两组最长恢复时间分别为 1.76 秒和 1.92 秒。

**行走中做手势**　使用 20° / 26° / 20°。转过弯两秒后继续叠加周期性起伏，每条轨迹只做一次手势。左右转脸的目标峰值为 32°，点头或仰头为 24°。水平摆动峰值 1.5° 到 5.5°，两组竖直起伏与侧倾分别为 1.8° / 2.5° 和 4° / 4.5°。

| 动作 | 次数 | 正确 | 漏判 |
| --- | ---: | ---: | ---: |
| 左转 | 6,400 | 6,367 | 33 |
| 右转 | 6,400 | 6,341 | 59 |
| 点头 | 6,400 | 6,397 | 3 |
| 仰头 | 6,400 | 6,386 | 14 |

这些是规则生成的轨迹。两类转脸的漏判都出现在水平摆动最大的一档。真实场景中的佩戴松动、跑步、通话、低功耗连接、播放器行为和意外身体动作没有被这组网格覆盖。应用设置的模拟写入结果也无法证明任一其他固件可以安全写入。

## 修改档位

编辑 [presets.json](../firmware/core/presets.json) 后执行以下命令，随修改一起提交三份生成文件。部分角度还用于参考方向跟踪和设备协议，生成脚本会检查这些固定约束。

```sh
python3 scripts/tables.py
python3 scripts/tables.py --check
./scripts/test.sh
```

## Patcher

[离线生成器使用说明](../patcher/README.md) · [ARM 补丁源码](../firmware/avf1/link) · [浏览器测试](../tests/patcher-browser.cjs)

使用 Node.js 18+。前两条命令不需要原厂输入。第三条使用自己有权使用的 AVF1 文件，验证生成、复验、独立 LE 标识、写入范围和损坏输入。相关文件只在临时目录内创建。浏览器测试需要上文所列的可选 Playwright 依赖及浏览器。

```sh
node scripts/bundle-patcher.cjs
node tests/patcher.cjs
node tests/patcher.cjs "/path/to/FOTA_R190XXU0AVF1.bin"
NODE_PATH="$PWD/build/web-test/node_modules" node tests/patcher-browser.cjs "/path/to/FOTA_R190XXU0AVF1.bin"
```

如需重编补丁，使用上文 ARM 测试虚拟环境运行以下命令。补丁重编不读取原厂包。发布构建使用 Apple Clang 21.0.0 (clang-2100.4.1.1) 和 Zig 0.14.1 提供的链接器。不同编译器可能更改指令或布局。检查失败时请保留原补丁并检查工具版本。

```sh
.venv/bin/python scripts/build-patch.py --check
```

本次发布使用两组不同的测试标识，生成结果和独立编译的完整参考包逐字节相同。两次参考构建均通过离线整包检查。另用 [GalaxyBudsFirmwareExtractor](https://github.com/timschneeb/GalaxyBudsFirmwareExtractor/tree/5903e766c509b3e04bb713caafbaf528516f4c25) 读取一个命令行成品，七个分段的拼接内容完全一致。上游解析器、原厂文件、内部整包测试环境和个人记录不在仓库中。

Chromium 和 WebKit 在断网的浏览器上下文中都完成了单文件打开、错误输入拦截、生成、下载和重新选择成品复验。浏览器测试还会修改一处字节，确认复验拒绝损坏文件。所有检查只针对文件和模拟行为，未向任何耳机写入新固件。
