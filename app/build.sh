#!/bin/zsh
# SPDX-License-Identifier: GPL-3.0-only
# Build one local, ad-hoc signed bundle. No network or Bluetooth access.
set -euo pipefail
cd "$(dirname "$0")"
macos_min=13.0
export MACOSX_DEPLOYMENT_TARGET=$macos_min
out="$PWD/build/Buds Motion.app"
mkdir -p build
stage=$(mktemp -d "$PWD/build/stage.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
contents="$stage/Buds Motion.app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources/ui/vendor"
cp Info.plist "$contents/"
cp ui/{app,clips,detector,head,motion,options,plots}.js ui/{index.html,motion.css} "$contents/Resources/ui/"
cp ui/vendor/{three.js,THREE-LICENSE.txt} "$contents/Resources/ui/vendor/"
cp ../LICENSE "$contents/Resources/LICENSE"
swift icon.swift "$contents/Resources/BudsMotion.icns"
swiftc -swift-version 5 -O main.swift BudsSensor.swift Preset.swift \
  -framework WebKit -framework Cocoa -framework IOBluetooth -o "$contents/MacOS/BudsMotion"
codesign --force --sign - --timestamp=none "$stage/Buds Motion.app"
codesign --verify --strict "$stage/Buds Motion.app"
if [[ -e "$out" ]]; then mv "$out" "$stage/old.app"; fi
if ! mv "$stage/Buds Motion.app" "$out"; then
  if [[ -d "$stage/old.app" ]]; then mv "$stage/old.app" "$out"; fi
  exit 1
fi
echo "Built $out"
