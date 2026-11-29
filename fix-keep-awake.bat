@echo off
REM Puts the keep-awake workflow on the default branch (main) so GitHub will actually run it.
REM Uses a temporary worktree, so your working copy and current branch are never touched.
setlocal
cd /d "%~dp0"
set LOG=%~dp0fix-keep-awake.log
echo Fix keep-awake started %date% %time% > "%LOG%"
set WT=%TEMP%\finlingo-main-ka

echo [1/4] fetch main >> "%LOG%"
git fetch origin main >> "%LOG%" 2>&1
if errorlevel 1 goto fail

echo [2/4] temporary worktree >> "%LOG%"
if exist "%WT%" git worktree remove --force "%WT%" >> "%LOG%" 2>&1
git worktree add -B keep-awake-to-main "%WT%" origin/main >> "%LOG%" 2>&1
if errorlevel 1 goto fail

echo [3/4] copy files >> "%LOG%"
if not exist "%WT%\.github\workflows" mkdir "%WT%\.github\workflows"
if not exist "%WT%\docs" mkdir "%WT%\docs"
copy /Y ".github\workflows\keep-awake.yml" "%WT%\.github\workflows\keep-awake.yml" >> "%LOG%" 2>&1
copy /Y "docs\KEEP_AWAKE.md" "%WT%\docs\KEEP_AWAKE.md" >> "%LOG%" 2>&1

echo [4/4] commit + push to main >> "%LOG%"
pushd "%WT%"
git add .github/workflows/keep-awake.yml docs/KEEP_AWAKE.md >> "%LOG%" 2>&1
git commit -m "Keep the free API awake: add the scheduled ping workflow to main" -m "Scheduled workflows only run from the repository default branch, so the job on deploy/cloud-railway never fired and the API kept sleeping. Learners saw 'Waking things up...' on every cold start." -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_019iaWSnv4cNdb2jfxj4aZ4w" >> "%LOG%" 2>&1
git push origin keep-awake-to-main:main >> "%LOG%" 2>&1
set PUSHERR=%errorlevel%
popd

git worktree remove --force "%WT%" >> "%LOG%" 2>&1
git branch -D keep-awake-to-main >> "%LOG%" 2>&1
if not "%PUSHERR%"=="0" goto fail
echo PUSH_OK >> "%LOG%"
echo ALL_DONE >> "%LOG%"
goto end

:fail
echo FAILED >> "%LOG%"

:end
endlocal
