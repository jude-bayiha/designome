# Native application validation

Use this protocol when the destination product renders through a native runtime,
including React Native, Expo, Flutter, SwiftUI, UIKit, Jetpack Compose, or Android
Views. A browser build may accelerate implementation, but it never proves the
native result.

## Capability-driven inspection

Do not require a named agent product. Inspect the host and select the strongest
authorized facility already available:

1. a host-integrated device facility that can show and control a simulator,
   emulator, or physical device;
2. the project's configured Maestro, Detox, or Appium harness;
3. platform automation exposed by the authorized host;
4. no native facility, recorded as `target-validation-required`.

The selected facility must be able to launch or open the application, perform
tap and text actions, capture the visible screen, and expose an accessibility or
semantic tree. Record unavailable capabilities instead of replacing them with a
browser assertion. Never install a driver, SDK, emulator, or application without
authorization.

Run `scripts/discover-native-targets.mjs` when shell discovery is useful. It
reports common Android and iOS tooling without changing the host. Host-integrated
facilities that are not visible from the shell are recorded directly in the
ledger with their actual capabilities.

## Required evidence loop

Create `.designome/native-validation.json` before claiming that a native screen
or flow is complete. Use schema version `1.0.0`.

1. Declare every target platform in scope. A platform is `android` or `ios`.
2. Record capability discovery and the selected facility. The reason must
   explain why it is the strongest authorized path available.
3. Record each opened target: platform, emulator/simulator/physical kind, OS,
   viewport in physical pixels, density or scale, font scale, navigation mode,
   screen-reader state, and supported automation capabilities.
4. Install or open the actual native application. A web URL, responsive browser
   viewport, screenshot mockup, static export, unit test, or successful bundle
   is not an opened native target.
5. Replay every scoped screen, flow, and state on every scoped platform. Capture
   a PNG after the asserted state and an accessibility-tree artifact. Record the
   exact actions and assertions, including observable focus or announcement
   behavior.
6. Exercise the declared matrix: supported themes and orientations, ordinary
   and enlarged text, reduced motion, and software-keyboard states. Test gesture
   and three-button navigation on Android when both are supported. Test at least
   one screen-reader path when the facility exposes one.
7. Fix defects in the same implementation, reopen the native application, and
   recapture the affected scenarios. Browser-only rerenders do not close native
   findings.

Use `target-validation-required` when no native target is available. This is an
honest, structurally valid record, but it leaves the quality gate incomplete.
Use `repair-required` while an observed native defect remains actionable. Use
`complete` only when the declared native matrix and all scoped screens, flows,
states, and platforms have passed.

## Ledger shape

```json
{
  "schemaVersion": "1.0.0",
  "status": "complete",
  "framework": "React Native + Expo",
  "platforms": ["android"],
  "capabilityDiscovery": {
    "selectedFacility": "host-device",
    "reason": "The host facility controls and inspects an Android emulator.",
    "artifact": {
      "path": "evidence/native-capabilities.json",
      "sha256": "<sha256>"
    }
  },
  "matrix": {
    "themes": ["light", "dark"],
    "orientations": ["portrait"],
    "fontScales": [1, 1.3],
    "reducedMotion": [false, true],
    "softwareKeyboard": [false, true],
    "screenReader": true
  },
  "targets": [
    {
      "id": "android.pixel-api-36",
      "platform": "android",
      "kind": "emulator",
      "name": "Pixel API 36",
      "osVersion": "36",
      "resolution": { "width": 1080, "height": 2400 },
      "density": 420,
      "fontScale": 1,
      "navigationMode": "gesture",
      "screenReader": "TalkBack",
      "facility": "host-device",
      "capabilities": ["launch", "tap", "type", "screenshot", "accessibility-tree", "relaunch"]
    }
  ],
  "scenarios": [
    {
      "id": "native.catalogue.search",
      "targetRef": "android.pixel-api-36",
      "screen": "catalogue",
      "flowRefs": ["find a course"],
      "state": "filtered",
      "theme": "light",
      "orientation": "portrait",
      "fontScale": 1,
      "reducedMotion": false,
      "softwareKeyboard": true,
      "screenReader": false,
      "actions": ["open catalogue", "focus search", "type algebra"],
      "assertions": ["keyboard does not cover results", "filter result is announced"],
      "screenshot": {
        "path": "evidence/native/catalogue-search.png",
        "sha256": "<sha256>"
      },
      "accessibilityTree": {
        "path": "evidence/native/catalogue-search.a11y.json",
        "sha256": "<sha256>"
      },
      "result": "passed",
      "limitations": []
    }
  ],
  "limitations": ["Physical-device touch feel was not assessed."]
}
```

An emulator or simulator proves native rendering and most interaction behavior.
It does not prove physical touch feel, thermal behavior, camera quality, haptics,
radio interruptions, or hardware-specific safe areas. Preserve those limits and
use a physical target before making claims about them.
