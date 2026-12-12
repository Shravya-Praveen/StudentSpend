@echo off
rem Starts the StudentSpend API and website, then opens the browser.
rem MySQL must already be running (start it in the XAMPP Control Panel).
cd /d "%~dp0"
start "StudentSpend API" cmd /k "cd /d server && npm start"
start "StudentSpend Website" cmd /k "cd /d client && npm run dev"
timeout /t 8 /nobreak >nul
start http://localhost:5173
