# Steps 5–6 · Vercel

## Step 5. Commit the real upstream host

Use the **actual Render HTTPS service origin** from the successful health check. Do not use the database URL or a review link. In **CMD** from the existing Git repository run the following. When prompted enter the origin alone.

```bat
cd /d "%USERPROFILE%\BriefReady-Phase6\BriefReady\frontend"
set /p RENDER_ORIGIN=Paste the public Render Web Service HTTPS origin and press Enter:
npm.cmd run set-backend -- "%RENDER_ORIGIN%"
npm.cmd run build:vercel
```

The script replaces the reserved `api.invalid` placeholder in `frontend/vercel.json`. It accepts the platform-provided HTTPS onrender.com origin only. A custom API hostname would require adapting the validator and rerunning tests. The routing configuration must be written **before** Vercel reads it. The build deliberately fails if the placeholder remains or the browser API base is external. The normal local build does not require a remote host.

Look for “Routing configuration valid” and a successful Vite build. Review the diff. Confirm the first destination is the public backend origin plus `/api/:path*` and contains no secrets. Stop if the diff is unexpected.

```bat
cd ..
git diff -- frontend/vercel.json
git add frontend/vercel.json
py -3.11 scripts\check_staged.py
```

Only after the index passes review run the next commands.

```bat
git commit -m "Route the BriefReady browser API to the verified Render service"
git push origin main
git rev-parse --short HEAD
```

Expect the new commit in GitHub. This change touches only the frontend. Keep the backend running. Share the short commit ID and whether the build passed.

## Step 6. Deploy the frontend

1. Go to [New Project](https://vercel.com/new). Authorise access to the selected GitHub repository and choose **Import**. Check owner, branch and the commit from step 5.
2. Choose a plan you are eligible to use. Stop before any paid activation. Under **Configure Project** select the following values. Edit the root directory before checking the detected framework.

| Field | Value |
| --- | --- |
| Framework | Vite |
| Root directory | `frontend` |
| Production branch | `main` |
| Node.js | 24.x, matching the package engine |
| Install command | `npm ci` |
| Build command | `npm run build:vercel` |
| Output directory | `dist` |
| VITE_API_BASE | `/api/v1`, also the default |

3. Add no database value, provider credential or private setting in Vercel. The repository config supplies the install, build and output fields. Do not add a conflicting rewrite or a catch-all redirect. Choose **Deploy**. Check build logs and wait for Ready.
4. Open the stable production domain displayed under the project's domains. Use the same hostname for visits, reviews and the backend allow-list. Never use the temporary commit preview host as the canonical hostname. Check the landing page and **Explore sample project** in a signed-out browser. A team login prompt means judges cannot access it. Check the sharing and deployment protection settings for the intended production project according to team policy.
5. From PowerShell enter the actual production origin.

```powershell
$site = (Read-Host "Paste the public Vercel production origin").TrimEnd('/')
Invoke-RestMethod "$site/api/v1/health"
Start-Process "$site/review"
```

Expect the same connected JSON as Render and a prompt to reopen the private review link, since the bare page has no token. In bootstrap the workspace remains closed. Share only the public production origin, build status and health JSON. Continue to **step 7 in the Render guide**, then [production testing](production-testing.md).

## Routing contract

Browser requests stay on the frontend hostname. The external rewrite forwards `/api/:path*` to the Render origin with the API prefix intact. It precedes the three static application-shell routes. Do not redirect the browser to Render. GET, POST, PATCH, DELETE, JSON, errors, the workspace header, Origin, Cookie, Set-Cookie and attachment headers must survive. Cookie attributes remain host-only. Dynamic responses specify no-store. The review token stays after # in a private link until the app reads it and clears the fragment. The server receives that value only in a review request body.

The local HTTPS rehearsal used the routing file with a loopback proxy. Check actual hosted cookie forwarding, no caching and browser privacy behaviour using the production tests. If external rewrites cannot preserve cookies or Origin in this environment, pause the release. An alternative is a reviewed, fixed-origin server proxy that passes only the required headers, status and bodies, forwards Set-Cookie individually, enforces request limits and refuses arbitrary targets. Another option is serving the built SPA and API on one trusted host. Either needs separate validation. Do not weaken origin or cookie policy.

[Project import](https://vercel.com/new) · [Vite](https://vercel.com/docs/frameworks/frontend/vite) · [Rewrites](https://vercel.com/docs/routing/rewrites) · [Project settings](https://vercel.com/docs/project-configuration/vercel-json) · [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
