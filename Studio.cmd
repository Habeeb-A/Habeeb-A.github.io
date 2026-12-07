@echo off
title Site Studio
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  python tools\studio.py
) else (
  py tools\studio.py
)
if errorlevel 1 pause
