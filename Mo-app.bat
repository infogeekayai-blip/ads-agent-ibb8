@echo off
cd /d "%~dp0"
echo Dang mo Ads Agent. Giu cua so nay mo trong luc dung app.
start "" /min cmd /c "timeout /t 10 >nul & start http://localhost:3000"
call npm run dev
pause
