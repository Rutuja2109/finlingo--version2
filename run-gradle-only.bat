@echo off
setlocal
set LOG=%~dp0build-gradle.log
echo Gradle build started %date% %time% > "%LOG%"
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
set "PATH=%JAVA_HOME%\bin;%PATH%"
if not exist "%JAVA_HOME%\bin\java.exe" (echo JAVA_NOT_FOUND >> "%LOG%" & goto fail)
cd /d "%~dp0frontend\android"
call gradlew.bat bundleRelease assembleRelease >> "%LOG%" 2>&1
if errorlevel 1 goto fail
echo BUILD_OK >> "%LOG%"
goto end
:fail
echo BUILD_FAILED >> "%LOG%"
:end
exit /b
