# Responsive testing report

Playwright ran the landing, workspace navigation and preflight layout journeys at all seven widths in Chromium. The studio test switched both themes across the full landing width set, checked body width and exercised every sample step at 360 px. The intelligence suite also varied viewport widths. These are CSS pixel sizes in one engine.

| Width | Layout and navigation tests | Light / dark landing captures |
| ---: | --- | --- |
| 360 | Passed, including the narrow retry dialog and sample tour | [Light](screenshots/landing-light-360.png) · [Dark](screenshots/landing-dark-360.png) |
| 390 | Passed, plus an editor and project-list check | [Light](screenshots/mobile.png) · [Dark](screenshots/landing-dark-390.png) |
| 430 | Passed | [Light](screenshots/landing-light-430.png) · [Dark](screenshots/landing-dark-430.png) |
| 768 | Passed | [Light](screenshots/landing-light-768.png) · [Dark](screenshots/landing-dark-768.png) |
| 1024 | Passed | [Light](screenshots/landing-light-1024.png) · [Dark](screenshots/landing-dark-1024.png) |
| 1440 | Passed | [Light](screenshots/landing.png) · [Dark](screenshots/dark.png) |
| 1920 | Passed | [Light](screenshots/landing-light-1920.png) · [Dark](screenshots/landing-dark-1920.png) |

A sidebar transition could briefly push the content past the viewport on a narrow screen. The mobile rule now eliminates that transition. The graph has a fit action, a list alternative and its own pan area. Content may scroll vertically. Individual filters or maps may scroll locally.

This is sampled coverage. Every permutation of device, view, language, theme and text length was not checked. Verify the on-screen keyboard, landscape rotation, pinch zoom, iOS Safari and Android Chrome on physical devices before a public release.
