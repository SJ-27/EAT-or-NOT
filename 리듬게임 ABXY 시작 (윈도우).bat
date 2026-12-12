@echo off
set URL=https://sj-27.github.io/EAT-or-NOT/rhythm-abxy/
set PROFILE=%LOCALAPPDATA%\eat-or-not-rhythm
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%PROFILE%" --autoplay-policy=no-user-gesture-required --kiosk "%URL%"
) else (
  start "" msedge --user-data-dir="%PROFILE%" --autoplay-policy=no-user-gesture-required --kiosk "%URL%" --edge-kiosk-type=fullscreen
)
