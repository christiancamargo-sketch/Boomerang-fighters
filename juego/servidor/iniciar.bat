@echo off
rem GORRAZO by INKCAP: para quien ya tiene Node.js instalado (nodejs.org, version 20 o mas nueva).
chcp 65001 >nul
title GORRAZO by INKCAP
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Falta Node.js. Usa GORRAZO-Windows.exe, que ya lo trae, o bajalo de https://nodejs.org
  echo.
  pause
  exit /b 1
)
if not exist dist\index.html (
  echo   Preparando el juego por primera vez...
  if not exist node_modules call npm install --no-audit --no-fund
  call node build.mjs
)
node servidor\servidor.mjs %*
if errorlevel 1 pause
