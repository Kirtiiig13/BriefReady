# Motion design

| Area | Motion and meaning | Implementation |
| --- | --- | --- |
| Landing | Message tags arrive, the folder lifts, a sheet slides into view and a scan reveals its labelled rows. Pointer tilt changes depth. Select a fragment or row to see the reasoning. | PreflightArt.tsx. GSAP owns the reveal timeline, using a scoped context. Motion controls the outer response to pointer position. DOM, CSS and SVG keep the text selectable by assistive technology. |
| Scrolling | Conversation and workflow reveals follow the reader. Normal scroll and section links remain available. | Landing.tsx, Showcase.tsx and ScrollTrigger |
| Cursor | A dot follows the mouse. The ring trails on a spring with stiffness 570, damping 31 and mass 0.43. It responds to controls and draggable elements. Text entry and dialogs keep native behaviour. | animations/Cursor.tsx. Effects release listeners on unmount, blur and pointer exit. |
| Actions | Primary buttons lean towards the pointer and give press feedback. Menus, dialogs and view changes direct attention to current content. | UI.tsx, Motion and CSS |
| Workspace | List entrance, navigation indicator, evidence highlights and progress states disclose the current selection. The current request stays readable. | Projects.tsx, Preflight.tsx, Intelligence.tsx and Interview.tsx |
| Decisions | Timeline selection, interpretation changes and highlighted graph paths show context. A readiness dial follows measured values. Two approvals trigger a lock state. | intelligence and scope views |
| Small screens and motion sensitivity | Compact layouts reduce movement. No custom cursor for reduced motion or coarse pointers. Content, actions, status text and the graph list are available without pointing or animation. | Media queries, useReducedMotion and shared motion configuration |

Keep animation local to its element. Avoid a second library writing to the same transform. A loader indicates pending work and must follow job status. An entrance, magnetic offset or replay must never trigger a network request. Smoothness depends on hardware and graph size. No frame-rate guarantee was measured.
