@echo off
cd /d "%~dp0"
py -3 "%~dp0Start-Checkmate.py"
if errorlevel 1 (
  echo Checkmate could not start. Install Python 3 or use the manual steps in PORTABLE-README.txt.
  pause
)
