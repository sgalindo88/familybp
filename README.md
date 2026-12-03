# FamilyBP

An installable web app to track the blood pressure of several adults on one device.
All data stays on the device. FamilyBP is for tracking only and does not diagnose.

## Develop

```sh
npm install
npm run dev        # local server
npm test           # unit tests
npm run e2e        # browser test (first: npx playwright install chromium)
npm run build      # type check and production build
```

Netlify builds from `netlify.toml`. Thresholds live in `src/domain/classify.ts`.
