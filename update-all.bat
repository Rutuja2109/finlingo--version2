@echo off
setlocal
cd /d "%~dp0"
set LOG=%~dp0update-all.log
echo Update started %date% %time% > "%LOG%"

echo [1/3] Saving and pushing the changes to GitHub...
echo [1/3] git commit + push >> "%LOG%"
git add backend/region.py backend/server.py backend/seed_bank.py backend/seed_life.py backend/seed_finance.py backend/tests/check_region.py frontend/src/i18n/currency.js frontend/src/lib/api.js frontend/src/lib/calc.js frontend/src/lib/growth.js frontend/src/lib/notifications.js frontend/src/components/CountryPicker.jsx frontend/src/components/ProFeatures.jsx frontend/src/components/ProStrip.jsx frontend/src/pages/Account.jsx frontend/src/pages/Calculators.jsx frontend/src/pages/FeaturePreview.jsx frontend/src/pages/Money.jsx frontend/src/pages/Practice.jsx frontend/src/pages/Paywall.jsx frontend/android/app/build.gradle update-all.bat fix-keep-awake.bat grab-screens.bat >> "%LOG%" 2>&1
git commit -m "Version 1.0.9: show money in the learner's own currency, hide country-only courses" -m "- Country comes from the device region, is saved on the account, and can be changed in Account" -m "- Amounts follow that country: rupee and lakh/crore in India, local symbol and K/M elsewhere. Nothing is converted; these are the learner's own numbers" -m "- Banking Basics (RBI rules) and Taxes Made Simple (Indian slabs) now only show in India" -m "- Pro prices are quoted in rupees only in India; elsewhere Google Play shows the real local price at checkout" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_019iaWSnv4cNdb2jfxj4aZ4w" >> "%LOG%" 2>&1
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
