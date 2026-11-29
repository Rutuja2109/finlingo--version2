@echo off
setlocal
cd /d "%~dp0"
set LOG=%~dp0update-all.log
echo Update started %date% %time% > "%LOG%"

echo [1/3] Saving and pushing the changes to GitHub...
echo [1/3] git commit + push >> "%LOG%"
git add backend/quests.py backend/seed_finance.py backend/server.py backend/seed_bank.py backend/tests/check_course_shape.py frontend/android/app/build.gradle frontend/src/components/DailyQuests.jsx frontend/src/components/TodayStrip.jsx frontend/src/i18n/locales/en.json frontend/src/pages/CoursePath.jsx frontend/src/pages/Courses.jsx frontend/src/pages/Dashboard.jsx frontend/src/pages/Practice.jsx frontend/src/pages/Money.jsx backend/practice.py run-release-build.bat run-gradle-only.bat install-on-phone.bat update-all.bat >> "%LOG%" 2>&1
git commit -m "Version 1.0.8: Today's goals card, journey road path, Banking Basics course, hide Hindi course" -m "- Daily goal and daily quests merged into one Today's goals card in the brand colours; all quests visible with Go / Collect buttons" -m "- Earn-XP quest no longer handed out (it clashed with the daily XP goal)" -m "- Course path drawn as a road down the middle; travelled stretch in the course colour" -m "- New Banking Basics course: accounts, KYC, cheques, clearing, Positive Pay, NEFT/RTGS/IMPS/UPI, DICGC cover, complaints" -m "- Practice rebuilt like a real trading app: watchlist with sparklines, chart stock page, BUY/SELL order sheet, holdings and orders; tour and coach text removed" -m "- Money tab trimmed: fewer instructions, floating Add button, tap-to-expand insight" -m "- Paison Ki Baat (Hindi) hidden from the course list; progress kept" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_019iaWSnv4cNdb2jfxj4aZ4w" >> "%LOG%" 2>&1
git push origin deploy/cloud-railway >> "%LOG%" 2>&1
if errorlevel 1 (echo PUSH_FAILED >> "%LOG%" & echo Push failed - continuing with the app build.) else (echo PUSH_OK >> "%LOG%")

echo [2/3] Building the app (a few minutes)...
call "%~dp0run-release-build.bat"
findstr /c:"BUILD_OK" "%~dp0build-release.log" >nul
if errorlevel 1 (echo BUILD_FAILED >> "%LOG%" & echo Build failed. Tell Claude. & timeout /t 10 & exit /b)
echo BUILD_OK >> "%LOG%"

echo [3/3] Installing on your phone...
call "%~dp0install-on-phone.bat"
findstr /c:"INSTALL_OK" "%~dp0install-on-phone.log" >nul
if errorlevel 1 (echo INSTALL_FAILED >> "%LOG%") else (echo INSTALL_OK >> "%LOG%")
echo ALL_DONE >> "%LOG%"
echo All done.
timeout /t 8
exit /b
