@echo off
chcp 65001 >nul
cd /d "%~dp0"
node local-server\server.mjs --reset
echo.
echo Catatan: bila browser masih menyimpan data lama, buka menu Pengaturan - Cadangan - Reset data lokal,
echo atau gunakan jendela penyamaran (Incognito).
pause
