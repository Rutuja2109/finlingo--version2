@echo off
setlocal
set LOG=%~dp0build-release.log
echo Build started %date% %time% > "%LOG%"
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
set "PATH=%JAVA_HOME%\bin;%PATH%"
cd /d "%~dp0frontend"
set CI=false
set GENERATE_SOURCEMAP=false
echo [1/3] yarn build >> "%LOG%"
call yarn build >> "%LOG%" 2>&1
if errorlevel 1 goto fail
echo [2/3] cap sync >> "%LOG%"
call npx cap sync android >> "%LOG%" 2>&1
if errorlevel 1 goto fail
echo [3/3] gradle bundleRelease + assembleRelease >> "%LOG%"
cd android
call gradlew.bat bundleRelease assembleRelease >> "%LOG%" 2>&1
if errorlevel 1 goto fail
echo BUILD_OK >> "%LOG%"
goto end
:fail
echo BUILD_FAILED >> "%LOG%"
:end
exit /b
