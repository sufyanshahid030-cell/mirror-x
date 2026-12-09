# MIRROR X — Phase 1 Foundation

**Meet the other version of you.**

MIRROR X is an Android + Web responsive, local-first prototype built with React, TypeScript and Vite. It is designed to be free to run and does not require an API key, account, paid service, or backend for its current prototype features.

## Included in this package

- Responsive futuristic liquid-glass interface
- English / Roman Urdu language toggle
- Local digital twin profile creation
- Multiple twin profiles
- Twin conversation prototype (rule-based demo, not live AI)
- What-if scenario reflection prototype (not a prediction engine)
- Personal milestone timeline
- Shareable twin text card using the device share sheet or clipboard
- Local browser storage and delete-data control
- PWA manifest starter

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local address printed by Vite.

## Create a production web build

```bash
npm run build
```

The static production site is written to `dist/`.

## Android

This phase is a responsive web app / PWA foundation. It can be opened in an Android browser and added to the home screen where supported. It is **not yet a native APK**. Native Android packaging is intentionally deferred until the app is tested and the next phases are implemented.

## Free hosting

The generated `dist/` folder can be deployed to GitHub Pages or another static host. Hosting providers may change their free-tier limits; check current terms before publishing.

## Privacy and AI status

- Profile data is stored in this browser/device using `localStorage`.
- There is no account sync or cloud backup.
- The chat and scenario responses in this prototype are local demo logic, not Gemini or another live AI service.
- Do not enter sensitive personal information.
- No analytics, ads, payments, subscriptions, or paid API calls are included.

## Project structure

```text
mirror-x/
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── public/
│   └── manifest.webmanifest
└── src/
    ├── App.tsx
    ├── main.tsx
    └── styles.css
```

## Next phases

1. Test the foundation on Android and desktop browsers.
2. Add robust offline caching and accessibility refinements.
3. Design a secure optional AI connection without embedding a shared API key.
4. Implement scenario history, twin comparison, and exportable visual cards.
5. Evaluate native Android packaging after the web app is stable.
