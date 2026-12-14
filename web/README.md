# AI Agency Tycoon: browser edition

A separate Three.js game derived from the Unreal campaign data. From the repository root:

```sh
npm ci --prefix web
npm run test --prefix web
npm run dev --prefix web
npm run build --prefix web
```

- **Mouse and keyboard:** WASD, mouse drag or optional pointer lock, E to interact. Press C for Cyber Strike.
- **Touch:** use the left movement controls, drag to look, and tap the contextual action.
- **Progress:** twelve objectives, both workspace doors, the deployment timer, and rewards use this browser’s local save. Unreal saves do not transfer.
- **Cyber Strike:** separate training arena with three fictional waves. No real purchases, real rewards, network operations, or account login.
- **Build:** Vercel serves the static output under `web/dist`. The Unreal source remains available for later packaged offline games; this web version is not an APK or iOS package. The procedural assets do not depend on external services.

For the local browser smoke test, build the game and run `node browser-smoke.mjs` from this directory, optionally setting `TEST_URL` and `TEST_SCREENSHOT_DIR`.
