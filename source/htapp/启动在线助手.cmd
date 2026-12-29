@echo off
setlocal
chcp 65001 >nul
where py.exe >nul 2>nul
if not errorlevel 1 (
  py.exe -3 -I -B -X utf8 "%~dp0advisor.py"
  goto :done
)
where python.exe >nul 2>nul
if not errorlevel 1 (
  python.exe -I -B -X utf8 "%~dp0advisor.py"
  goto :done
)
echo Please use Python 3.10+ to run advisor.py.
:done
pause
endlocal
