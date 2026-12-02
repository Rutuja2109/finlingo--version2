@echo off
REM Builds the app (with the language picker on) and runs it at http://localhost:5055
REM so Claude can click through it and take screenshots. Leave this window open.
cd /d "%~dp0frontend"
set CI=false
set GENERATE_SOURCEMAP=false
set REACT_APP_SHOW_LANGUAGE_PICKER=1
echo.
echo   Building (about 2 minutes)...
call yarn build > "%~dp0serve-app.log" 2>&1
if errorlevel 1 (echo   Build failed - tell Claude. & echo BUILD_FAILED>> "%~dp0serve-app.log" & pause & exit /b)
echo BUILD_OK>> "%~dp0serve-app.log"
echo.
echo   FinLearn is running at http://localhost:5055  (leave this window open)
echo.
call npx --yes serve -s build -l 5055
