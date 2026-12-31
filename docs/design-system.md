# Design system

The central visual is a project folder. Fragments of a conversation move into a sheet whose rows explain certainty. The app repeats this distinction in the evidence viewer, proposed changes, and final document. Leave room around the most important decision and keep context within reach.

| Token or treatment | Use |
| --- | --- |
| Ink #111127 and warm background #F8F8F5 | Reading and navigation |
| Electric indigo #6147F5 and deep indigo #3823A5 | Actions, selected views, focus and the continuation panel |
| Lavender #EAE6FF | Secondary selection, light surfaces and milestones |
| Lime #D6FF62 | Primary action on dark backgrounds and highlighted evidence. Use dark text |
| Coral #FF675F | Attention accent. Use a deeper danger text colour on pale surfaces |
| Space Grotesk, Inter and JetBrains Mono | Headings, reading and compact version or progress labels respectively |

Use semantic variables from `frontend/src/styles/base.css`. The dark theme maps surfaces and ink independently. Match `studio.css` for layout, responsive rules and interaction states. Fonts are installed through Fontsource. Avoid remote calls to load typography. Space is generous on overview surfaces and compact in decision lists. Use flexible columns and content wrapping. A long client phrase should remain readable.

Use shared actions, modal, status and theme components in `components/UI.tsx` and `WorkspaceUI.tsx`. Use text alongside icons and colour. Pair transient notifications with a changed row, saved state or version. Separate irreversible actions from navigation. Failed and outdated jobs remain visibly distinct from successful results. Never fill an empty state with invented client work.

Use the [screenshots](screenshots/) as state examples. Recheck both themes, keyboard access and the narrowest viewport after changing shared styles.
