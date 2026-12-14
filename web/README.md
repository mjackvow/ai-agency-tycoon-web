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

## Empire edition

- Six chapters with 145 objectives: bedroom (15), garage (20), city office (25), data center (25), desert campus (30), national headquarters (30). Endless contracts and global expansion follow.
- First person, third person and Tycoon View (V). The Company menu opens travel, the weekly economy, legacy companies, audio and camera sensitivity.
- Use Chapter Travel if the destination is across the city/campus boundary; gate interactions and prerequisites still apply.
- Cash, orders, payroll, electricity, cooling and resilience are simulated. Cyber Strike practice is separate from business incidents. The web game makes no purchases and uses no live client data.
- Save slots are browser-local; the previous web save is migrated into the first slot when present. Legacy careers keep the original company available. Unreal saves do not transfer.
- The shipped web art is optimized, stylized 3D. The two bundled GLBs can be reproduced with the Blender export recipe in `src/world/export-blender.py`; the rest use runtime geometry and textures. The web build does not package the native offline games.
