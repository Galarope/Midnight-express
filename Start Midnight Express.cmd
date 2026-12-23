@echo off
title The Midnight Express
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
call npm start
pause
