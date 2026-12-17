# AI Agency Tycoon: iPhone test app

This is a separate Capacitor iOS app, not an Android APK, an Unreal build or the live Vercel site. It packages the full Empire Edition campaign and assets from the root web project. It is designed to cold-launch without a connection. Safari saves are separate from app saves.

## Build on macOS

From the repository root, using Node 24 and Xcode:

```sh
npm ci --prefix web
npm ci --prefix mobile/ios
npm run sync --prefix mobile/ios
open mobile/ios/ios/App/App.xcodeproj
```

Select the App target and choose your team under Signing & Capabilities; change the bundle identifier if your team needs its own. Connect the iPhone 11, trust the Mac, enable Developer Mode when prompted, then select the iPhone in Xcode and click Run. Use your Apple account directly in Xcode. For phone-only distribution, use an authorized Apple Developer team and TestFlight instead. No certificates or credentials are included here.

## iPhone test

1. Install and open the signed build. Play through salvage and one workbench objective.
2. Force-close it. Enable Airplane Mode and turn off Wi-Fi if it stayed on. Cold-launch, open the game, and confirm the 3D scene and save load. Check the workbench and Cyber Strike load offline too.
3. Test touch look, movement, menus and save slots in portrait and landscape. Record the app build number, iOS version, reproduction steps and any screenshot for bugs.

Unsigned CI builds are for inspection or trusted personal signing. They cannot install from Files or Safari.
