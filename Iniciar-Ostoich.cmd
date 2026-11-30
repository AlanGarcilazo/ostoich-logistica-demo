@echo off
setlocal
cd /d "%~dp0"
set "OSTOICH_NODE=node"
if exist "%ProgramFiles%\nodejs\node.exe" set "OSTOICH_NODE=%ProgramFiles%\nodejs\node.exe"
"%OSTOICH_NODE%" scripts\open-local.mjs
if errorlevel 1 pause
