
console.log('Support renderer script loaded!');
console.log('busanAPI available:', typeof window.busanAPI);

window.addEventListener('DOMContentLoaded', () => {
  console.log('DOM Content Loaded!');
  
  const startBtn = document.getElementById('startChecker');
  const statusMessage = document.getElementById('statusMessage');
  const defenderRemoverBtn = document.getElementById('defenderRemover');
  const defenderAdderBtn = document.getElementById('defenderAdder');
  const actionStatus = document.getElementById('actionStatus');
  const autoFixerBtn = document.getElementById('autoFixerBtn');
  const autoFixerStatus = document.getElementById('autoFixerStatus');
  let systemCheckCompleted = false;
  
  console.log('Elements found:', {
    startBtn: !!startBtn,
    defenderRemoverBtn: !!defenderRemoverBtn,
    defenderAdderBtn: !!defenderAdderBtn,
    autoFixerBtn: !!autoFixerBtn
  });

  startBtn.onclick = async () => {
    statusMessage.textContent = 'Running system checks...';
    startBtn.disabled = true;
    startBtn.textContent = 'CHECKING...';

    try {
      const results = await window.busanAPI.checkFullSystem();
      
      updateCheck('check-virus', results.virus);
      updateCheck('check-firewall', results.firewall);
      updateCheck('check-reputation', results.reputation);
      updateCheck('check-exploit', results.exploit);
      updateCheck('check-kernel', results.kernel);
      updateCheck('check-defender', results.defender);
      updateCheck('check-hyperv', results.hyperv);
      updateCheck('check-uac', results.uac);
      updateCheck('check-virt', results.virtualization);
      updateCheck('check-secureboot', results.secureBoot);
      updateCheck('check-tpm', results.tpm);
      updateCheck('check-bios', results.bios);
      updateCheck('check-windows', results.windows);
      updateCheck('check-cpu', results.cpu);
      updateCheck('check-gpu', results.gpu);
      updateCheck('check-ram', results.ram);

      statusMessage.textContent = 'System check completed';
      startBtn.textContent = 'CHECK COMPLETE';
      systemCheckCompleted = true;
      
      setTimeout(() => {
        startBtn.disabled = false;
        startBtn.textContent = 'START CHECKER';
      }, 2000);
    } catch (error) {
      statusMessage.textContent = 'Error: ' + error.message;
      startBtn.disabled = false;
      startBtn.textContent = 'START CHECKER';
    }
  };

  defenderRemoverBtn.onclick = async () => {
    actionStatus.textContent = 'Running Defender Remover as Administrator...';
    defenderRemoverBtn.disabled = true;
    
    try {
      const result = await window.busanAPI.runDefenderRemover();
      actionStatus.textContent = result.message;
    } catch (error) {
      actionStatus.textContent = 'Error: ' + error.message;
    }
    
    setTimeout(() => {
      defenderRemoverBtn.disabled = false;
    }, 3000);
  };

  defenderAdderBtn.onclick = async () => {
    actionStatus.textContent = 'Running Defender Adder as Administrator...';
    defenderAdderBtn.disabled = true;
    
    try {
      const result = await window.busanAPI.runDefenderAdder();
      actionStatus.textContent = result.message;
    } catch (error) {
      actionStatus.textContent = 'Error: ' + error.message;
    }
    
    setTimeout(() => {
      defenderAdderBtn.disabled = false;
    }, 3000);
  };

  document.querySelectorAll('.action-btn[data-feature]').forEach(btn => {
    btn.onclick = async () => {
      const feature = btn.dataset.feature;
      const action = btn.dataset.action;
      btn.disabled = true;
      
      actionStatus.textContent = (action === 'enable' ? 'Enabling ' : 'Disabling ') + feature + '...';
      
      try {
        const result = action === 'enable' 
          ? await window.busanAPI.enableFeature(feature)
          : await window.busanAPI.disableFeature(feature);
        
        actionStatus.textContent = result.message;
      } catch (error) {
        actionStatus.textContent = 'Error: ' + error.message;
      }
      
      setTimeout(() => {
        btn.disabled = false;
      }, 2000);
    };
  });

  const disableBoxes = document.querySelectorAll('.disable-btn');
  disableBoxes.forEach(box => {
    box.onclick = async () => {
      const feature = box.dataset.feature;
      box.classList.add('active');
      box.disabled = true;
      
      actionStatus.textContent = 'Disabling ' + box.textContent + '...';
      
      try {
        const result = await window.busanAPI.disableFeature(feature);
        actionStatus.textContent = result.message;
      } catch (error) {
        actionStatus.textContent = 'Error: ' + error.message;
        box.classList.remove('active');
      }
      
      setTimeout(() => {
        box.disabled = false;
      }, 2000);
    };
  });

  const enableBoxes = document.querySelectorAll('.enable-btn');
  enableBoxes.forEach(box => {
    box.onclick = async () => {
      const feature = box.dataset.feature;
      box.classList.add('active');
      box.disabled = true;
      
      actionStatus.textContent = 'Enabling ' + feature + '...';
      
      try {
        const result = await window.busanAPI.enableFeature(feature);
        actionStatus.textContent = result.message;
        
        const disableBtn = document.querySelector('.disable-btn[data-feature="' + feature + '"]');
        if (disableBtn) disableBtn.classList.remove('active');
      } catch (error) {
        actionStatus.textContent = 'Error: ' + error.message;
        box.classList.remove('active');
      }
      
      setTimeout(() => {
        box.disabled = false;
        box.classList.remove('active');
      }, 2000);
    };
  });

  autoFixerBtn.onclick = async () => {
    if (!systemCheckCompleted) {
      autoFixerStatus.textContent = 'Please run the System Checker first!\n\nClick START CHECKER in the left panel before using Auto Fixer.';
      return;
    }

    autoFixerBtn.disabled = true;
    autoFixerBtn.textContent = 'FIXING...';
    autoFixerStatus.textContent = 'Starting Auto Fixer...\n\n';

    try {
      const result = await window.busanAPI.runAutoFixer();
      
      autoFixerStatus.textContent += result.log;
      
      if (result.success) {
        autoFixerStatus.textContent += '\n\nAuto Fixer completed!\n\nThis should fix most problems but not all of them.';
      } else {
        autoFixerStatus.textContent += '\n\nSome operations may have failed. Check the messages above.';
      }
    } catch (error) {
      autoFixerStatus.textContent += '\n\nError: ' + error.message;
    }

    autoFixerBtn.textContent = 'RUN AUTO FIXER';
    autoFixerBtn.disabled = false;
  };

  function updateCheck(id, data) {
    const element = document.getElementById(id);
    if (!element) return;
    
    const statusSpan = element.querySelector('.status');
    if (!statusSpan) return;
    
    let statusText = data.value;
    if (data.state === 'disabled') {
      statusText += ' X';
    } else if (data.state === 'enabled') {
      statusText += ' OK';
    } else if (data.state === 'warning') {
      statusText += ' !';
    }
    
    statusSpan.textContent = statusText;
  }
});
