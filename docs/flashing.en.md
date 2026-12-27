# Flash STEP7424 on the original Galaxy Buds Pro

[简体中文图文教程](flashing.md) · [Overview](../README.en.md) · [Downloads](#downloads) · [Transfer](#transfer) · [Check both earbuds](#check-both-earbuds) · [Troubleshooting](#troubleshooting)

Use a computer to build one private image from stock AVF1, then transfer it to both earbuds with GalaxyBudsClient. After installation the gestures run on the earbuds. To try the [browser demo](../README.en.md#try-it-without-earbuds), you can skip this entire procedure.

> [!WARNING]
> **First-generation Galaxy Buds Pro, SM-R190 only.** The prototype was tested on one pair at hardware revision `rev0.2`. The last device update went from WALK7423 to STEP7424. Public builds use a randomized LE identity and have only been tested offline. The transfer instructions follow the GalaxyBudsClient 6.0.0 interface and source. A first installation from stock using this public workflow has yet to be tested on hardware.
>
> Experimental firmware can cause unexpected sounds, unintended commands, increased power use, permanent disconnection or failure to boot. There is no proven rescue procedure for an unresponsive pair. Stop after file verification if you cannot accept losing the earbuds.

## Downloads

Create a folder on your computer. Make a separate **Ready to flash** subfolder and keep only the single verified output in it.

| Download | Purpose | Open with |
| --- | --- | --- |
| [Stock AVF1 direct download](https://raw.githubusercontent.com/timschneeb/galaxy-buds-firmware-archive/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) · [Backup file page](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin) | `FOTA_R190XXU0AVF1.bin`, the input image | Offline builder |
| [BudsMotion-STEP7424.html](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/BudsMotion-STEP7424.html) · [Release](https://github.com/Lingnorm/BudsMotion/releases/tag/step7424-r1) | Includes the patch, builds and verifies locally | Desktop browser |
| [GalaxyBudsClient 6.0.0](https://github.com/timschneeb/GalaxyBudsClient/releases/tag/6.0.0) | Third-party Bluetooth and firmware transfer tool | Install or run on your computer |

The direct link is pinned to a specific revision of [timschneeb’s third-party archive](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin). If it fails, open the backup file page and select **Download raw file**. Avoid saving the web page itself as a binary. [Samsung’s update history](https://doc.samsungmobile.com/SM-R190/016945210122/eng.html) identifies the build. It does not host or authenticate this copy. Only use a file you have permission to use.

**Choosing a client**

Open **Assets** on the GalaxyBudsClient release. Windows x64 users can choose `GalaxyBudsClient_Windows_64bit_Setup.exe`. Mac users can choose `GalaxyBudsClient_macOS_universal.pkg`. On Linux select the build for your architecture. The Linux `Portable.bin` is a desktop application. Read the upstream signing and security notes and stop if you cannot verify the source. GalaxyBudsClient performs the transfer. Buds Motion is for preview, diagnostics and tuning.

## Check the downloads

| Item | Expected value |
| --- | --- |
| Stock build | `R190XXU0AVF1`. Check the `R190` prefix. Another product has a build ending in AVF1 with the prefix `R177`. |
| Stock file size | 2,339,478 bytes |
| Stock SHA-256 | `687011b78a2667d2e7d386c5968b09273a2876a91edf71893ce138f2137d8157` |
| HTML SHA-256 for this release | `9702dc588d6b603120f9c9223211373b507c5a1f636dbf0053709abdaa1a76a4` |

**Prefer a graphical interface?** Go straight to [Build and verify](#build-and-verify). The builder checks the input automatically. To check both downloads before opening the HTML, start a terminal in the download folder and use the command for your platform. All 64 hexadecimal characters must match, ignoring case.

**Windows PowerShell**

```powershell
Get-FileHash -Algorithm SHA256 -Path .\FOTA_R190XXU0AVF1.bin, .\BudsMotion-STEP7424.html | Format-List Path, Hash
```

**macOS**

```sh
shasum -a 256 FOTA_R190XXU0AVF1.bin BudsMotion-STEP7424.html
```

**Linux**

```sh
sha256sum FOTA_R190XXU0AVF1.bin BudsMotion-STEP7424.html
```

The [release checksums](https://github.com/Lingnorm/BudsMotion/releases/download/step7424-r1/SHA256SUMS.txt) cover the HTML and the standalone patch only. Check stock AVF1 against the table above. Check the output against your own record. Stop on any mismatch and check for a different version, a saved web page or a partial download.

## Build and verify

1. Confirm the physical model using the product label, original packaging or the original device manager. Bluetooth names can change. Proceed only with the original **SM-R190**. The computer does not need to be connected to the earbuds yet.
2. Open the downloaded `BudsMotion-STEP7424.html` in a desktop browser and click **English**. You can work offline. Click **Select a .bin file** and choose stock `FOTA_R190XXU0AVF1.bin`. Look for **Stock file verified** and **SM-R190 · AVF1 matched**. Compare the input hash to the table.

![The builder has matched stock SM-R190 AVF1. The confirmation box remains unchecked until the user checks the hardware.](step7424-stock-en.png)

3. After checking the model and reading the warning, tick the confirmation box and click **Build firmware**. At **Build complete**, record the **LE name** and **Output SHA-256**. Click **Save .bin file** and move that download into **Ready to flash**.

![Build complete with the output filename, a copy button for the checksum, the save button and a sample LE name](step7424-save-en.png)

4. Click **Check a saved file**. Reopen the actual file from **Ready to flash**. Look for **Verification complete** and **STEP7424 verified**. Match the filename, LE name and SHA-256 to what you recorded. You can also reopen the HTML and select the output to check it again.

![The saved output has been read back with the same filename, checksum and LE name](step7424-recheck-en.png)

These screenshots come from one offline demonstration. Each build generates a fresh Bluetooth Low Energy (LE) identity. Expect your name and hash to differ from the examples. **Create one file per pair and use the same file for both earbuds.** Keep the output and your notes private. Switching builds may require pairing LE again.

> [!IMPORTANT]
> For gestures, select only `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`. The four `X` characters represent your build’s suffix. Stock and output have the same byte count, so rely on the filename and readback check. Skip any preliminary stock flash. Never select HTML, JSON, checksum lists, source archives or the Linux application in the firmware picker.

## Connect and check the pair

1. Charge the case and both earbuds fully. Connect the computer to power and make sure it will stay awake. Pause playback and calls. Disconnect the earbuds from phones and other computers. Quit Buds Motion, Samsung management software and any other earbud clients.
2. Open **Settings → Bluetooth & devices** on [Windows 11](https://support.microsoft.com/en-us/windows/hardware/bluetooth/pair-a-bluetooth-device-in-windows) or **System Settings → Bluetooth** on [macOS](https://support.apple.com/guide/mac-help/blth1004/mac). Connect the regular **Galaxy Buds Pro** audio device. For initial pairing, put both earbuds in the case, close it for about 5–6 seconds and open it. If they have previously been paired elsewhere and remain undiscoverable, **before any update starts** you can wear both and hold both touchpads for a few seconds to enter pairing mode. Then connect from the computer. [Samsung pairing instructions](https://www.samsung.com/us/support/answer/ANS10001319/)
3. **Remove both earbuds, seat them in the case and leave the lid open.** Check that each makes charging contact. Keep the case close to the computer. Reconnect with the lid open if necessary. Avoid entries marked `LE` or `BM74…`.
4. Open GalaxyBudsClient. On first run choose **Set-up your earbuds** and select the paired device. Allow Bluetooth access if prompted and wait for stable readings for both left and right earbuds, including their batteries. A connected label in the OS alone is insufficient.
5. Open **System → View system information**. Record both hardware and software versions and available model details. Note your EQ, touch and custom ambient sound settings separately. Keep screenshots with serial numbers private.

**Stop before writing if any of these apply**

- The model is unclear, the device is anything other than SM-R190, or the hardware revision differs from the tested `rev0.2`.
- Only one earbud is online, versions disagree, charging is unreliable, batteries are low, the link drops or the earbuds get unusually hot.
- You are on a newer or untested device build and have not assessed the downgrade risk. AVF1 is the file used to construct the image. The builder cannot determine whether your current device can install it. Never force a model or attempt repeated downgrades to get around an error.

## Transfer

The steps use [GalaxyBudsClient 6.0.0](https://github.com/timschneeb/GalaxyBudsClient/releases/tag/6.0.0). Keep the earbuds **out of your ears and in the open case** throughout. Leave the computer awake with Bluetooth connected.

| Step | Control | What to do |
| --- | --- | --- |
| 1 | System → Install firmware updates | Select the sidebar entry. Read the first-use disclaimer and proceed only if you accept the risk. |
| 2 | Firmware updates → Open | Use the folder icon to select a local file. Leave the online list’s Install button and Allow firmware downgrading option alone. |
| 3 | Select firmware from disk | Open **Ready to flash** and pick your verified `SM-R190-AVF1-STEP7424-BM74XXXX-experimental.bin`. |
| 4 | Confirmation → Continue | Check for `STEP7424`, your `BM74XXXX` suffix and the **Galaxy Buds Pro** target. Cancel on any discrepancy. Continue starts the actual transfer. |

> [!CAUTION]
> In the Simplified Chinese translation the final prompt may appear to describe a cancellation. It is still waiting for a decision. **Continue starts the update.** Stop on any verification or model mismatch error. [Translated labels](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/i18n/cn.axaml#L641-L666) · [File selection and confirmation](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/Interface/ViewModels/Pages/FirmwarePageViewModel.cs#L148-L233)

Leave the transfer alone. Keep the lid open, keep both earbuds in place and avoid switching to the phone, quitting the client, rebooting the computer or opening other earbud tools. The pair shares one update session. Do not repeat the transfer for the other earbud.

At **100%**, keep waiting for **Upload finished**. The device still has to install the image and reboot. The client describes roughly 30 seconds of unresponsiveness. It can take longer. Wait for both earbuds to return and the connection to stabilize. Avoid reconnecting or retrying based on a timer. [Client completion notice](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/i18n/en.axaml#L712-L713) · [Transfer states](https://github.com/timschneeb/GalaxyBudsClient/blob/aad1453aa8a43a7c13262d31be504fe42050f01b/GalaxyBudsClient/Message/FirmwareTransferManager.cs#L181-L231)

## Check both earbuds

In GalaxyBudsClient check that both earbuds are present again, battery levels are readable and the hardware and software versions agree across the pair. **Seeing `R190XXU0AVF1` still listed is inconclusive.** The generated image retains the stock version string. If only one side appears or the two versions differ, stop testing and avoid further writes.

**Mac verification**

Quit GalaxyBudsClient completely. Keep both earbuds connected to the Mac and open [Buds Motion 1.8](../README.en.md#build-the-mac-app). Click **仰头记录** (look-up gesture log). The **STEP7424 · 只读** (read-only) status with current angles means the app checked that both build markers match and the pair is connected. Click **完成** (Done). There is no need to write settings. The browser demo cannot read the earbuds.

On Windows and Linux you can check both connections and test the gestures below. The stock version label and tones alone cannot verify both individual STEP7424 markers.

## First use

1. Once both earbuds have restarted and look healthy, quit the computer client and disconnect from the computer. Reconnect the regular audio device on the phone. Test at low volume while stationary in a safe place. Remove the earbuds immediately if you hear abnormal sounds.
2. Wear both earbuds, start a playlist and look forward for about two seconds. Make one gesture at a time, return to center and leave about two seconds between gestures. Try skipping and pausing before likes. Keep the movements comfortable.

| Gesture | Expected result |
| --- | --- |
| Turn left and return, then turn right and return | Previous track, then next track. One short tone per key sent. |
| Nod down and return, wait two seconds, then repeat | Pause and resume, one tone each. Resume by nod works only after pausing by nod. |
| Look up and return on iPhone | Requests a like. A tone requires a successful write acknowledgement. Check the heart in the music app for the actual result. |

**Likes on iPhone**

This also needs a paired LE link and support for the relevant [Apple Media Service command](https://developer.apple.com/library/archive/documentation/CoreBluetooth/Reference/AppleMediaService_Reference/Specification/Specification.html). As playback starts with both earbuds worn, check **Settings → Bluetooth**. Alongside the audio entry you may see your generated `BM74XXXX` name or an earbud entry marked `LE`. Approve pairing only if you can identify your own device. The short name alone is not unique. Automatic first-time pairing has yet to be verified.

With both links connected, select an unliked song you actually want to save in NetEase Cloud Music or Qishui Music. Play at normal speed, lock the phone for about 10 seconds, face forward, look up just past your current threshold and return once. Wait two seconds and check the heart. Avoid repeating the gesture. Both apps worked on the prototype. Results may vary by iOS and app version.

**Adjust angles**

The preview starts at 10.5° for nods, 23° for turns and 15° for looking up. Actual settings can differ. Read them first. In the Mac app stop measurement and click **写入耳机** (write to earbuds). Review all three current and proposed settings and the backup, then use **确认写入** (confirm write) only to make a change. Changes do not require reflashing. Nod and turn settings reuse the disabled custom ambient sound sliders and will replace their previous values. See [settings and backup](../README.en.md#build-the-mac-app).

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| Web page downloaded, wrong size or hash mismatch | Use **Download raw file** on the [pinned file page](https://github.com/timschneeb/galaxy-buds-firmware-archive/blob/315e19c5ce2f788815dfdfe44cd18e4bd11f2e93/R190/FOTA_R190XXU0AVF1.bin). Check the full `R190XXU0AVF1` name. Renaming a file cannot fix its contents. |
| Build firmware remains disabled | Open the HTML in a browser. Choose stock AVF1 and confirm the risk after checking the hardware. Choosing a generated file only verifies it. |
| No device or firmware entry | Make sure you are using GalaxyBudsClient 6.0.0. Disconnect other devices, quit other clients and reconnect the audio entry. Wait for automatic detection of both earbuds. Do not force the model. |
| Online list shows no updates | Use **Open** for a local file. Stop if that control is missing or the client rejects the device. |
| `255, 255` near 2% or a mid-transfer disconnect | This occurred during early tests. Its exact cause is unknown. Keep the case open and power stable. Wait for explicit failure and a stable device state. Record the progress, error and both versions. Only consider retrying the same verified file after confirming both earbuds are healthy, still on the previous build and the underlying issue is resolved. Stop if it fails again. |
| Disconnect at 100% with no clear result | Assume installation may still be in progress. Wait for a reboot and check both sides. Avoid another transfer if the result is uncertain. |
| Only one side returns, versions differ or the pair never boots | Stop and seek service. Avoid single-side flashes, repeated resets, other models’ images or forced downgrades. |
| Skipping works but likes are silent | Check audio, LE and player support. The connectable window lasts about 15 seconds. After a timeout the first upward gesture may only reopen it. For diagnostics pause and switch directly to the Mac while the earbuds are still on, then open **仰头记录**. Power-off or a primary earbud change can clear the relevant history. |
| Turning a corner does not skip, or a nod will not resume music | Sustained turns cancel the gesture and establish a new center. Let the heading settle and try a turn with a prompt return. After a manual pause, removal or disconnection, start playback normally. |

### Returning to stock

The settings backup restores angles only. A factory reset does not reinstall stock firmware. AVF1 is one specific older build. It cannot recreate an arbitrary previous version or restore personal settings.

Only if **both earbuds connect reliably, versions agree and the device and current build are known to accept the target stock image**, consider the same local **Open** workflow with verified stock firmware to remove the gesture changes. Wait for installation and check both sides again. This also carries risk and is unverified as a recovery method. Consult a repair service if compatibility is uncertain.

### Reporting a problem

Open a [GitHub issue](https://github.com/Lingnorm/BudsMotion/issues) with the model, hardware revision, versions before and after, OS, client version, failing step, progress and error text. Redact serial numbers, Bluetooth addresses, LE names and personal paths. Keep firmware files, pairing data and unredacted logs private.

[Builder and CLI](../patcher/README.md#english) · [Test scope](tests.md) · [Gesture implementation](../firmware/README.md) · [Samsung’s standard update guidance](https://www.samsung.com/us/support/answer/ANS10001316/)
