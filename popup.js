document.addEventListener('DOMContentLoaded', () => {
  const SETTINGS_DEFAULTS = Object.freeze({
    interval: 60,
    breakDuration: 1
  });

  const SETTINGS_BOUNDS = Object.freeze({
    interval: { min: 1, max: 240 }, // minutes
    breakDuration: { min: 1, max: 60 } // minutes
  });

  const activeToggle = document.getElementById('activeToggle');
  const statusText = document.getElementById('statusText');
  const intervalSelect = document.getElementById('interval');
  const customIntervalContainer = document.getElementById('customIntervalContainer');
  const customIntervalInput = document.getElementById('customInterval');
  const breakDurationInput = document.getElementById('breakDuration');
  const modeRadios = document.getElementsByName('mode');
  const saveBtn = document.getElementById('saveBtn');
  const saveFeedback = document.getElementById('saveFeedback');
  const testBtn = document.getElementById('testBtn');
  const countdownEl = document.getElementById('countdown');
  const countdownLabel = document.querySelector('.countdown-label');

  let countdownIntervalId;

  // Load saved settings
  chrome.storage.local.get(['isActive', 'interval', 'breakDuration', 'mode'], (result) => {
    // Defaults
    const isActive = result.isActive !== false; // Default true
    const interval = normalizeInteger(result.interval, SETTINGS_BOUNDS.interval.min, SETTINGS_BOUNDS.interval.max) ?? SETTINGS_DEFAULTS.interval;
    const breakDuration = normalizeInteger(result.breakDuration, SETTINGS_BOUNDS.breakDuration.min, SETTINGS_BOUNDS.breakDuration.max) ?? SETTINGS_DEFAULTS.breakDuration;
    const mode = result.mode === 'text' ? 'text' : 'voice';

    // Apply to UI
    activeToggle.checked = isActive;
    updateStatusText(isActive);
    breakDurationInput.value = breakDuration;

    // Check if interval is a preset
    const presetValues = [15, 30, 45, 60];
    if (presetValues.includes(interval)) {
      intervalSelect.value = interval;
      customIntervalContainer.classList.add('hidden');
    } else {
      intervalSelect.value = 'custom';
      customIntervalContainer.classList.remove('hidden');
      customIntervalInput.value = interval;
    }

    for (const radio of modeRadios) {
      if (radio.value === mode) {
        radio.checked = true;
      }
    }

    // Start countdown
    updateCountdown();
    countdownIntervalId = setInterval(updateCountdown, 1000);
  });

  // Event Listeners

  activeToggle.addEventListener('change', () => {
    const isActive = activeToggle.checked;
    updateStatusText(isActive);
    chrome.storage.local.set({ isActive: isActive }, () => {
      chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS' });
      setTimeout(updateCountdown, 500);
    });
  });

  intervalSelect.addEventListener('change', () => {
    if (intervalSelect.value === 'custom') {
      customIntervalContainer.classList.remove('hidden');
      customIntervalInput.focus();
    } else {
      customIntervalContainer.classList.add('hidden');
    }
  });

  saveBtn.addEventListener('click', () => {
    // Get current values
    let interval = intervalSelect.value;
    if (interval === 'custom') {
      const customVal = normalizeInteger(customIntervalInput.value, SETTINGS_BOUNDS.interval.min, SETTINGS_BOUNDS.interval.max);
      if (customVal === null) {
        showFeedback('Invalid interval', 'error');
        return;
      }
      interval = customVal;
    } else {
      interval = normalizeInteger(interval, SETTINGS_BOUNDS.interval.min, SETTINGS_BOUNDS.interval.max);
      if (interval === null) {
        showFeedback('Invalid interval', 'error');
        return;
      }
    }

    const breakDuration = normalizeInteger(breakDurationInput.value, SETTINGS_BOUNDS.breakDuration.min, SETTINGS_BOUNDS.breakDuration.max);
    if (breakDuration === null) {
      showFeedback('Invalid break duration', 'error');
      return;
    }

    let mode = 'voice';
    for (const radio of modeRadios) {
      if (radio.checked) {
        mode = radio.value;
        break;
      }
    }
    mode = mode === 'text' ? 'text' : 'voice';

    // Save to storage
    chrome.storage.local.set({
      interval: interval,
      breakDuration: breakDuration,
      mode: mode
    }, () => {
      // Notify background
      chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS' });

      // Show feedback
      showFeedback('Saved! ✓');

      // Update countdown
      setTimeout(updateCountdown, 500);
    });
  });

  testBtn.addEventListener('click', () => {
    let mode = 'voice';
    for (const radio of modeRadios) {
      if (radio.checked) {
        mode = radio.value;
        break;
      }
    }
    mode = mode === 'text' ? 'text' : 'voice';
    chrome.runtime.sendMessage({ type: 'TEST_REMINDER', mode: mode });
  });

  function updateStatusText(isActive) {
    statusText.textContent = isActive ? 'Active' : 'Paused';
    statusText.style.color = isActive ? '#4ade80' : '#94a3b8';
  }

  function showFeedback(message = 'Saved! ✓', type = 'success') {
    saveFeedback.style.color = type === 'error' ? '#fb7185' : '#4ade80';
    saveFeedback.textContent = message;
    saveFeedback.classList.remove('hidden');
    setTimeout(() => {
      saveFeedback.classList.add('hidden');
    }, 2000);
  }

  function normalizeInteger(value, min, max) {
    if (value === undefined || value === null) {
      return null;
    }

    const str = String(value).trim();
    if (!/^\d+$/.test(str)) {
      return null;
    }

    const parsed = Number.parseInt(str, 10);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      return null;
    }

    return parsed;
  }

  function updateCountdown() {
    chrome.alarms.get('standup-reminder', (alarm) => {
      chrome.storage.local.get(['currentState'], (result) => {
        const currentState = result.currentState || 'SITTING';

        if (!alarm) {
          countdownEl.textContent = "Paused";
          countdownLabel.textContent = "Timer Paused";
          return;
        }

        // Update label based on state
        if (currentState === 'ON_BREAK') {
          countdownLabel.textContent = "Break ends in:";
          countdownLabel.style.color = '#4ade80'; // Green for break
        } else {
          countdownLabel.textContent = "Next reminder in:";
          countdownLabel.style.color = '#94a3b8'; // Default muted
        }

        const now = Date.now();
        const scheduledTime = alarm.scheduledTime;
        const diff = scheduledTime - now;

        if (diff <= 0) {
          countdownEl.textContent = "00:00";
        } else {
          const minutes = Math.floor(diff / 60000);
          const seconds = Math.floor((diff % 60000) / 1000);

          const minStr = minutes.toString().padStart(2, '0');
          const secStr = seconds.toString().padStart(2, '0');

          countdownEl.textContent = `${minStr}:${secStr}`;
        }
      });
    });
  }
});
