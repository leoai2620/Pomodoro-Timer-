@echo off
chcp 65001 >nul
echo ============================================
echo   番茄时钟 - Build EXE
echo ============================================
echo.

REM Check dependencies
pip show pywebview >nul 2>&1
if %errorlevel% neq 0 (
    echo [1/3] Installing pywebview...
    pip install pywebview
)
pip show pyinstaller >nul 2>&1
if %errorlevel% neq 0 (
    echo [1/3] Installing pyinstaller...
    pip install pyinstaller
)

echo [2/3] Building EXE with PyInstaller...
pyinstaller ^
    --name "番茄时钟" ^
    --onefile ^
    --windowed ^
    --noconsole ^
    --add-data "renderer\index.html;renderer" ^
    --add-data "renderer\style.css;renderer" ^
    --add-data "renderer\timer.js;renderer" ^
    --add-data "renderer\renderer.js;renderer" ^
    --clean ^
    app.py

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Build failed!
    pause
    exit /b 1
)

echo.
echo [3/3] Build complete!
echo.
echo Output: dist\番茄时钟.exe
echo.
echo Press any key to test run the EXE...
pause >nul

echo.
echo Launching 番茄时钟.exe...
start "" "dist\番茄时钟.exe"

echo.
echo Done! You can find the EXE at: dist\番茄时钟.exe
pause
