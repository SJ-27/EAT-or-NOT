#!/bin/bash
cd "$(dirname "$0")"
python3 tools/fonts.py && echo "끝났어요. 이 창은 닫아도 돼요."
