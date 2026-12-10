@echo off
title hugolizm.tcg Panel
cd /d "%~dp0"
start "" http://localhost:8765/
"C:\YerelGorsel\ComfyUI_windows_portable\python_embeded\python.exe" -m http.server 8765
