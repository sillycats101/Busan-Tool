const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('busanAPI', {
  checkPrograms: () => ipcRenderer.invoke('check-programs'),
  checkSystem: () => ipcRenderer.invoke('check-system'),
  checkGameBar: () => ipcRenderer.invoke('check-gamebar'),
  checkFullSystem: () => ipcRenderer.invoke('check-full-system'),
  runDefenderRemover: () => ipcRenderer.invoke('run-defender-remover'),
  runDefenderAdder: () => ipcRenderer.invoke('run-defender-adder'),
  disableFeature: (feature) => ipcRenderer.invoke('disable-feature', feature),
  enableFeature: (feature) => ipcRenderer.invoke('enable-feature', feature),
  runAutoFixer: () => ipcRenderer.invoke('run-auto-fixer')
});
