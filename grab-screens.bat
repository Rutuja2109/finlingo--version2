@echo off
REM Captures screenshots straight off your phone for the Play Store listing.
REM Open the screen named, then press a key. Saves into store-shots\.
setlocal
cd /d "%~dp0"
set ADB=C:\Users\Admin\AppData\Local\Android\Sdk\platform-tools\adb.exe
if not exist store-shots mkdir store-shots
echo.
echo   Make sure the phone is connected, unlocked, and FinLearn is open.
echo   Nine screens to capture. Open each one, then press a key here.
echo.
call :grab 1 "A lesson with a CHOICE (tap a course, reach a scenario question)"
call :grab 2 "The course path screen (the journey road with the lesson circles)"
call :grab 3 "Practice tab - the trading screen with the chart"
call :grab 4 "Money tab - the month summary with the 50/30/20 bars"
call :grab 5 "Home tab - Today's goals card with the streak"
call :grab 6 "Courses tab - the list of all courses"
call :grab 7 "Banking Basics course path"
call :grab 8 "A flashcard or explainer lesson screen"
call :grab 9 "Profile or rank screen (XP, coins, streak)"
echo.
echo   Done. The files are in store-shots\
pause
exit /b

:grab
echo [%~1] %~2
pause
"%ADB%" exec-out screencap -p > "store-shots\%~1.png"
for %%F in ("store-shots\%~1.png") do if %%~zF LSS 10000 echo     ...that one looks empty, check the phone is unlocked
echo     saved store-shots\%~1.png
echo.
exit /b
