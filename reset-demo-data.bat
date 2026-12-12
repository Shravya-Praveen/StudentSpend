@echo off
rem Resets the demo account (Priya Nair) with fresh sample data.
rem MySQL must be running (start it in the XAMPP Control Panel).
cd /d "%~dp0server"
call npm run seed:demo
echo.
echo Log in at http://localhost:5173 with the demo account listed in README.md
pause
