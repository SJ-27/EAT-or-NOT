#!/bin/bash
lsof -ti tcp:8000 | xargs kill 2>/dev/null
pkill -f "eat-or-not-chrome" 2>/dev/null
pkill -f "eat-or-not-rhythm" 2>/dev/null
echo "꺼졌어요. 이 창은 닫아도 돼요."
