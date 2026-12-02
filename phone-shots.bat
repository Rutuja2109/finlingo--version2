@echo off
REM Builds a screenshot copy of FinLearn with the language picker switched on,
REM installs it on your phone, then captures 5 screens per language into store-shots\<lang>\
setlocal enabledelayedexpansion
cd /d "%~dp0"
set LOG=%~dp0phone-shots.log
echo Started %date% %time% > "%LOG%"
set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not exist "%ADB%" (echo adb not found & echo ADB_NOT_FOUND >> "%LOG%" & pause & exit /b)
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
set "PATH=%JAVA_HOME%\bin;%PATH%"

echo.
echo   Step 1 of 3: building a screenshot copy with the language picker on (a few minutes)...
cd /d "%~dp0frontend"
set CI=false
set GENERATE_SOURCEMAP=false
set REACT_APP_SHOW_LANGUAGE_PICKER=1
call yarn build >> "%LOG%" 2>&1 || goto fail
call npx cap sync android >> "%LOG%" 2>&1 || goto fail
cd android
REM APK only, so the Play upload file (.aab) is left untouched.
call gradlew.bat assembleRelease >> "%LOG%" 2>&1 || goto fail
cd /d "%~dp0"
echo BUILD_OK >> "%LOG%"

echo.
echo   Step 2 of 3: installing. Connect the phone and unlock it.
"%ADB%" wait-for-device
echo   Removing the Play Store copy (your account and progress are on the server, nothing is lost).
"%ADB%" uninstall com.finlearnindia.app >> "%LOG%" 2>&1
"%ADB%" install -r "frontend\android\app\build\outputs\apk\release\app-release.apk" >> "%LOG%" 2>&1 || goto fail
echo INSTALL_OK >> "%LOG%"
"%ADB%" shell monkey -p com.finlearnindia.app -c android.intent.category.LAUNCHER 1 >nul 2>&1
echo   Installed. Sign in on the phone, then come back here.
pause

echo.
echo   Step 3 of 3: screenshots.
set "LANGS=hi ar es pt id fr de ru ja zh bn ur"
echo   Languages to capture (press Enter for all): %LANGS%
set /p "PICK=  Or type codes separated by spaces: "
if not "%PICK%"=="" set "LANGS=%PICK%"
for %%L in (%LANGS%) do call :lang %%L
echo.
echo   All done. Tell Claude "shots done".
echo SHOTS_DONE %LANGS% >> "%LOG%"
pause
exit /b

:lang
set L=%1
if not exist "store-shots\%L%" mkdir "store-shots\%L%"
echo.
echo   ===== %L% =====
echo   On the phone: Account ^> Language ^> choose %L%. Also set Country to match (e.g. de=Germany, pt=Brazil, ja=Japan).
pause
call :grab %L% 1 "Home tab (top: streak card and Today for you)"
call :grab %L% 2 "Practice tab (trading screen with the chart)"
call :grab %L% 3 "Money tab (add a demo income first so the numbers are not zero)"
call :grab %L% 4 "Home tab scrolled to Today's goals and the streak week"
call :grab %L% 5 "Rank tab (leaderboard)"
exit /b

:grab
echo   [%1 %2] %~3 - open it, then press a key
pause >nul
"%ADB%" exec-out screencap -p > "store-shots\%1\%2.png"
for %%F in ("store-shots\%1\%2.png") do if %%~zF LSS 10000 echo     ...looks empty, is the phone unlocked?
echo     saved store-shots\%1\%2.png
exit /b

:fail
echo FAILED >> "%LOG%"
echo   Something failed. Tell Claude to read phone-shots.log.
pause
exit /b
