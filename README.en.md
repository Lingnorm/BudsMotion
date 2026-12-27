# Buds Motion

Explore head gestures for the original **Galaxy Buds Pro (SM-R190)**. Buds Motion 1.8 shows a 3D mirror view, angle traces and predicted commands. STEP7424 is the gesture recognizer behind the walking and turning demo.

[简体中文](README.md) · [Source ZIP](https://github.com/Lingnorm/BudsMotion/archive/refs/heads/main.zip) · [Firmware notes](firmware/README.md) · [Tests](docs/tests.md) · [GPL-3.0-only](LICENSE)

**[Illustrated flashing guide](docs/flashing.en.md)** · [Stock AVF1 (third-party archive)](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [Download the STEP7424 offline builder](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) · [Patch and checksums](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1)

**Original SM-R190 only.** Use stock `FOTA_R190XXU0AVF1.bin` as the builder input. For gestures, select your verified `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`. Generate one file per pair and use it for both sides. Public outputs have only been tested offline. Flashing can permanently disable the earbuds. [Backup link and stock checksum](docs/flashing.en.md#downloads) · [Builder instructions](patcher/README.md#english)

![The synthetic replay at a 35 degree left turn. The graph shows the peaks for two turns, two nods and one upward gesture.](docs/preview.png)

## Try it without earbuds

Download and extract the source, then open [app/ui/index.html](app/ui/index.html) in a desktop browser. The interface is in Simplified Chinese. No server, packages or account are required.

1. In the dropdown above the graph, choose **踏步与转弯** (walking and turning). Press play.
2. Set the three sliders to 20°, 26° and 20° from top to bottom. Look for two left turns, two right turns, two nods and one upward gesture. Turning a corner should not skip a track.
3. Switch to **手势示范** (demo). Move the middle slider to 38°. Both turns now fall below the threshold. Replaying with a different threshold can also shift the rolling reference direction. Click **恢复默认** to restore the preview defaults.

The browser demo uses synthetic samples. It cannot open Bluetooth connections or send commands. For a small command-line example, see [C replay](firmware/README.md#c-replay).

## What works on hardware

| Gesture | Intended action after returning to center |
| --- | --- |
| Turn left or right | Previous or next track |
| Nod | Pause or resume. Only a gesture pause keeps the sensor listening for resume |
| Look up | Request a like through Apple Media Service (AMS) |

On the experimental build, playback keys produce a single tap tone when sent. A like only produces a tone when the phone acknowledges the write. An acknowledgment alone cannot confirm the player's library state. Likes require a connected LE link, an audio connection and a compatible player.

The hardware prototype was tried on one SM-R190 pair with a locked iPhone and two music apps, NetEase Cloud Music and Qishui Music. The checks on the published code use simulated inputs. Hardware behavior on other versions remains unverified.

> **Scope**　The standalone builder uses a local stock image. The repository and release contain original tools and a sparse patch. No Samsung firmware, private settings, pairing material or flasher is included. Installing the Mac app alone cannot enable gestures on stock firmware. Newly generated images were tested offline only.

## Build the Mac app

Use macOS 13 or later with Xcode command line tools and the macOS SDK.

```sh
git clone https://github.com/Lingnorm/BudsMotion.git
cd BudsMotion
./app/build.sh
open "app/build/Buds Motion.app"
```

The build creates an ad hoc signed local app. For live measurements, connect one pair to the Mac under its standard Bluetooth name. Allow Bluetooth access, click **连接耳机** (connect), face forward and click **回正校准** (recenter).

**Settings affect compatible experimental firmware only.** Stop measuring before opening **写入耳机**. Review current values and the first local backup before clicking **确认写入**. The nod and turn settings reuse the three sliders for custom ambient sound while that feature is off. A write replaces the original slider values. Enabling custom ambient sound makes the controller use the gesture defaults. The upward gesture uses a separate preference byte. Each axis has [11 available settings](firmware/core/presets.json).

**恢复备份** restores the first valid settings recorded locally for that pair and build. This cannot recover firmware or values overwritten before that backup. Keep the device-derived hash and settings in `~/Library/Application Support/Buds Motion Community/Presets/` private.

## Develop

Run `./scripts/test.sh` with Python 3.10+, Node.js 18+ and a C compiler. On macOS the suite also runs Swift tests. See the [test guide](docs/tests.md) for optional browser, WebKit and ARM checks.

The main entry points are [the C model](firmware/core/reference.c), [the ARM implementation](firmware/avf1/motion.S), [the JS preview](app/ui/detector.js) and [the Swift bridge](app/main.swift). In the synthetic walking benchmark, 25,491 of 25,600 gestures triggered the expected action. There were 109 misses and no duplicate or wrong commands. These numbers describe the test grid only.

Original work is licensed under [GNU GPL version 3 only](LICENSE). See [credits and terms](NOTICE.md) and [contribution guidelines](CONTRIBUTING.md). This is an independent community project with no affiliation to Samsung, Apple or the music services.
