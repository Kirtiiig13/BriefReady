# AI provider setup

The FastAPI process reads `backend/.env` at startup. Environment variables set in the launching shell take precedence. Never add an AI key to frontend code, Vite configuration, screenshots or source control. Restart the backend after editing the file. No automatic fallback sends text to a second provider.

## Adaption

Open [Settings → API keys](https://adaptionlabs.ai/app/settings?tab=api_keys) in the intended account. Follow the [key creation guide](https://docs.adaptionlabs.ai/introduction/getting-started). Copy the private value once and confirm the credits, usage policies and models available for that account.

```dotenv
AI_PROVIDER=adaption
AI_MODEL=glm-5.2
AI_API_KEY=<YOUR_PRIVATE_ADAPTION_KEY>
AI_BASE_URL=
```

The hosted model above is an example from the documented chat request. Availability, accepted parameters and structured output support can vary. The backend uses the documented REST interface directly, with an Authorization bearer header. The normal key path expects a model list in `data[].id` and structured JSON in `choices[0].message.content`. Use a hosted chat model rather than a harness or stack.

| Operation | Official reference | Backend behaviour |
| --- | --- | --- |
| Discover | [Adaption model list](https://docs.adaptionlabs.ai/api/resources/models/methods/list) | GET `https://api.prod.adaptionlabs.ai/api/v1/models?type=hosted` |
| Infer | [Adaption chat completion](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create/) | POST `https://api.prod.adaptionlabs.ai/api/v1/chat/completions` with a JSON Schema, max_tokens and store set to false |

## Gemini and compatible alternatives

Get a Gemini key through [Google AI Studio](https://aistudio.google.com/apikey). Check [Google's documented compatibility surface](https://ai.google.dev/gemini-api/docs/openai) and the current model's structured-output support. Set the backend variables as follows. Start with the model blank to discover IDs. Choose an accessible chat model, save and restart.

```dotenv
AI_PROVIDER=gemini
AI_MODEL=
AI_API_KEY=<YOUR_PRIVATE_GEMINI_KEY>
AI_BASE_URL=
```

The Gemini root is `https://generativelanguage.googleapis.com/v1beta/openai`. Discovery calls `GET /models`. Inference calls `POST /chat/completions`. Model IDs are provider-specific. Do not reuse an Adaption key for Gemini.

For another trusted server, set `AI_PROVIDER=compatible` and set `AI_BASE_URL` to its documented API root, including any version prefix. Use HTTPS. HTTP is permitted only on loopback outside production. The root must accept bearer authentication, `/models` and `/chat/completions` with the same response shape, system/user messages, strict `response_format.type=json_schema` and `max_tokens`. For the named providers the root is fixed. Custom URLs with embedded credentials, query strings or fragments are rejected. The browser cannot supply a different destination.

## Verify in order

1. Open [AI status](http://127.0.0.1:8000/api/v1/ai/status). The server checks the provider, configured model, URL and presence of a key. No credentials are returned.
2. In **Settings → Check AI connection** the API sends a model list request with no project data. The UI shows up to 20 IDs and whether the selected ID appears. A blank model still allows discovery. If desired, call the following from PowerShell C for more IDs.

```powershell
$root = "http://127.0.0.1:8000/api/v1"
Invoke-RestMethod "$root/session" -Method Post -SessionVariable ws
(Invoke-RestMethod "$root/ai/check" -Method Post -WebSession $ws).models
```

3. Select a hosted model with structured chat output and restart. Follow [Windows steps 14–15](windows-setup.md) with fictional text to test actual inference. Verify the quotes, classifications and pending budget manually. A successful catalogue request alone cannot prove inference or model accuracy.

## Controls

| Variable | Default | Allowed values and behaviour |
| --- | --- | --- |
| AI_TIMEOUT_SECONDS | 120 | 1–120 per outbound attempt |
| AI_MAX_RETRIES | 1 | 0–3 extra attempts for selected connection errors, upstream server failures and short rate limits |
| AI_MAX_TOKENS | 8192 | 256–32768 output tokens per inference, subject to provider limits |
| AI_RUN_TIMEOUT_SECONDS | 300 | 5–600 for a new analysis or interview review |
| AI_REQUESTS_PER_MINUTE | 10 | 1–120 actions per workspace in one local process, including discovery, new runs and requested reviews |

A new core run uses one extraction call and at most one question call before retries. Each requested follow-up review uses one inference before retries. Brief regeneration and document editing run locally. On timeout there is no automatic blind retry. A short numeric Retry-After may be honoured up to six seconds. Longer waits fail promptly. Errors are sanitized and shown in the workspace. Already sent calls may be billed even when cancelled or interrupted.

## Privacy and limits

Inference shares original request text and, for questions, extracted open topics. Follow-up review also sends questions and latest answers, including unconfirmed notes. Project IDs, names, client metadata, cookies and database credentials are excluded from model messages unless someone types them into shared text. The configured key is used in the authorization header only. Remove sensitive information and obtain permission before sending. The application has no model tools, URL fetching from prompts or dynamic code execution.

The Adaption store flag is a request preference. It gives no guarantee about retention, processing location, training, logging by infrastructure or third parties. Check the selected account's policy. Deleting a local record cannot delete copies already sent or downloaded. Protect local database files. Do not use production client data without a security and privacy review.

No provider credentials were available for this build. Tests exercise local HTTP and controlled responses. Model availability, key entitlements, costs and real inference quality remain unverified.

## Phase 3 additions

Use the same backend configuration. Existing .env values take precedence over updated defaults. Check Settings for model discovery. Then run a single tool on a fictional completed analysis to test structured inference. All tools send the original request, indexed findings, evidence text, pending details and interview answers, including notes. Time Machine adds stages. Simulations add the proposal, graph node IDs and labels, included edges and computed path distances. The numeric estimates form stays on the local backend. A price typed directly into the request or an interview remains part of that text.

Each tool, including a simulation, requests one structured completion before any bounded transport retries. Dual Perspective includes both roles and reconciliation in that single call. Run all starts up to three jobs in sequence. Reassess and Regenerate on a tool explicitly request new inference. Cancelling can prevent publication even if a provider call already incurred charges. The checklist, review actions and brief regeneration use no inference. Controlled tests passed. A real model may refuse a schema, time out or make unsuitable suggestions. The application shows errors without substituting sample output.

## Phase 4 additions

Keep the existing Adaption configuration or a previously supported alternate configuration. No second key is needed. The launcher reads backend/.env. Optional REVIEW_HOURS, REVIEW_LIMIT and READINESS_WEIGHTS fall back to their documented defaults when upgrading from Phase 3. See the updated example without replacing your private file.

A requested discovery, owner, criterion or stress job sends relevant evidence and interview context. Stress also includes the current brief and risk summaries. ScopeShield sends the new message and frozen shared lines. Explanation uses the calculated breakdown. Remove secrets, access credentials and unrelated client data before submission. Scope versioning, scoring, diffing, approval, review access and impact arithmetic have no inference requirement.

Each job calls the existing structured chat adapter. Model access, JSON schema support, token budgets and latency vary by provider. Test a short fictional request first. A failed reference check publishes no partial findings. Retry a shorter request or inspect configuration and provider limits. Cancellation prevents storing a pending result but cannot recall data already sent. Offline fixtures are isolated in tests and never selected by the normal launcher.

## Phase 5 timeout recovery

Upgrading preserves the existing .env. Compare the example privately if you previously lowered the time limits. Defaults in the example are 120 seconds for standard requests, 240 for stress tests and simulations and 300 for the overall run. Specialized calls stay below the job limit. These two long operations use a single provider attempt. The simulation sends compact graph context. Never include private pricing in a proposal if it should remain local.

A timeout means completion was unavailable in time. It does not establish whether the provider processed or billed the request. Reopen the failed simulation from the run history, choose **Retry simulation**, verify the proposal and estimate, and consent once. Cancel in the confirmation dialog to send nothing. If the graph has changed, review the latest dependencies before making a new proposal. After a rate limit wait for the provider to recover. For a truncated answer, shorten the input and check the supported output budget. Invalid evidence cannot be published. There are no live accuracy or response-time measurements for this release.
