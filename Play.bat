@echo off
cd /d "%~dp0"
title Ember Wastes
where node >nul 2>nul || (echo Node.js is needed to run the game. Install it from https://nodejs.org and try again. & pause & exit /b 1)
if not exist dist\index.html (
  echo Preparing the game. This happens only once...
  if not exist node_modules call npm install --legacy-peer-deps || (pause & exit /b 1)
  call npm run build || (pause & exit /b 1)
)
node serve.mjs %*
pause
