# Hosting and cost review

Reviewed 31 December 2026 for the competition. Prices are indicative public list prices in USD, before tax, network, build, storage, seats or other usage charges. Use the account's actual checkout total, eligibility and remaining credits. No purchases, provisioning or paid tests were made.

| Resource | Lowest-cost route | Paid fallback and limitation |
| --- | --- | --- |
| [GitHub](https://github.com/pricing) | Free personal repository, including private repositories | Team policies and advanced controls can require paid features. Check repository access for judges separately. |
| [Vercel](https://vercel.com/pricing) | Hobby for eligible personal, non-commercial use. Verify eligibility for this team's use before relying on it | [Pro](https://vercel.com/docs/plans/pro-plan) has a $20 monthly platform fee, included usage credit and potential additional seats or usage. [Hobby](https://vercel.com/docs/plans/hobby) lists 100 GB fast data and 10 GB fast origin transfer. |
| [Render Web Service](https://render.com/pricing) | Free preview if available, 750 shared instance hours per workspace per calendar month | Listed entry paid web compute $7/month. Free sleeps after 15 minutes without inbound traffic. Wake can take about a minute. Restarts can interrupt background work. |
| [Render Postgres](https://render.com/docs/free) | Free preview has 1 GB and expires 30 days after creation. No managed backups on Free. Plan migration or export before expiry. | [Paid compute](https://render.com/pricing) listed from $6/month for 256 MB, plus storage and other applicable costs. The subsequent 14-day grace period is for upgrading an expired instance, not continued database access. |
| [Adaption](https://docs.adaptionlabs.ai/inference-stacks/models) | Use existing authorised credits if available | The published model table lists glm-5.2 at 1.40 input, 0.26 cached input and 4.40 output credits per million tokens. Confirm applicability to chat completions, currency conversion, model access, grant expiry and actual balance in the account. |
| Domain | Supplied platform HTTPS origin | A separately purchased domain is optional and priced by the registrar. |

**Suggested rehearsal** — Start with eligible zero-charge options and AI off. Confirm the full browser test and an authorised AI run before sharing. The two entry paid Render compute items together have a $13/month base before extras if separately approved. A free preview is vulnerable to interruptions and is unsuitable for a long-running production service. Check bandwidth, build quotas and billing settings across all projects. Avoid artificial keep-alive traffic. A release to a team account may require an eligible paid hosting plan.

[Vercel limits](https://vercel.com/docs/limits) currently list a 120-second proxy timeout. Core and intelligence operations return job IDs for polling. Synchronous hosted discovery and follow-up have shorter backend deadlines of 35 and up to 85 seconds. No frontend duration setting can guarantee a response if an intermediate platform ends a connection.
