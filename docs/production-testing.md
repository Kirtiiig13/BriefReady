# Step 9 · Verify the public site

Use your **canonical production frontend** throughout. These are acceptance checks to run after deployment. No public result has been recorded. Start with artificial data. Avoid entering personal data or copying headers, private links or provider keys. Keep a private record of the time, browser, build commit, test number, observed result and pass or fail. Stop if private information is exposed.

## First gate after step 7, with AI disabled

From Windows PowerShell 5.1 with Node 24, enter only your public HTTPS frontend origin.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
$site = (Read-Host "Public frontend HTTPS origin").TrimEnd('/')
npm.cmd run smoke:public -- "$site"
```

Expect four HTML pages, connected no-store health JSON and an AI status response, all HTTP 200. Live AI configured should be false at this point. Run the next check only against your own installation where disposable writes are approved. It opens two anonymous sessions and deletes its temporary project on success. Empty workspaces may remain.

```powershell
npm.cmd run smoke:public -- "$site" --write
```

Expect session 204, create 201, owner 200, independent session 404, update and read 200, delete 204. The check inspects secure cookie attributes. If either command fails, share only the printed method, path template, status and sanitised failure. Correct the deployment before enabling AI. Node tests cannot detect browser cookie blocking. Complete tests 1, 2 and 11 in a real browser too.

## Live model gate after step 8

Check your spending limit and grant first. In **Settings → Check AI connection** verify the intended Adaption model. The model list alone does not verify a completion. Use the following fictional request once. For each new provider operation read the consent prompt, check the scope of data being sent and run it once. Reopen saved results to avoid repeat charges. Do not trigger **Run all tools** after running individual tools. If the provider fails, preserve the run history, investigate and use the labelled sample for the presentation until live results pass.

> I need a modern e-commerce website for selling clothes. Customers should browse products, add items to their cart and make online payments. I need an admin panel, delivery tracking and unlimited revisions. The website should be mobile-friendly and completed quickly within a reasonable budget.

## Twelve acceptance tests

Each row passes only if every expected observation holds. Mark unavailable steps **untested**, save the relevant version number privately and use the last column for failures. Example names and decisions below are for a test project only.

| Test and actions | Expected result | On failure |
| --- | --- | --- |
| 1. Open the site signed out. Scroll, toggle theme, open mobile navigation, select **Explore sample project** and advance the walkthrough. | No hosting login. Animation and links work. Sample is labelled and makes no inference request. | Inspect console and Network for blocked assets, CSP errors, unwanted POSTs or protection redirects. Check the Vercel root and build commit. |
| 2. Launch workspace, create **Phase 6 shop**, paste the request above, save. Refresh the project URL, edit its description to **Launch rehearsal**, save and reload. | Same project, description and exact request appear. DevTools shows same-host API requests, a host-only Secure, HttpOnly, SameSite=Strict workspace cookie with Path=/ and no credentials in the page. | Inspect session response status and browser cookie warnings. Compare direct and proxied health. Check origin before changing settings. Do not clear the existing cookie. |
| 3. Select **Analyse request**, consent, then inspect Overview, Requirements and Interview. Select **pay** or the closest payment fact. In this fictional exercise record an 8-week target and INR 80,000 budget when asked. | Saved live provider and model result. Explicit features have exact quotes. “Quickly” and “reasonable” need clarification. Missing details like payment provider do not appear as established facts. Priorities are visible and answers persist. | Record status, elapsed time and request ID. Verify model, grant and run history. Treat a false confirmation or broken evidence reference as a failure even with HTTP 200. |
| 4. In Project Intelligence run Time Machine, Dual Perspective and Ripple Effect one at a time. Inspect a timeline trigger, two interpretations of admin scope and a mapped dependency. In Ripple choose Add a requirement, anchor it to the admin panel and use **Add a multi-vendor seller dashboard.** Leave effort blank. Run and save once. | Each result reopens with evidence. Simulation shows relevant direct or indirect impacts, no invented price or effort, earlier graph and source text unchanged. | Verify the current analysis and graph, check history and provider errors. Retry only a failed action after resolving its cause. |
| 5. Scan HiddenScope, propose product content, propose a client owner in Responsibility Tracker. Generate missing Acceptance Criteria and review one measurable cart test. Run Stress Test and review a scenario. Recalculate and save DealReady. | Owner stays proposed until explicitly agreed. Only reviewed or agreed criteria count. Stress findings remain separate from evidence. Score shows a breakdown and historical snapshot. | Check filters and current analysis. Ensure an item was actually saved and linked. Refresh the assessment after changes. Never force a score by excluding relevant dimensions. |
| 6. Open Project brief, regenerate from evidence, inspect links, edit the overview to **Clothing storefront rehearsal** and save. Export PDF and Markdown. | Revisions are distinct, text reads as a project brief, edits do not confirm requirements. Both downloads open with headings, budget and readable characters. | Check selected revision, response content type and download permissions. Inspect server font errors if PDF fails. HTML in a download indicates routing trouble. |
| 7. In ScopeDNA save initial scope with **Multi-vendor dashboards are excluded**. Edit the draft overview, save a subsequent version with a reason, compare both. | Differences show only intended edits. Initial text remains frozen. Note the latest version number for review. | Confirm a version was saved after the edit. Distinguish brief revision numbers from scope versions. Stop on any mutation of history. |
| 8. In MutualLock approve the latest exact version as **Test Freelancer**. Generate a private link. Revoke it and verify denial. Generate a fresh link. Open in another browser or device, review and approve as **Test Client**. Refresh owner status. | Link uses production frontend, fragment clears, only shared fields appear. Both approvals refer to the same frozen version. It locks. Reusing the consumed link cannot record a second decision. | Check expiry, exact version, revocation and host. An edit or request for changes requires a new review. Never share a review URL in chat. |
| 9. In ScopeShield select the approved baseline. Submit **Add a multi-vendor seller dashboard.** Analyse and inspect the exclusion. Model in Ripple with 16 hours, INR 500/hour, 8 hours/day. Save. Attach the matching simulation to an add change requested by **Test Client** for **Seller self-service**. Save, review, propose, explicitly accept, cancel Apply once, then confirm Apply for this test only. | A scope conflict is traceable. Estimate is INR 8,000 and 2 effort days using supplied inputs. Original simulation remains available. Cancel changes nothing. Confirming creates a new draft for review. The approved baseline remains unchanged. | Check selected baseline, matching simulation, approval state and version. Never apply to compensate for an incorrect classification. |
| 10. Refresh. Reopen after an authorised backend restart or next normal deploy in the same profile. Inspect project, analysis, brief, scope versions, both approvals and change history. | All saved records survive. Public workspace is separate from local SQLite. | Check database identity privately, schema head, canonical host and existing cookie. Stop writes if records unexpectedly disappear. |
| 11. Open a second clean browser profile on the same production domain. Open Projects, then paste the first profile's project page URL without a review token. Return to the first profile. | No private projects visible in the second profile. Direct project API read is denied without exposing data. First profile still has access. | Ensure profiles are independent. If data leaks, close access using bootstrap, disable AI and investigate cookies, caching and ownership immediately. |
| 12. Test desktop 1440 and 1920, tablet 768 and 1024, phones 360, 390 and 430 px. Repeat on physical Android and iPhone when available. Check keyboard, reduced motion, theme, graph list, edit, exports and reviewer actions. | No clipped forms or menus, accidental page scrolling sideways or unreachable controls. Reduced motion keeps all content accessible. | Record width, browser and action. Inspect focus order, zoom and scroll containers. Report emulation separately from real devices. |

Close out by recording any untested flows and errors in [the handover](phase7-handover.md). For a rehearsal without a provider use [the short demo](manual-verification.md). For a failure use [troubleshooting](troubleshooting.md) before rerunning a billable step.
