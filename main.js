const { app, BrowserWindow, ipcMain } = require('electron');
const { exec } = require('child_process');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile('support-tool.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ---------- Helper: Registry-based Program Check ----------
const psCheckProgram = prog => {
  return new Promise(res => {
    const cmd = `powershell -Command "Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' | Get-ItemProperty | Where-Object { $_.DisplayName -like '*${prog}*' } | Select-Object -ExpandProperty DisplayName"`;
    exec(cmd, (err, out) => {
      if (out && out.toLowerCase().includes(prog.toLowerCase())) {
        res((prog === "Vanguard") ? `${prog}: ⚠️ WARNING Installed` : `${prog}: ✅ Installed`);
      } else {
        res(`${prog}: ❌ Not Found`);
      }
    });
  });
};

// ---------- Program / AV Check ----------
ipcMain.handle('check-programs', async () => {
  const programs = [
    "McAfee","Norton","Kaspersky","Avast","AVG",
    "ESET NOD32","Malwarebytes","360 Secure",
    "Faceit","Vanguard","Esea"
  ];

  const checks = programs.map(prog => psCheckProgram(prog));
  const results = await Promise.all(checks);
  return results.join('\n');
});

// ---------- System / Denuvo Check ----------
ipcMain.handle('check-system', async () => {
  const secureBoot = await new Promise(res => {
    exec(`powershell "Confirm-SecureBootUEFI"`, (err, out) => res(out.includes('True') ? '✅ Enabled' : '❌ Disabled'));
  });

  const tpm = await new Promise(res => {
    exec(`powershell "Get-Tpm | Select-Object TpmReady"`, (err, out) => res(out.includes('True') ? '✅ Enabled' : '❌ Disabled'));
  });

  const virt = await new Promise(res => {
    exec(`powershell "(Get-CimInstance Win32_Processor).VirtualizationFirmwareEnabled"`, (err, out) => res(out.includes('True') ? '✅ Enabled' : '❌ Disabled'));
  });

  return `Secure Boot: ${secureBoot}\nTPM: ${tpm}\nVirtualization: ${virt}`;
});

// ---------- Game Bar Check ----------
ipcMain.handle('check-gamebar', async () => {
  return await new Promise(res => {
    exec(`powershell "Get-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameBar' -Name AllowAutoGameMode"`,
      (err, out) => {
        if(out && out.includes('1')) res('Game Bar: ✅ Enabled');
        else res('Game Bar: ❌ Disabled');
      });
  });
});

// ---------- Full System Check ----------
ipcMain.handle('check-full-system', async () => {
  const results = {};

  // Virus & Threat Protection
  results.virus = await new Promise(res => {
    exec(`powershell "Get-MpComputerStatus | Select-Object -ExpandProperty AntivirusEnabled"`, (err, out) => {
      if (out && out.includes('True')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Firewall
  results.firewall = await new Promise(res => {
    exec(`powershell "Get-NetFirewallProfile | Where-Object { $_.Enabled -eq $false } | Measure-Object | Select-Object -ExpandProperty Count"`, (err, out) => {
      if (out && parseInt(out.trim()) === 0) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Reputation-based Protection
  results.reputation = await new Promise(res => {
    exec(`powershell "Get-MpPreference | Select-Object -ExpandProperty PUAProtection"`, (err, out) => {
      if (out && out.includes('1')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Exploit Protection
  results.exploit = await new Promise(res => {
    exec(`powershell "Get-ProcessMitigation -System | Select-Object -First 1"`, (err, out) => {
      if (out && out.length > 50) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Kernel Isolation
  results.kernel = await new Promise(res => {
    exec(`powershell "Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\\Microsoft\\Windows\\DeviceGuard | Select-Object -ExpandProperty VirtualizationBasedSecurityStatus"`, (err, out) => {
      if (out && (out.includes('1') || out.includes('2'))) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Defender Services
  results.defender = await new Promise(res => {
    exec(`powershell "Get-Service WinDefend,WdNisSvc,Sense | Where-Object { $_.Status -eq 'Stopped' } | Measure-Object | Select-Object -ExpandProperty Count"`, (err, out) => {
      const stopped = parseInt(out.trim()) || 0;
      if (stopped === 0) {
        res({ state: 'enabled', value: 'Running 3/3' });
      } else {
        res({ state: 'disabled', value: `Stopped ${stopped}/3` });
      }
    });
  });

  // Hyper-V
  results.hyperv = await new Promise(res => {
    exec(`powershell "Get-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All | Select-Object -ExpandProperty State"`, (err, out) => {
      if (out && out.includes('Enabled')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else if (err || out.includes('Disabled')) {
        res({ state: 'warning', value: 'Removed/Not Admin' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // UAC
  results.uac = await new Promise(res => {
    exec(`powershell "Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System' -Name EnableLUA | Select-Object -ExpandProperty EnableLUA"`, (err, out) => {
      if (out && out.includes('1')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Virtualization
  results.virtualization = await new Promise(res => {
    exec(`powershell "(Get-CimInstance Win32_Processor).VirtualizationFirmwareEnabled"`, (err, out) => {
      if (out && out.includes('True')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // Secure Boot
  results.secureBoot = await new Promise(res => {
    exec(`powershell "Confirm-SecureBootUEFI"`, (err, out) => {
      if (out && out.includes('True')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // TPM
  results.tpm = await new Promise(res => {
    exec(`powershell "Get-Tpm | Select-Object -ExpandProperty TpmReady"`, (err, out) => {
      if (out && out.includes('True')) {
        res({ state: 'enabled', value: 'Enabled' });
      } else {
        res({ state: 'disabled', value: 'Disabled' });
      }
    });
  });

  // BIOS Mode
  results.bios = await new Promise(res => {
    exec(`powershell "$env:firmware_type"`, (err, out) => {
      if (out && out.includes('UEFI')) {
        res({ state: 'normal', value: 'UEFI' });
      } else {
        res({ state: 'normal', value: 'Legacy' });
      }
    });
  });

  // Windows Version
  results.windows = await new Promise(res => {
    exec(`powershell "(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + (Get-CimInstance Win32_OperatingSystem).Version"`, (err, out) => {
      res({ state: 'normal', value: out.trim() || 'Unknown' });
    });
  });

  // CPU
  results.cpu = await new Promise(res => {
    exec(`powershell "(Get-CimInstance Win32_Processor).Name + ' (' + (Get-CimInstance Win32_Processor).NumberOfCores + ' cores)'"`, (err, out) => {
      res({ state: 'normal', value: out.trim() || 'Unknown' });
    });
  });

  // GPU
  results.gpu = await new Promise(res => {
    exec(`powershell "Get-CimInstance Win32_VideoController | Select-Object -First 1 -ExpandProperty Name"`, (err, out) => {
      res({ state: 'normal', value: out.trim() || 'Unknown' });
    });
  });

  // RAM
  results.ram = await new Promise(res => {
    exec(`powershell "[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)"`, (err, out) => {
      res({ state: 'normal', value: (out.trim() || '0') + ' GB' });
    });
  });

  return results;
});

// ---------- Defender Remover ----------
ipcMain.handle('run-defender-remover', async () => {
  return new Promise((resolve) => {
    const batPath = path.join(__dirname, 'defender-remover.bat');
    exec(`powershell -Command "Start-Process cmd -ArgumentList '/c ${batPath}' -Verb RunAs"`, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, message: 'Failed to run Defender Remover: ' + err.message });
      } else {
        resolve({ success: true, message: 'Defender Remover executed. Check the command window for details.' });
      }
    });
  });
});

// ---------- Defender Adder ----------
ipcMain.handle('run-defender-adder', async () => {
  return new Promise((resolve) => {
    const batPath = path.join(__dirname, 'defender-adder.bat');
    exec(`powershell -Command "Start-Process cmd -ArgumentList '/c ${batPath}' -Verb RunAs"`, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, message: 'Failed to run Defender Adder: ' + err.message });
      } else {
        resolve({ success: true, message: 'Defender Adder executed. Check the command window for details.' });
      }
    });
  });
});

// ---------- Disable Individual Features ----------
ipcMain.handle('disable-feature', async (event, feature) => {
  return new Promise((resolve) => {
    let command = '';
    
    switch(feature) {
      case 'virus':
        command = 'powershell -Command "Set-MpPreference -DisableRealtimeMonitoring $true"';
        break;
      case 'firewall':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\StandardProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\DomainProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\PublicProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force"';
        break;
      case 'reputation':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Microsoft\\Windows Defender\\Real-Time Protection\' -Name SpyNetReporting -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\Spynet\' -Name SpyNetReporting -Value 0 -Type DWord -Force"';
        break;
      case 'exploit':
        command = 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v DisableExceptionChainValidation /t REG_DWORD /d 1 /f & reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v MitigationOptions /t REG_QWORD /d 0 /f';
        break;
      case 'kernel':
        command = 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard" /v EnableVirtualizationBasedSecurity /t REG_DWORD /d 0 /f & reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity" /v Enabled /t REG_DWORD /d 0 /f';
        break;
      case 'defender-services':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\WinDefend\' -Name Start -Value 4 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\WdNisSvc\' -Name Start -Value 4 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Sense\' -Name Start -Value 4 -Type DWord -Force; Stop-Service WinDefend,WdNisSvc,Sense -Force -ErrorAction SilentlyContinue"';
        break;
      case 'hyperv':
        command = 'powershell -Command "Disable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All -NoRestart"';
        break;
      case 'uac':
        command = 'powershell -Command "Set-ItemProperty -Path HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System -Name EnableLUA -Value 0"';
        break;
      case 'virtualization':
        command = 'powershell -Command "bcdedit /set hypervisorlaunchtype off"';
        break;
      case 'secureboot':
        command = 'powershell -Command "Write-Output \'Secure Boot must be disabled from BIOS/UEFI settings\'"';
        break;
      case 'tpm':
        command = 'powershell -Command "Write-Output \'TPM must be disabled from BIOS/UEFI settings\'"';
        break;
      default:
        resolve({ success: false, message: 'Unknown feature' });
        return;
    }
    
    // Use cmd for reg commands, powershell for others
    const isRegCommand = command.startsWith('reg ');
    const execCommand = isRegCommand 
      ? `powershell -Command "Start-Process cmd -ArgumentList '/c ${command}' -Verb RunAs"`
      : `powershell -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"${command}\\"' -Verb RunAs"`;
    
    exec(execCommand, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, message: 'Failed to disable feature: ' + err.message });
      } else {
        resolve({ success: true, message: `${feature} disable command executed with administrator privileges.` });
      }
    });
  });
});

// ---------- Enable Individual Features ----------
ipcMain.handle('enable-feature', async (event, feature) => {
  return new Promise((resolve) => {
    let command = '';
    
    switch(feature) {
      case 'firewall':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\StandardProfile\' -Name EnableFirewall -Value 1 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\DomainProfile\' -Name EnableFirewall -Value 1 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\PublicProfile\' -Name EnableFirewall -Value 1 -Type DWord -Force"';
        break;
      case 'reputation':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Microsoft\\Windows Defender\\Real-Time Protection\' -Name SpyNetReporting -Value 2 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\Spynet\' -Name SpyNetReporting -Value 2 -Type DWord -Force"';
        break;
      case 'exploit':
        command = 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v DisableExceptionChainValidation /f & reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v MitigationOptions /f';
        break;
      case 'kernel':
        command = 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard" /v EnableVirtualizationBasedSecurity /t REG_DWORD /d 1 /f & reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity" /v Enabled /t REG_DWORD /d 1 /f';
        break;
      case 'defender-services':
        command = 'powershell -Command "Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\WinDefend\' -Name Start -Value 2 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\WdNisSvc\' -Name Start -Value 3 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Sense\' -Name Start -Value 3 -Type DWord -Force; Start-Service WinDefend,WdNisSvc,Sense -ErrorAction SilentlyContinue"';
        break;
      case 'hyperv':
        command = 'powershell -Command "Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All -NoRestart"';
        break;
      case 'uac':
        command = 'powershell -Command "Set-ItemProperty -Path HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System -Name EnableLUA -Value 1"';
        break;
      case 'virtualization':
        command = 'powershell -Command "bcdedit /set hypervisorlaunchtype auto"';
        break;
      case 'secureboot':
        command = 'powershell -Command "Write-Output \'Secure Boot must be enabled from BIOS/UEFI settings\'"';
        break;
      case 'tpm':
        command = 'powershell -Command "Write-Output \'TPM must be enabled from BIOS/UEFI settings\'"';
        break;
      default:
        resolve({ success: false, message: 'Unknown feature' });
        return;
    }
    
    // Use cmd for reg commands, powershell for others
    const isRegCommand = command.startsWith('reg ');
    const execCommand = isRegCommand 
      ? `powershell -Command "Start-Process cmd -ArgumentList '/c ${command}' -Verb RunAs"`
      : `powershell -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"${command}\\"' -Verb RunAs"`;
    
    exec(execCommand, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, message: 'Failed to enable feature: ' + err.message });
      } else {
        resolve({ success: true, message: `${feature} enable command executed with administrator privileges.` });
      }
    });
  });
});

// ---------- Auto Fixer Tool ----------
ipcMain.handle('run-auto-fixer', async () => {
  let log = '';
  let allSuccess = true;

  // Features to disable: firewall, reputation, exploit, hyperv, uac
  // Feature to enable: virtualization
  
  const featuresToDisable = [
    { name: 'Firewall', command: 'Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\StandardProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\DomainProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\PublicProfile\' -Name EnableFirewall -Value 0 -Type DWord -Force' },
    { name: 'Reputation-based Protection', command: 'Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Microsoft\\Windows Defender\\Real-Time Protection\' -Name SpyNetReporting -Value 0 -Type DWord -Force; Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\Spynet\' -Name SpyNetReporting -Value 0 -Type DWord -Force' },
    { name: 'Exploit Protection', command: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v DisableExceptionChainValidation /t REG_DWORD /d 1 /f & reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v MitigationOptions /t REG_QWORD /d 0 /f' },
    { name: 'Hyper-V', command: 'Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Virtualization\' -Name Enabled -Value 0 -Type DWord -Force; Disable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All -NoRestart -ErrorAction SilentlyContinue' },
    { name: 'UAC', command: 'Set-ItemProperty -Path \'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System\' -Name EnableLUA -Value 0 -Type DWord -Force' }
  ];

  const featuresToEnable = [
    { name: 'Virtualization', command: 'bcdedit /set hypervisorlaunchtype auto' }
  ];

  log += '🔧 Disabling features...\n\n';

  // Disable features
  for (const feature of featuresToDisable) {
    log += `Disabling ${feature.name}...\n`;
    const result = await new Promise((resolve) => {
      exec(`powershell -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"${feature.command}\\"' -Verb RunAs -Wait"`, (err) => {
        if (err) {
          resolve({ success: false });
        } else {
          resolve({ success: true });
        }
      });
    });
    
    if (result.success) {
      log += `✅ ${feature.name} disabled\n`;
    } else {
      log += `⚠️ ${feature.name} may require manual intervention\n`;
      allSuccess = false;
    }
    log += '\n';
  }

  log += '🔧 Enabling features...\n\n';

  // Enable features
  for (const feature of featuresToEnable) {
    log += `Enabling ${feature.name}...\n`;
    const result = await new Promise((resolve) => {
      exec(`powershell -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"${feature.command}\\"' -Verb RunAs -Wait"`, (err) => {
        if (err) {
          resolve({ success: false });
        } else {
          resolve({ success: true });
        }
      });
    });
    
    if (result.success) {
      log += `✅ ${feature.name} enabled\n`;
    } else {
      log += `⚠️ ${feature.name} may require manual intervention\n`;
      allSuccess = false;
    }
    log += '\n';
  }

  return { success: allSuccess, log: log };
});
