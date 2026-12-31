# Accessibility report

Tested with Playwright in headless Chromium. Keyboard paths include opening the command dialog, searching, entering a section, escaping a sample, selecting source evidence, using graph alternatives and focusing a document section. Motion-sensitive settings, saved theme, multiple form states and narrow widths are represented in the browser suite. The dependency list provides an alternative to manipulating graph nodes. Approval requests include the version and text. Status labels accompany colour.

A separate axe-core 4.10.3 scan at 1440 × 940 with reduced motion used the wcag2a, wcag2aa, wcag21a and wcag21aa tags. The landing page, empty dashboard, new project and settings were scanned in light and dark themes. Overview, Requirements, Interview, Project brief and Project Intelligence were scanned in dark mode. No violations were reported in these 13 states. The audit tool is external to the app.

The scan does not certify compliance. Unscanned states include many open menus, populated long forms and interactive graph arrangements. Screen reader announcements, zoom at 200–400%, forced colours, voice control, touch target usability on real devices and browser-specific focus restoration require manual review. Use [manual verification](manual-verification.md) and record the element, keystroke and browser when reporting a problem.
