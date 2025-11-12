@echo off
setlocal

:: Check for Administrator
NET SESSION >NUL 2>&1
if %ERRORLEVEL% neq 0 (
    echo This script must be run as Administrator. Right-click and choose "Run as administrator".
    pause
    exit /b 1
)

echo ===========================================================
echo  Microsoft Defender repair / re-register script
echo  (DISM -^> SFC -^> Re-register Appx packages -^> Restart service)
echo ===========================================================
echo.

:: 1) Repair system image with DISM
echo [1/5] Running DISM /RestoreHealth (may take several minutes)...
dism /online /cleanup-image /restorehealth
if %ERRORLEVEL% neq 0 (
    echo DISM reported an error. Please review the output above.
) else (
    echo DISM completed successfully.
)
echo.

:: 2) Run system file checker
echo [2/5] Running sfc /scannow (may take several minutes)...
sfc /scannow
if %ERRORLEVEL% neq 0 (
    echo SFC finished with errors or repairs. Check the output above (CBS logs may have details).
) else (
    echo SFC completed successfully (no integrity violations found).
)
echo.

:: 3) Re-register Windows Security / Defender Appx packages (PowerShell)
echo [3/5] Attempting to re-register Windows Security / Defender Appx packages...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
"Try { $names = Get-AppxPackage -AllUsers | Where-Object { $_.Name -match 'SecHealthUI|WindowsDefender|Microsoft.SecHealthUI' } ; if (-not $names) { Write-Output 'No matching Appx packages found to re-register.' } else { foreach ($p in $names) { Write-Output ('Re-registering: ' + $p.Name); Add-AppxPackage -DisableDevelopmentMode -Register \"$($p.InstallLocation)\AppXManifest.xml\" -ErrorAction SilentlyContinue } ; Write-Output 'Re-registration attempted.' } } Catch { Write-Output 'PowerShell Appx re-registration failed: ' + $_.Exception.Message }"
echo.

:: 4) Restart Windows Defender service
echo [4/5] Restarting Windows Defender service (WinDefend)...
sc stop WinDefend >nul 2>&1
timeout /t 2 /nobreak >nul
sc start WinDefend >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo WinDefend service restart attempted.
) else (
    echo Could not start or restart WinDefend from the service controller. It may already be running or may be blocked.
)
echo.

:: 5) Check Microsoft Defender status using PowerShell
echo [5/5] Querying Microsoft Defender status (Get-MpComputerStatus)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
"Try { $s = Get-MpComputerStatus -ErrorAction Stop ; Write-Output '-------- Defender status ---------' ; Write-Output ('AMServiceEnabled: ' + $s.AMServiceEnabled) ; Write-Output ('RealTimeProtectionEnabled: ' + $s.RealTimeProtectionEnabled) ; Write-Output ('OnAccessProtectionEnabled: ' + $s.OnAccessProtectionEnabled) ; Write-Output ('AMProductVersion: ' + $s.AMProductVersion) ; Write-Output ('AntivirusSignatureVersion: ' + $s.AVSignatureVersion) ; Write-Output ('EngineVersion: ' + $s.AMEngineVersion) ; Write-Output '---------------------------------' } Catch { Write-Output 'Unable to query Defender status via Get-MpComputerStatus. Defender components or PowerShell module may be missing or blocked.' }"
echo.

:: Suggest reboot if services or appx re-register showed issues
echo If any step above reported errors, please consider rebooting the PC and re-running this script.
echo If Group Policy, Tamper Protection, or a third-party security product is present, some repair steps may be blocked.
echo.

pause
endlocal
exit /b 0
