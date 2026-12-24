# 参与开发

欢迎提交可复现的问题、测试和改进。中英文均可。提交原创改动表示同意按本项目的 [GPL-3.0-only 许可](LICENSE)发布该部分。

1. 用合成数据描述问题。说明主耳、角度档位、采样间隔、预期动作和实际结果。界面问题可以注明浏览器或 macOS 版本。
2. 修改识别规则时，核对 [C 模型](firmware/core/reference.c)、[Thumb 实现](firmware/avf1/motion.S)和 [JS 预览](app/ui/detector.js)。调整角度表请先改 [presets.json](firmware/core/presets.json)，然后运行 `python3 scripts/tables.py`。
3. 运行 `./scripts/test.sh`，有条件时再跑[相关的可选测试](docs/tests.md)。说明哪些检查已经完成，以及哪些仍未验证。
4. 提交前检查 `git diff --cached`。请勿上传原厂镜像、可刷固件、密钥、设备地址、个人动作采样、备份、未脱敏的日志或带个人信息的截图。

Please use synthetic reproductions, describe the expected and observed events and list the tests you ran. Keep device data, vendor images and personal traces out of issues and pull requests. Original contributions use the project's GPL-3.0-only license.
