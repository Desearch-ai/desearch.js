# Changelog

## Unreleased

Docs only, no code change. The README lists two more `error_code` values that `extract()` and `webCrawl()` can throw with (desearch-public-api #1018): `unreachable` (HTTP 422, the site refused the connection, the connection to it timed out, or its DNS servers failed) and `site_error` (HTTP 422, the site itself answered with a server error). Neither is charged.

## 1.16.0

Adds the monitor monthly spend limit (desearch-public-api #779). No existing call changes. Release only after #779 is live on `api.desearch.ai`: until then the API refuses `monthly_limit_usd` with HTTP 422.

- `MonitorCreateRequest.monthly_limit_usd` (1 to 10,000 USD, at most 2 decimals) caps what a monitor may spend in a calendar month (UTC). Left out, it is not sent and the monitor has no limit.
- `MonitorUpdateRequest.monthly_limit_usd` is `number | null`: a number sets a new limit, `null` removes it, and leaving it out keeps it. Raising or removing it starts a monitor paused at its limit again; lowering it under this month's spend pauses it until the 1st (UTC).
- `Monitor` has `monthly_limit_usd`, `spent_this_month_usd` (what this month's runs were billed, plus what a run in progress still holds) and `items_this_month`.
- `MonitorPausedReason` adds `monthly_limit`: a run that could take this month's spend past the limit does not start, and the monitor waits for the 1st (UTC), shown in `next_run_at`, when it starts again by itself. `MonitorRunFailReason` adds `monthly_limit_reached` for that run: nothing is held or charged, and `monitor.run.failed` goes to the webhook.
- `triggerMonitor` fails with `HTTP 409` and `error_code: "monthly_limit_reached"` when the run could pass the limit; `createMonitor` and `updateMonitor` fail with `HTTP 422` and `error_code: "monthly_limit_below_run"` when the limit is below one run's `max_run_cost_usd`. Both keep the `HTTP <status>: <body>` message, with the `error_code` in the body.

## 1.15.1

`SearchApiResponse.meta` has only `notices`.

## 1.15.0

Adds `search` with an optional summary. No existing call changes.

- Added `search(payload)` for `POST /search`: web search on the Desearch index. `searchApi` is the same method.
- `SearchApiRequest` takes `include_domains` (at most 100), `exclude_domains` (at most 1,200), and `summary`.
- `SearchApiResponse` has `meta` (`notices`) and, when the request sets `summary: true`, `summary`: `{ text, citations: [{ index, url, title }] }`, or `null` with `meta.notices` saying `Summary unavailable.`. `[n]` in `text` refers to `citations[].index`; every cited page is also in `results`. The summary has no extra charge. Added `SearchApiSummary`, `SearchApiCitation` and `SearchApiMeta`.
- `aiWebLinksSearch` (`POST /desearch/ai/search/links/web`) is deprecated; use `search`. It keeps working.
- `aiSearch` covers X posts and web (from the Desearch index) with an optional AI summary. Web results are capped at 20 per request.

## 1.14.0

Adds Monitors. New methods, plus an optional `sort` on `facebookSearch`; no existing call changes.

- Added `createMonitor`, `estimateMonitor`, `listMonitors`, `getMonitor`, `updateMonitor`, `deleteMonitor` and `triggerMonitor` for `/desearch/monitors`: searches over web, X, Reddit, YouTube, Threads, TikTok and Meta ads (the Meta Ad Library, `options.meta_ads.count` 10, 20 or 30), or watched accounts on Instagram and Facebook, that run on a schedule (1h to 7d) and keep only what is new. Every route is free; each run is billed.
- Monitors can watch up to 10 accounts per source instead of searching: `options.x.accounts`, `options.reddit.subreddits`, `options.youtube.channels`, `options.tiktok.accounts` (with `tiktok.count` 10, 20 or 30) and `options.threads.accounts`. The `instagram` and `facebook` sources read watched accounts only (`options.instagram.accounts`, `options.facebook.pages`); create and update return HTTP 422 without any. The API cleans the names and returns them that way. Items read from a watched account carry `data.account`, and a run lists unreadable accounts in `stats.sources.<source>.accounts_failed`.
- TikTok and Instagram can also watch up to 10 hashtags each (`options.tiktok.hashtags`, `options.instagram.hashtags`; any script, `skincare`, `#სილამაზე` or a tag URL). A hashtag feed lists posts from any account, so a monitor finds posts outside the accounts it watches. Instagram needs accounts or hashtags. Items read from a hashtag carry `data.hashtag`, and a run lists unreadable hashtags in `stats.sources.<source>.hashtags_failed`.
- TikTok, Instagram and Facebook items carry `data.post_id`, `type`, `hashtags`, `mentions` (TikTok and Instagram), `media` and `thumbnail`, TikTok `saves` and Facebook `views` (`MonitorSocialPostItemData`, `MonitorTikTokItemData`). `stats.screen` is `ai` or `keyword`.
- Monitors billing as documented: TikTok, Instagram, Facebook and Meta ads reads are billed per read ($3.00 per 1,000 reads), whatever the number of posts a read returns: one per watched account, hashtag, Facebook page, TikTok keyword search or Ad Library page; an empty or private TikTok account takes two reads. X timelines, subreddits, YouTube channels and Threads keep their list prices.
- Items carry `signals.criteria` (the lowest answer across the criteria) when the monitor has criteria. Added `MonitorThreadsItemData`, `MonitorInstagramItemData`, `MonitorFacebookItemData` and `MonitorMetaAdsItemData` for the `data` of those sources; a Meta ad has its headline as `title` and its Ad Library record as `url`.
- `Monitor.webhook.last_delivery` is the newest delivery (`MonitorWebhookDelivery`: `event`, `status` `pending`, `delivered` or `failed`, `attempts`, `status_code`, `error`, `next_attempt_at`, ...), null before the first.
- Added `listMonitorRuns`, `getMonitorRun` (a run with the items it kept) and `listMonitorItems` (`source` filter), with `next_cursor` pagination, and `iterMonitorItems`, an async iterator over the items.
- Added `testMonitorWebhook` and `rotateMonitorWebhookSecret`.
- Added `verifyWebhookSignature(secret, header, body, { toleranceSeconds, now })` and the `WEBHOOK_SIGNATURE_HEADER` and `WEBHOOK_TOLERANCE_SECONDS` constants. It checks the `Desearch-Signature` header (`t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`) against the raw body, rejects timestamps more than 5 minutes away and compares in constant time.
- `updateMonitor(params, fields)` sends `PATCH` with only the given fields, so `webhook: null` removes the webhook. The request helper now sends a JSON body for `PATCH` as for `POST`.
- Added the request and response types (`MonitorCreateRequest`, `MonitorUpdateRequest`, `MonitorEstimateRequest`, `Monitor`, `MonitorCreated`, `MonitorRun`, `MonitorRunWithItems`, `MonitorItem`, `MonitorEstimate`, `MonitorWebhookEvent`, `MonitorRedditOptions`, `MonitorYouTubeOptions`, `MonitorTikTokOptions`, `MonitorThreadsOptions`, `MonitorInstagramOptions`, `MonitorFacebookOptions`, `MonitorMetaAdsOptions`, `MonitorItemData`, `MonitorWebhookDelivery` and others) and the value unions (`MonitorSource`, `MonitorInterval`, `MonitorEvent`, `MonitorStatus`, `MonitorRunStatus`, `MonitorWebhookDeliveryStatus`, ...).
- `facebookSearch` takes `sort`: `impressions` (the default: most seen first) or `recent` (recently started ads first); added the `FacebookSearchSort` type.
- Added `scripts/e2e-monitors.mjs`, a free live smoke test of these methods that takes `--base-url` and `--key-env`, `--with-accounts` for the TikTok source and watched accounts, and `--with-meta` for the Instagram, Facebook, Meta ads and Threads sources and `webhook.last_delivery` (with one billed `facebookSearch`).

## 1.13.0

Two optional Company Search request fields. No method changed; requests without them are sent as before.

- Added `max_cost_usd` to `CompanySearchRequest`: a search budget in USD (more than 0, at most 100), at least what `count` reserves at the route price (below it the API answers 422). Without it, a search stops once it costs more than the companies it found pay for (`completion_reason` `cost_limit`, `coverage_limited: true`). With it, the whole budget is reserved and the search goes on until it delivers `count` or spends the budget. Its search effort is billed where the companies delivered do not cover it, up to the budget, even when it finds few companies or none. The unused part is returned.
- Added `continue_from` to `CompanySearchRequest`: the `task_id` of an ended Company Search of yours. The new search leaves out every company that one excluded, delivered or held for review, so it only finds new ones. Send the same `query` and filters with the `count` still wanted. The API answers 409 while that task is running or paused and 404 when it is not your Company Search; both are plain `HTTP <status>` errors.
- `CompanyTaskWarning.code` lists `scope_not_applied`: the query names the only companies wanted without their websites, so the search was not restricted. A query that names them with their websites ("Restrict this search to Acme (acme.com.au) and Beta (beta.co.uk). Return only those.") checks only those domains and ends `all_domains_processed`.
- Documented `progress.effort_units` (budgeted searches only) and `progress.review` on `CompanyTask`.

### Fixed

- The README gave the old Company Search price. It is $45 per 1000 companies ($0.045 each) since 2026-11-02, with a minimum of 1 company when a task delivers any (was $90 per 1000 and a minimum of 2). The `companySearch` doc comment also said a minimum of 2. Company Enrich stays $50 per 1000 ($0.05 each).

## 1.12.0

Covers the rest of the public API. New methods only; no existing method changed.

- Added YouTube: `youtubeSearch`, `youtubeVideo`, `youtubeTranscript`, `youtubeComments`, `youtubeChannel` and `youtubeChannelVideos`.
- Added Reddit: `redditSearch`, `redditSubreddit`, `redditSubredditPosts`, `redditPostById` and `redditComments` (a comment tree with the replies Reddit loaded).
- Added Threads: `threadsSearch`, `threadsSearchUsers`, `threadsProfile`, `threadsProfilePosts` and `threadsPostById` (with replies and thread continuation posts).
- The paginated YouTube and Reddit methods take `cursor` and return the next one as `metadata.nextCursor`, like the TikTok, Facebook and Instagram methods. They take no `count`. Threads methods do not paginate.
- Added the request and response types for these routes (`YouTubeItem`, `YouTubeVideo`, `YouTubeTranscript`, `YouTubeComment`, `YouTubeChannel`, `RedditPost`, `RedditSubreddit`, `RedditComment`, `ThreadsPost`, `ThreadsPostDetail`, `ThreadsProfile`, `ThreadsUser`, `SocialCursorParams` and the filter unions).
- Added `scripts/e2e-youtube-reddit-threads.mjs`, a live smoke test of these methods that takes `--base-url` and `--key-env`.
- Added TikTok: `tiktokSearch`, `tiktokPostById`, `tiktokProfile`, `tiktokProfilePosts`, `tiktokComments`, `tiktokHashtag` and `tiktokTrending`.
- Added Facebook: `facebookSearch`, `facebookPostById`, `facebookProfile`, `facebookProfilePosts`, `facebookComments` and `facebookHashtag`. Search and hashtag read the Meta Ad Library.
- Added Instagram: `instagramSearch`, `instagramMedia`, `instagramProfile`, `instagramProfilePosts`, `instagramComments` and `instagramHashtag`.
- Added `searchApi` (`POST /search`): ranked pages, each with the passage that best matches the query.
- Added `networkStats`, `networkStatsHistory` and `streamNetworkStats`, an async iterator over the live Server-Sent Events stream (`lastEventId` to replay missed snapshots, `signal` to stop). These routes need no API key, and the SDK sends none.
- Added `nextCursor` to the response metadata, read from the `x-desearch-next-cursor` header. Social list methods take `cursor`: pass `{ includeMetadata: true }` and send `metadata.nextCursor` back unchanged for the next page. It is absent on the last page.
- Path parameters are URL-encoded. IDs and post URLs that contain `/` (for example `Meta/posts/123`) work on the post, media and comments routes.
- Added the request and response types for these routes (`TikTokPost`, `FacebookPost`, `InstagramMedia`, `SearchApiResponse`, `NetworkStatsResponse` and others).
- Added `scripts/e2e-full-coverage.mjs`, a live smoke test of the new methods.

## 1.11.0

- Added Company Search and Company Enrich. Two billed methods start a background task: `companySearch` (companies found on the web from a description, with an AI fit score) and `companyEnrich` (the same data for up to 200 domains you send; `score` is null). Pass `idempotencyKey` to send an `Idempotency-Key` header.
- Added the free company task methods: `listCompanyTasks` (`type` `search` or `enrich`, `status`, `limit`, `cursor`, `metadata`), `getCompanyTask`, `getCompanyResults`, `pauseCompanyTask`, `resumeCompanyTask`, `cancelCompanyTask` and `exportCompanyResults` (CSV or JSON Lines).
- Added `waitForCompanyTask`, which polls a task until it ends (interval, timeout, `onProgress`), and `iterCompanyResults`, an async iterator over the companies themselves, page by page.
- Added `CompanyTaskConflictError`. Company pause, resume and cancel throw it when the API refuses the action (HTTP 409), and it carries the current task.
- Added the request, task and result types: `CompanySearchRequest`, `CompanySearchFilters`, `CompanyEnrichRequest`, `CompanyTask`, `CompanySearchTask`, `CompanyTaskList`, `CompanyResultsPage`, `Company` and its nested types (`CompanyEmail` with `CompanyEmailVerification` and `CompanyEmailChecks`, `CompanyPhone`, `CompanySocial`, `CompanyPage`, `CompanyLocation`, `CompanyPerson`, `CompanyPersonEvidence`, `CompanyPrimaryContact`, `CompanyContactCoverage`, `CompanyEnrichment`, `CompanyEnrichmentStages`, `CompanyEnrichmentError`, `CompanyScore`, `CompanyFoundBy`), `CompanyTaskWarning` and the literal unions the API documents. Result fields the later stages fill in are optional, and result objects keep fields a newer API adds.
- `unverifiedCriteria(score)` also accepts a `CompanyScore`.

## 1.10.0

- `ExtractParams.format` accepts `'markdown'`: `extract({ url, format: 'markdown' })` returns the page as markdown (headings, lists, tables and code).
- `full_page` is documented as applying to `format: 'text'` only.

## 1.9.0

- Added `full_page` to `ExtractParams`. With `format: 'text'`, `extract({ url, full_page: true })` returns all visible text of the page instead of its main content.

## 1.8.1

- Added `is_disqualifier` to `PeopleCriterionCheck`: true when the criterion is a disqualifier, so `met` means it applies. The API returns it since 2026-10-20; older checks do not have it.
- `unverifiedCriteria(score)` reads `is_disqualifier` when a check has it, and falls back to the API's keyword rule when it does not, like the CSV `unverified_criteria` column.

## 1.8.0

Types for the People Search response fields the API returns since 2026-10-20. New fields are optional and additive; no existing method changed.

- `PeopleTask`: `completion_reason` (`PeopleCompletionReason`: `count_reached`, `rounds_exhausted`, `no_candidates`, `zero_qualified`, `candidate_budget`, `cost_limit`, `time_limit`, `cancelled`, `failed`; `null` while the task runs), `coverage_limited`, and `warnings` (`PeopleTaskWarning[]`, e.g. `partial_enrichment` with `attempted`, `enriched`, `failed` and `by_reason`).
- `PeopleScore`: `criteria_checks` (`PeopleCriterionCheck[]`: `criterion`, `verdict` `met` / `not_met` / `unknown`, `quote`, `source_url`, `reason`) and `fully_verified`.
- Added `unverifiedCriteria(score)`, which returns the criteria checks a result does not confirm (not `met`, or a `Disqualifier:` that is `met`), the same rule as the CSV export's new `unverified_criteria` column.
- `Person.attributes` is now `PersonAttributes`: `enrichment` (`ok` or `failed`) and `enrichment_error` (`PeopleEnrichmentError`), plus any platform field as before.

## 1.7.0

- Added `metadata` to the People Search requests (`xProfileSearch`, `youtubeCreatorSearch`, `linkedinProfileSearch`, `tiktokCreatorSearch`): your own string labels for a search, stored on the task and never used by the search.
- Added `metadata` to `PeopleTask` (`{}` when the search had none).
- Added a `metadata` filter to `listPeopleTasks`. The SDK sends each pair as a `metadata.<key>=<value>` query parameter (up to 3, exact match).

## 1.6.0

- Added People Search. Four billed search methods start a background task: `xProfileSearch`, `youtubeCreatorSearch`, `linkedinProfileSearch` and `tiktokCreatorSearch`. Pass `idempotencyKey` to send an `Idempotency-Key` header.
- Added the free People Search task and profile methods: `listPeopleTasks`, `getPeopleTask`, `getPeopleResults`, `pausePeopleTask`, `resumePeopleTask`, `cancelPeopleTask`, `exportPeopleResults`, `listPeopleProfiles` and `exportPeopleProfiles`.
- Added `waitForPeopleTask`, which polls a task until it ends and takes an interval, a timeout and an `onProgress` callback, and `iterPeopleResultPages`, an async iterator over results pages.
- Added typed result filters (`has`, `min_audience`, `max_audience`, `min_score`, `location`, `verified`). The SDK sends them as query parameters and joins `has` with commas.
- Added `PeopleTaskConflictError`. Pause, resume and cancel throw it when the API refuses the action (HTTP 409), and it carries the current task.
- Added the People Search request, task, person and page types.

## 1.5.1

- Bounded `undici` to `^6.28.1 || ^7.29.1` (fixes import crash on Node 20 from undici 8).
- Added a named `Desearch` export alongside the existing default export.
- Node 18 is no longer supported (`engines` >=20.18.1).
