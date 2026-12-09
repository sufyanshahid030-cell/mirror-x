# MIRROR X

**Meet the other version of you.**

MIRROR X is a mobile-first, responsive digital-twin web app built with React, TypeScript and Vite. The current release combines local-first personal tools with optional Google Gemini-powered features. Google sign-in is required by the current hosted build; personal profile data remains stored in the browser on the device.

## Features

- **Digital Twin:** create and manage local twin profiles, chat with the twin demo, explore what-if reflections, view milestones and share a text card.
- **Long-Term Memory:** add, review, delete and export user-approved memory notes. Selected recent notes can be included as context in Gemini requests.
- **AI Translation:** translate between supported languages including English, Roman Urdu, Urdu, Punjabi, Arabic, Hindi, French, German, Spanish, Chinese, Japanese and Turkish.
- **AI Coding Assistant:** generate, explain, debug and review code in common programming languages. It does not execute code.
- **Personal Life Manager:** manage tasks, priorities, due dates, goals, quick notes and a manual habit checklist.
- **Voice Chat:** browser speech recognition and speech playback around Gemini text replies, with sentence streaming, stop/resume, interruption, a short voice conversation context and an optional foreground “Hey MIRROR X” wake phrase. Wake phrase listening works only while the app is open and visible; it is not always-on or background listening. Users choose a female or male assistant persona; actual speech voice availability depends on the browser and device. This is not Gemini Live.
- **App Control shortcuts:** open WhatsApp with a prepared message draft and launch supported app/web shortcuts. MIRROR X does not send WhatsApp messages automatically and does not control other apps in the background.

## Free-use and privacy notes

- Gemini features require the user to provide their own Google Gemini API key and remain subject to Google's current free-tier quotas and terms. There is no paid-provider fallback or unlimited-use promise.
- The Gemini key is held in browser `sessionStorage`; it is not a secure server-side secret. Use this only on a trusted personal device and clear the browser session when finished.
- App profile, memory, tasks, goals, habits, notes and text chat history are stored locally in the browser on that device. There is no cross-device account sync. Full profile backup can be exported manually; chat export is separate.
- Avoid storing passwords, payment details or other highly sensitive information.
- No app feature can bypass Google's quotas or Android permissions.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

The static build is written to `dist/`.

## Hosting and Android

The app is hosted as a static site on GitHub Pages and can be opened in an Android browser. Use the browser's **Add to Home screen** option where available.

The repository now includes a Capacitor Android wrapper and a GitHub Actions workflow that builds an installable **debug APK**. On each push to `main`, open the Actions tab, select **Build MIRROR X Android APK**, and download the `MIRROR-X-Android-APK` artifact when the run succeeds. The APK is currently a debug build for personal testing, not a Play Store release. Android app-control, background reminders and native integrations still need separate implementation and permissions. Google sign-in inside Android WebView must be tested on a real device; Google may block embedded user agents, in which case a native Firebase Google sign-in integration will be needed.

## Project structure

```text
mirror-x/
├── index.html
├── package.json
├── public/
│   └── manifest.webmanifest
└── src/
    ├── App.tsx
    ├── gemini.ts
    ├── main.tsx
    └── styles.css
```

## Build validation

GitHub Actions runs the TypeScript/Vite production build and deploys the site when changes are pushed to the main branch. A separate `Build MIRROR X Android APK` workflow generates the Capacitor Android project, builds the debug APK and uploads it as a 30-day Actions artifact.
