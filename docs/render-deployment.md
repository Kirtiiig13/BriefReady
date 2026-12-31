# Step 4 · Render Web Service

Use the manual route below for your existing or freshly created database. The root `render.yaml` is an alternative for a fresh stack only. Do not create a duplicate service and database using both methods.

1. Go to [Render Dashboard](https://dashboard.render.com/), select **New → Web Service** and the Git provider flow. Connect GitHub, authorise only the intended repository and select its main branch. Confirm the correct owner and commit.
2. Set the following fields. Use an available service name. Review the region carefully before creation.

| Dashboard field | Value |
| --- | --- |
| Name | An available service name such as `briefready-api` |
| Region | Same region as the database |
| Branch | `main` |
| Root directory | `backend` |
| Runtime / Language | Python 3 |
| Build command | `python -m pip install -r requirements.txt && python -m pip check` |
| Start command | `python -m app.release` |
| Health check path | `/api/v1/health` |
| Instance count | One |
| Auto deploy | Off during guided rollout. Deploy intended commits manually |
| Instance type | Free for a limited preview if offered. Check charges before choosing any other plan |

3. Under **Environment** enter the values below one row at a time. Keep the database value hidden. There is no need for an API key yet. Do not define PORT. Render supplies it.

| Key | Initial value |
| --- | --- |
| PYTHON_VERSION | `3.12.16` |
| APP_ENV | `production` |
| DATABASE_URL | Paste the private internal URL from step 3 |
| COOKIE_SECURE | `true` |
| ALLOWED_ORIGINS | `bootstrap` |
| AI_ENABLED | `false` |
| AI_PROVIDER | `adaption` |
| AI_MODEL | `glm-5.2` pending account check |
| AI_MAX_RETRIES | `0` |

4. Confirm the estimated cost, then select **Create Web Service** or the equivalent deploy action. Watch **Events** and **Logs**. The build should finish with a successful package check. The start command validates settings, upgrades to 0004 and checks schema access. Expect “BriefReady schema ready. Closed bootstrap.” followed by Uvicorn startup.
5. Copy the actual public HTTPS service origin displayed by Render. Run in a new PowerShell window without a trailing slash.

```powershell
$api = (Read-Host "Paste the Render Web Service HTTPS origin").TrimEnd('/')
Invoke-RestMethod "$api/api/v1/live"
Invoke-RestMethod "$api/api/v1/health"
curl.exe -s -o NUL -w "%{http_code}" "$api/api/v1/projects"
```

Expect ok, then ok and connected, then **503** in bootstrap. The API root has no homepage. Production API docs are disabled. While closed only the two probes can return application data. Share the public API origin, health JSON and build status. Hide every credential, database URL, cookie, review link and private request.

### Paid-service alternative, only if authorised

If a separate pre-deploy command is available, use `python -m app.release --migrate-only` as the pre-deploy command and `python -m app.release --serve-only` as the start command. For the basic single-instance route leave pre-deploy empty. The default start already handles both steps. The Python launcher runs `app.main:app` on 0.0.0.0 and the provided PORT with one worker, disabled raw access logs and no reload. Do not enable autoscaling. Background concurrency, admission budgets and rate counters are process-local.

### Optional Blueprint route

For a new stack open **New → Blueprint**, connect the root repository, review the service and Postgres definitions and proposed charges. The template requests Free plans in Singapore and blocks external database IPs. Provide `bootstrap`, `false` and the selected model for the three sync-disabled variables. Do not apply a paid substitution. A sync may affect existing resources, so do not use it for the manual setup above. The template was parsed locally. Server-side provisioning was not exercised.

## Step 7 · Open only the verified frontend

After deploying Vercel, copy its **production** origin, including https, with no path or trailing slash. Open the Render web service → **Environment** and replace `bootstrap` with this exact value in `ALLOWED_ORIGINS`. Keep `COOKIE_SECURE=true` and `AI_ENABLED=false`. Save and deploy the changes. Wait for the release log “Origins configured.” Check both direct and proxied health. Complete the write smoke test before activating AI. Do not permit wildcard preview URLs.

## Step 8 · Activate AI after authorisation

Sign into [Adaption API key settings](https://adaptionlabs.ai/app/settings?tab=api_keys). Verify account credits and model entitlement. Set a provider spending cap if offered. Paste the key directly into Render's protected `AI_API_KEY` setting. Leave `AI_BASE_URL` unset with Adaption. Confirm `AI_PROVIDER=adaption` and the model from the account, then set `AI_ENABLED=true` and save and deploy. Do not switch providers to hide a failure. Settings → Check AI connection should list the selected model. Only a successful consented analysis proves inference. Remove or disable the key after judging if it should no longer be used.

[Render service documentation](https://render.com/docs/web-services) · [Python version](https://render.com/docs/python-version) · [Release commands](https://render.com/docs/deploys) · [Health checks](https://render.com/docs/health-checks) · [Blueprint fields](https://render.com/docs/blueprint-spec) · [FastAPI serving](https://fastapi.tiangolo.com/deployment/manually/)
