const ALARM_NAME = 'standup-reminder';
const SETTINGS_DEFAULTS = Object.freeze({
    interval: 60,
    breakDuration: 1,
    mode: 'voice',
    currentState: 'SITTING'
});
const SETTINGS_BOUNDS = Object.freeze({
    interval: { min: 1, max: 240 }, // minutes
    breakDuration: { min: 1, max: 60 } // minutes
});

const MESSAGES = [
    "Time to stand up and stretch!",
    "Your back will thank you. Stand up now.",
    "Take a break. Stand up and move around.",
    "Sitting is the new smoking. Stand up!",
    "Refresh your mind and body. Stand up.",
    "It's time for a quick stand-up break.",
    "Don't be a statue. Move your body!",
    "Health check! Time to stand up.",
    "Stretch your legs. Stand up now.",
    "A standing break makes you more productive.",
    "Stand up, take a deep breath, and stretch.",
    "Your posture matters. Stand up and reset.",
    "Time to get the blood flowing. Stand up!",
    "Break the sedentary cycle. Stand up now.",
    "You've been sitting too long. Up you go!",
    "Stand up for your health!",
    "Motion is lotion. Time to move.",
    "Reset your focus. Stand up for a minute.",
    "Do your body a favor. Stand up.",
    "Stand up now. You'll feel better!"
];

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.local.get(['isActive', 'interval', 'breakDuration', 'mode', 'currentState'], (result) => {
        if (result.isActive === undefined) {
            chrome.storage.local.set({
                isActive: true,
                interval: SETTINGS_DEFAULTS.interval,
                breakDuration: SETTINGS_DEFAULTS.breakDuration,
                mode: SETTINGS_DEFAULTS.mode,
                currentState: SETTINGS_DEFAULTS.currentState // SITTING or ON_BREAK
            });
        }
        setupAlarm();
    });
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'UPDATE_SETTINGS') {
        // Reset state to SITTING when settings change to avoid confusion
        chrome.storage.local.set({ currentState: 'SITTING' }, () => {
            setupAlarm();
        });
    } else if (message.type === 'TEST_REMINDER') {
        triggerReminder(true, null, message.mode); // Pass mode from message
    }
});

// Handle alarm trigger
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) {
        handleAlarmTrigger();
    }
});

function setupAlarm() {
    chrome.storage.local.get(['isActive', 'interval', 'breakDuration', 'currentState'], (result) => {
        const isActive = result.isActive !== false;
        const interval = normalizeInterval(result.interval, SETTINGS_DEFAULTS.interval);
        const breakDuration = normalizeBreakDuration(result.breakDuration, SETTINGS_DEFAULTS.breakDuration);
        const currentState = normalizeState(result.currentState);

        if (interval !== result.interval || breakDuration !== result.breakDuration || currentState !== result.currentState) {
            chrome.storage.local.set({
                interval,
                breakDuration,
                currentState
            });
        }

        chrome.alarms.clear(ALARM_NAME, (wasCleared) => {
            if (isActive) {
                const duration = currentState === 'SITTING' ? interval : breakDuration;
                chrome.alarms.create(ALARM_NAME, { periodInMinutes: duration });
                console.log(`Alarm set for ${currentState} phase. Duration: ${duration} mins.`);
            } else {
                console.log('Alarm cleared (paused).');
            }
        });
    });
}

function handleAlarmTrigger() {
    chrome.storage.local.get(['currentState', 'interval', 'breakDuration'], (result) => {
        const currentState = normalizeState(result.currentState);
        const interval = normalizeInterval(result.interval, SETTINGS_DEFAULTS.interval);
        const breakDuration = normalizeBreakDuration(result.breakDuration, SETTINGS_DEFAULTS.breakDuration);

        if (interval !== result.interval || breakDuration !== result.breakDuration || currentState !== result.currentState) {
            chrome.storage.local.set({
                interval,
                breakDuration,
                currentState
            });
        }

        if (currentState === 'SITTING') {
            // Time to stand up!
            triggerReminder(false);
            // Switch to ON_BREAK
            chrome.storage.local.set({ currentState: 'ON_BREAK' });
            // Re-schedule for break duration
            chrome.alarms.create(ALARM_NAME, { delayInMinutes: breakDuration });
        } else {
            // Break is over!
            triggerReminder(false, "Break is over. Time to sit down.");
            // Switch to SITTING
            chrome.storage.local.set({ currentState: 'SITTING' });
            // Re-schedule for sitting interval
            chrome.alarms.create(ALARM_NAME, { delayInMinutes: interval });
        }
    });
}

function triggerReminder(_isTest, customMessage = null, overrideMode = null) {
    chrome.storage.local.get(['mode'], (result) => {
        const mode = normalizeMode(overrideMode || result.mode || SETTINGS_DEFAULTS.mode);
        const message = customMessage || getRandomMessage();

        if (mode === 'voice') {
            speakMessage(message);
        } else {
            showNotification(message);
        }
    });
}

function getRandomMessage() {
    const index = Math.floor(Math.random() * MESSAGES.length);
    return MESSAGES[index];
}

function speakMessage(message) {
    chrome.tts.speak(message, {
        rate: 1.0,
        pitch: 1.0,
        lang: 'en-US'
    });
}

function showNotification(message) {
    // Always show a native notification so reminders are reliable across pages/CSP
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Standup Reminder',
        message: message,
        priority: 2
    });
}

function normalizeInteger(value, min, max) {
    if (value === undefined || value === null) {
        return null;
    }

    const str = String(value).trim();
    if (!/^\d+$/.test(str)) {
        return null;
    }

    value = Number.parseInt(str, 10);
    if (!Number.isInteger(value)) {
        return null;
    }

    if (value < min || value > max) {
        return null;
    }

    return value;
}

function normalizeInterval(value, fallback) {
    const normalized = normalizeInteger(value, SETTINGS_BOUNDS.interval.min, SETTINGS_BOUNDS.interval.max);
    return normalized === null ? fallback : normalized;
}

function normalizeBreakDuration(value, fallback) {
    const normalized = normalizeInteger(value, SETTINGS_BOUNDS.breakDuration.min, SETTINGS_BOUNDS.breakDuration.max);
    return normalized === null ? fallback : normalized;
}

function normalizeState(value) {
    return value === 'ON_BREAK' ? 'ON_BREAK' : 'SITTING';
}

function normalizeMode(value) {
    return value === 'text' ? 'text' : 'voice';
}
