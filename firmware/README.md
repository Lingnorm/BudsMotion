# STEP7424

[项目首页](../README.md) · [刷机图文教程](../docs/flashing.md) · [English flashing guide](../docs/flashing.en.md) · [English overview](../README.en.md) · [离线测试](../docs/tests.md)

识别器逐帧读取四元数，返回一个动作编号。播放状态、佩戴检测、蓝牙命令和提示音由另外的模块处理。因此可以在电脑上单独回放一串动作，观察越过阈值、回正和取消的结果。

## C replay

A C11 compiler is sufficient. Run from the repository root. The sample data is synthetic. This example prints events and performs no device I/O.

```sh
mkdir -p build
cc -std=c11 -O2 -Ifirmware/core examples/replay.c firmware/core/reference.c -o build/replay
./build/replay < examples/motions.txt
```

```text
1040 previous
2120 next
3160 nod
4240 like-intent
```

Each input row contains `timestamp_ms side w x y z`. Use 0 for right and 1 for left. Each quaternion component is a signed integer scaled by 10,000. The sample represents a sensor mounted at the ear. A generic phone quaternion uses a different reference frame. The output time is the return to center, in milliseconds. A like intent describes the gesture only.

## 输入与返回值

[接口声明](core/motion.h)中的 `Motion` 是 36 字节的单路状态。初始化为零，每帧设置 `left` 后调用 `motion_step(&state, now_ms, frame, 9)`。每条独立输入流各用一份状态。时间使用递增的 32 位毫秒计数，允许自然回绕。

| 字段 | 长度 | 含义 |
| --- | --- | --- |
| 帧头 | 1 字节 | `0x33` |
| 姿态 | 8 字节 | 小端有符号 16 位 W、X、Y、Z，单位四元数放大 10,000 倍 |

模平方须严格介于 80,000,000 和 120,000,000 之间。坏帧令当前参考失效。重复时刻会被忽略。相邻有效帧间隔超过 180 毫秒，或主耳切换时，从当前帧重新校准。

| C / Thumb 返回值 | 意义 | 界面事件编号 |
| --- | --- | --- |
| 0 | 无动作 | 0 |
| 1 | 左转回正 | 1 |
| 2 | 右转回正 | 2 |
| 4 | 点头回正 | 4 |
| 6 | 仰头回正，等待播放条件检查 | 5 |

## 怎样区分转弯和切歌

1. 正常启动时，参考朝向稳定约 240 毫秒后进入待命。接近正前方时，分两步平滑更新参考姿态。更新前先对齐四元数符号，避免相同朝向的 `q` 和 `−q` 抵消。
2. 相对姿态用四元数乘法计算。水平方向取世界竖轴分量，点头方向取耳机本地轴分量，再按主耳修正符号。定点运算通过比较半角正切判断幅度。
3. 水平转脸越过阈值后记录峰值和开始时刻。必须有明确的反向回程，回到约 7° 内才可能切歌。普通转脸的有效时长为 80 毫秒到不足 800 毫秒。峰值超过约 60° 后，最晚在 500 毫秒回正。超过约 80° 或超时即取消。
4. 持续转弯时重建参考方向。在最近的参考方向附近稳定 500 毫秒后重新待命。取消的动作不会在校准结束后补发。
5. 点头和仰头另有竖直方向判断。越线后 80 至 750 毫秒内回到约 5°，同时水平偏差在约 7° 内，才可能产生事件。持续低头或明显偏斜的仰头会被过滤。

**为什么改阈值后峰值也会变**　同一段回放中，较高的门槛会让一段动作留在待命状态，参考方向仍可能缓慢更新。在「手势示范」里，门槛从 23° 调到 36° 后，第一下不切歌，第二下相对新基准约为 36.2°，仍可能触发。调到 38° 则两次均不触发。[浏览器测试](../tests/browser.cjs)覆盖了这一例子。

## 设置与控制

[角度表](core/presets.json)为三个轴分别提供 11 个值。点头和转头共用 121 组编码，跳过保留值。仰头为 10° 至 20°，15° 对应默认字节。预览支持更细的滑块刻度。设备写入使用离散档位和双耳核对，见 [Preset.swift](../app/Preset.swift) 与 [BudsSensor.swift](../app/BudsSensor.swift)。

[reference.c](core/reference.c) 在桌面环境默认使用 10.5°、23°、15°。如果希望在测试中切换设置，可用 `-DGESTURE_TEST` 编译并提供 `uint32_t gesture_test_word`，用法见 [阈值测试](../tests/thresholds.py)。目标芯片的内存布局仅适用于特定实验环境。

| 代码 | 责任 |
| --- | --- |
| [motion.S](avf1/motion.S) | 与 C 模型对照的定点姿态识别器 |
| [control.S](avf1/control.S) | 检查双耳、适用的音频状态和点头暂停后允许恢复的条件 |
| [preferences.S](avf1/preferences.S) · [feedback.S](avf1/feedback.S) | 设置读写及短音请求，声音来自设备原有功能 |
| [ams.c](avf1/ams.c) · [route.S](avf1/route.S) · [shim.S](avf1/shim.S) | 低功耗连接、媒体服务、音频路由核对及成功回执 |
| [status.py](status.py) | 离线解析状态报告，不打开蓝牙或连接设备 |

AMS 部分只围绕一条「喜欢」命令工作。两路连接的记录分开时，实验版会比较正常播放状态和进度。两台设备播放进度接近时仍可能误判。命令列表、成功写入回执、播放器实际收藏是三个不同结果。协议参考苹果的 [Apple Media Service Specification](https://developer.apple.com/library/archive/documentation/CoreBluetooth/Reference/AppleMediaService_Reference/Specification/Specification.html)。

## 构建边界

有两条独立的构建路径。

- `./scripts/arm-objects.sh` 编译用于检查的六个 ARM 目标文件，保留外部回调。单个目标文件不能刷写。
- `python3 scripts/build-patch.py --check` 根据 [链接脚本](avf1/link)、手势与控制模块和 [rows.S](avf1/rows.S) 检查 23 个补丁段。生成补丁不读取原厂文件。使用者运行[离线生成器](../patcher/README.md)时，才需要提供与目标 SHA-256 完全相符的 AVF1。

[本地打包逻辑](../patcher/rows.js)从输入读取 45 张表的 823 行，构建字典并共享重复行。解码每一行并与输入比较后才交付文件。广播标识和名称仅在本地生成。公开补丁用不可部署的占位符保留这两处位置。

仅针对初代 SM-R190 的 AVF1 布局。固件封装、模拟 CPU 和浏览器测试均不保证实际设备的启动、蓝牙、声音或恢复能力。
