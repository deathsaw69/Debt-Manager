set -uo pipefail
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
cd "$(dirname "$0")"; IMG="system-images;android-34;google_apis;x86_64"
for k in 1 2 3 4 5; do (yes | sdkmanager --install emulator platform-tools "$IMG") > /tmp/sdk.log 2>&1; command -v emulator > /dev/null && [ -d "$ANDROID_HOME/system-images/android-34/google_apis/x86_64" ] && break; tail -3 /tmp/sdk.log; sleep 20; done
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_6 --force > /tmp/avd.log 2>&1 || tail -5 /tmp/avd.log
emulator -list-avds; cat /tmp/avd.log | tail -3
QEMU_AUDIO_DRV=none nohup emulator -avd t -no-window -no-snapshot -no-boot-anim -gpu swiftshader_indirect -memory 4096 -cores 4 > /tmp/emu.log 2>&1 &
timeout 240 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done' && echo booted || { tail -20 /tmp/emu.log; exit 1; }
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb shell input keyevent 82; sleep 8
curl -sL -o /tmp/dk.apk https://github.com/deathsaw69/Gowri-Debt-Killer/releases/download/app-1/DebtKiller.apk
adb install /tmp/dk.apk; curl -sL -o /tmp/dm.apk https://github.com/deathsaw69/Debt-Manager/releases/download/app-1/DebtManager.apk; ls -l /tmp/dm.apk; sha256sum /tmp/dm.apk; adb install /tmp/dm.apk; adb shell pm list packages | grep app.debt; adb shell dumpsys package com.google.android.webview | grep versionName | head -1
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i --silent playwright > /tmp/npm.log 2>&1 || tail /tmp/npm.log
command -v convert > /dev/null || (sudo apt-get update -qq; sudo apt-get install -y -qq imagemagick) > /tmp/apt.log 2>&1
up=$(cut -d. -f1 < /proc/uptime); while [ $(( $(cut -d. -f1 < /proc/uptime) - up )) -lt 100 ]; do sleep 5; done # Play services restarts itself soon after the first start
node test.js
