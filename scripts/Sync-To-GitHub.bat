@echo off
title Han Ngu Studio - Auto Sync to GitHub Desktop
echo Starting auto-sync watcher for GitHub Desktop...
echo (Keep this window open while editing. Press Ctrl+C to stop.)
echo.
powershell -NoExit -ExecutionPolicy Bypass -File "%~dp0auto_sync_github.ps1" -Watch -AutoPush
