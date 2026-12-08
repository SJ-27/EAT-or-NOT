#!/bin/bash
cd "$(dirname "$0")"
PORT=8000
if ! lsof -ti tcp:$PORT >/dev/null 2>&1; then
  nohup python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
  sleep 1
fi
open -na "Google Chrome" --args --user-data-dir="$HOME/.eat-or-not-rhythm" --autoplay-policy=no-user-gesture-required --start-fullscreen --app="http://localhost:$PORT/rhythm/"
