# Configuration reference

Production values are set in the relevant hosting dashboard. A local .env stays private. The supplied .example files are references. Settings read environment values before file defaults. Do not transfer the laptop .env to Git or to the frontend. Leave provider secrets out of screenshots. Never append a password or API key to the site URL.

| Exact key | Where / requirement | Local setting | Hosted setting | Private | Purpose |
| --- | --- | --- | --- | --- | --- |
| APP_ENV | Backend, required on Render | local | production | No | Select production controls |
| DATABASE_URL | Backend, required on Render | sqlite:///./briefready.db | Paste Render internal connection URL | Yes | Persistent data |
| ALLOWED_ORIGINS | Backend, required on Render | http://127.0.0.1:5173 and other local origins in template | bootstrap, then exact public HTTPS frontend origin | No | Browser write guard and CORS |
| COOKIE_SECURE | Backend, required on Render | false | true | No | Host-only Secure cookie |
| PORT | Render supplies automatically | local launcher 8000 | Do not override | No | ASGI port |
| PYTHON_VERSION | Render, pin for this release | launcher uses 3.11 or 3.12 | 3.12.16 | No | Build runtime |
| DB_POOL_SIZE | Backend, optional | 4 on Postgres | 4 | No | Steady connections per process |
| DB_MAX_OVERFLOW | Backend, optional | 2 on Postgres | 2 | No | Additional borrowed connections |
| WORKSPACE_CREATIONS_PER_MINUTE | Backend, production only | inactive | 60 | No | Global new-session budget |
| AI_ENABLED | Backend, explicitly set for rollout | true | false during setup, true for authorised inference | No | Master provider switch |
| AI_PROVIDER | Backend, supported name | adaption | adaption | No | Provider selection |
| AI_MODEL | Backend, required for active AI | glm-5.2 | Account-authorised hosted model, verify glm-5.2 | No | Model identifier |
| AI_BASE_URL | Backend, optional for built-ins | empty | Leave unset for Adaption | No secrets allowed | Built-in endpoint or supported compatible root |
| AI_API_KEY | Backend, required for active AI | Private backend file | Render protected environment only | Yes | Provider bearer key |
| AI_TIMEOUT_SECONDS | Backend, optional | 120 | 120 | No | Normal provider operation timeout |
| AI_SIMULATION_TIMEOUT_SECONDS | Backend, optional | 240 | 240 | No | Simulation call |
| AI_STRESS_TIMEOUT_SECONDS | Backend, optional | 240 | 240 | No | Stress call |
| AI_RUN_TIMEOUT_SECONDS | Backend, optional | 300 | 300 | No | Job execution deadline |
| AI_MAX_RETRIES | Backend, optional | 1 | Set 0 on Render | No | Ordinary transport retries. Stress and simulation never retry automatically |
| AI_MAX_TOKENS | Backend, optional | 8192 | 8192 subject to model limits | No | Output budget |
| AI_REQUESTS_PER_MINUTE | Backend, optional | 10 | 10 | No | Per-workspace admission limit |
| AI_INSTANCE_PER_MINUTE | Backend, production only | inactive | 18 | No | Process-wide admission ceiling |
| AI_INSTANCE_PER_DAY | Backend, production only | inactive | 150 | No | Rolling 24-hour admissions per running process |
| REVIEW_HOURS | Backend, optional | 24 | 24 | No | Default review lifetime, 1–168 hours |
| REVIEW_LIMIT | Backend, optional | 60 | 60 | No | Reviews per minute per peer seen by API |
| READINESS_WEIGHTS | Backend, optional | [25,20,15,10,10,10,10] | Same or omit | No | Seven scoring dimensions |
| API_PROXY_TARGET | Frontend, local Vite server only | http://127.0.0.1:8000 | Omit | No | Local dev and preview upstream |
| VITE_API_BASE | Frontend, public | /api/v1 | /api/v1 | No | Relative fetch prefix |

Only the two local .env files are used for Windows setup. The database holds a digest of a random workspace secret. This release does not read a `SESSION_SECRET` or `PUBLIC_FRONTEND_URL`. Links use the browser's origin. Do not create dummy variables. `BR_TEST_DATABASE_URL` is a disposable backend test override only. `BR_TEST_AI`, `BR_TEST_RECOVERY`, `BR_CHROMIUM` and `BR_SHOTS` are test controls only. Never set them in hosting.

[Provider integration](ai-provider-setup.md) · [Hosted models](https://docs.adaptionlabs.ai/api/resources/models/methods/list) · [Chat completion](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create/)

For production, use the Render environment editor for every backend change. The provider's hosted model listing depends on the key. A listing does not establish structured JSON compatibility, latency or remaining credit. The local status endpoint only indicates configuration. The provider check requests the model list. The analysis step requests inference. The system does not switch providers on failure.
