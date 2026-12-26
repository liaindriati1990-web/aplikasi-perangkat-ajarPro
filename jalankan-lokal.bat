@echo off
chcp 65001 >nul
title PerangkatAjar Pro - Server Uji Lokal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang. Unduh dari https://nodejs.org lalu jalankan ulang berkas ini.
  pause
  exit /b 1
)
node local-server\server.mjs
pause
