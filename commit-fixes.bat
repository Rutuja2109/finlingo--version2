@echo off
REM Commits and pushes today's fixes. No rebuild: the release .aab is already built with them.
setlocal
cd /d "%~dp0"
set LOG=%~dp0commit-fixes.log
echo Started %date% %time% > "%LOG%"
git add frontend/src/pages/FeaturePreview.jsx frontend/src/i18n/currency.js frontend/src/pages/Money.jsx phone-shots.bat serve-app.bat commit-fixes.bat >> "%LOG%" 2>&1
git commit -m "Fix launch crash and tidy money display in other countries" -m "- FeaturePreview used money() without importing it, which crashed the whole app on start (blank screen)" -m "- Currency signs use the narrow form: Bangladesh shows the taka sign instead of BDT, Russia the rouble sign instead of RUB, China the yen sign instead of CN-yen, Mexico a plain dollar sign" -m "- Letter codes (AED, Rs, Rp) get a no-break space so they never wrap away from the number" -m "- The Money summary card shortens very long amounts (Rp 5,000,000 becomes Rp 5M) so three columns fit" -m "- Adds serve-app.bat (run the app locally for screenshots) and phone-shots.bat" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_019iaWSnv4cNdb2jfxj4aZ4w" >> "%LOG%" 2>&1
git push origin deploy/cloud-railway >> "%LOG%" 2>&1
if errorlevel 1 (echo PUSH_FAILED >> "%LOG%" & echo Push failed - tell Claude.) else (echo PUSH_OK >> "%LOG%" & echo Done - pushed.)
timeout /t 6
exit /b
