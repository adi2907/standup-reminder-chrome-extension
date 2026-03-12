# Standup Reminder Chrome Extension

Standup Reminder is a lightweight Chrome extension that helps users take periodic movement breaks.

- Voice reminder mode powered by Chrome TTS
- Optional text notification mode
- Configurable reminder and break intervals
- One-click pause/resume
- Test trigger for reminders

## Features

- Stand/ sit reminder loop using Chrome alarms
- Reminder interval presets (15, 30, 45, 60 minutes) and custom interval support
- Break duration configuration
- Native notification mode for reliable delivery
- Input validation with strict integer checks and bounds

## Permissions

This extension requests only:

- `alarms`
- `storage`
- `tts`
- `notifications`

## Install and Run

1. Clone this repo.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the project folder.

## Usage

- Open the extension popup.
- Choose whether reminders are active.
- Set reminder interval and break duration.
- Pick `Voice` or `Text`.
- Save settings and optionally tap **Test** to verify.

## Project Structure

- `manifest.json` - extension manifest
- `background.js` - alarm scheduling and reminder triggering
- `popup.html` / `popup.js` / `popup.css` - popup UI
- `info.html` / `info.css` - static feature page
- `images/`, `icons/` - assets used by the extension

## Development Notes

- Settings are stored using `chrome.storage.local`.
- Values are normalized and validated before saving.
- Text mode and notification behavior are intentionally minimal and permission-scoped.

## Notes

- This repository intentionally omits any icon binaries from docs and package-level documentation.
