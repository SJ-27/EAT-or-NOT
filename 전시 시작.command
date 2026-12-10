#!/bin/bash
cd "$(dirname "$0")"
PORT=8000
if ! python3 -c "" >/dev/null 2>&1; then
  osascript -e 'display dialog "python3가 필요해요. 터미널에서 xcode-select --install 을 한 번 실행한 뒤 다시 열어 주세요." buttons {"확인"} default button 1'
  exit 1
fi
if ! lsof -ti tcp:$PORT >/dev/null 2>&1; then
  nohup python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
  sleep 1
fi
open -na "Google Chrome" --args --user-data-dir="$HOME/.eat-or-not-chrome" --kiosk --kiosk-printing --autoplay-policy=no-user-gesture-required "http://localhost:$PORT/"
