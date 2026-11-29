@echo off
setlocal
set LOG=%~dp0install-on-phone.log
echo Install started %date% %time% > "%LOG%"
set "APK=%~dp0frontend\android\app\build\outputs\apk\release\app-release.apk"
set "ADB="
if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not defined ADB if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not defined ADB if exist "%ANDROID_SDK_ROOT%\platform-tools\adb.exe" set "ADB=%ANDROID_SDK_ROOT%\platform-tools\adb.exe"
if not defined ADB for %%A in (adb.exe) do if not "%%~$PATH:A"=="" set "ADB=%%~$PATH:A"
if not defined ADB (echo ADB_NOT_FOUND >> "%LOG%" & echo adb not found. & goto end)
echo ADB=%ADB% >> "%LOG%"
echo Checking phone... Accept the "Allow USB debugging?" prompt on your phone if it appears.
"%ADB%" start-server >> "%LOG%" 2>&1
"%ADB%" devices -l >> "%LOG%" 2>&1
"%ADB%" wait-for-device
echo Installing FinLearn 1.0.7...
"%ADB%" install -r "%APK%" >> "%LOG%" 2>&1
if errorlevel 1 (echo INSTALL_FAILED >> "%LOG%" & echo Install failed. Tell Claude. & goto end)
echo INSTALL_OK >> "%LOG%"
"%ADB%" shell monkey -p com.finlearnindia.app -c android.intent.category.LAUNCHER 1 >> "%LOG%" 2>&1
echo Done! FinLearn 1.0.7 is on your phone.
:end
timeout /t 8
exit /b
