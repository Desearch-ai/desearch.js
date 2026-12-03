# desearch.js architecture

## Overview

`desearch.js` is a thin TypeScript SDK with a deliberately small implementation footprint.

The current architecture is built from four main pieces:
- `src/index.ts` for the client implementation
- `src/types.ts` for the exported type contracts
- `tsup.config.ts` for package builds
- `package.json` for scripts, exports, and npm metadata

The core design choice is simplicity. Most SDK behavior is a direct translation from typed method input to HTTP request, then from HTTP response back to the caller.

## Source layout

### `src/index.ts`

This file contains:
- the fixed `BASE_URL`
- the `Desearch` class
- the shared private `handleRequest<T>()` helper
- response metadata parsing helpers for optional cost/usage visibility
- all public SDK methods
- `PeopleTaskConflictError` and `CompanyTaskConflictError`, the error classes thrown when a People Search or company task action is refused

Those public methods fall into eight groups:
- AI search methods
- X or Twitter methods
- TikTok, Facebook and Instagram methods
- YouTube, Reddit and Threads methods
- web methods, including the Search API
- People Search methods and helpers
- Company Search and Company Enrich methods and helpers
- network stats methods, including the Server-Sent Events stream

The file also holds a small `SseParser` for `text/event-stream` bodies.

### `src/types.ts`

This file contains the exported type surface, including:
- request interfaces
- response interfaces
- opt-in response metadata wrapper types
- literal union types for API options
- nested X tweet and user models
- API error payload types

The repo is more type-heavy than implementation-heavy. Most of its complexity exists to make the HTTP API easier to consume from TypeScript.

### Packaging files

- `tsup.config.ts` compiles `src/index.ts` into CJS and ESM output, with declaration files, sourcemaps, and a clean build directory
- `package.json` exposes those build artifacts through `main`, `module`, `types`, and conditional `exports`

## Client design

The SDK exposes one public class:

```ts
class Desearch {
  private baseURL: string;
  private apiKey: string;
}
```

### Constructor behavior

```ts
constructor(apiKey: string) {
  this.baseURL = BASE_URL;
  this.apiKey = apiKey;
}
```

Key consequences of that design:
- the constructor only accepts an API key
- the base URL is not configurable per instance
- authentication is implemented as a raw `Authorization` header value

That keeps construction simple, but it makes staging, local, or self-hosted targets non-configurable from the public API.

## Request flow

Every public method delegates to:

```ts
private async handleRequest<T>(
  method: string,
  path: string,
  payload?: unknown,
  options?: DesearchRequestOptions,
  config?: RequestConfig
): Promise<T | DesearchResponse<T>>
```

`config` is internal. People Search and Company Search use it to add an `Idempotency-Key` header and to build `PeopleTaskConflictError` or `CompanyTaskConflictError` from a 409 response.

That helper owns the full transport flow.

### 1. URL construction

The final request URL is built from:
- `this.baseURL`
- the endpoint path passed by the public method

### 2. Header construction

All requests include:

```ts
{ Authorization: this.apiKey }
```

The exception is the network stats routes, which need no API key: `networkStats`, `networkStatsHistory` and `streamNetworkStats` send no `Authorization` header (the internal `omitApiKey` request setting).

For POST and PATCH requests with a payload, the helper also adds:

```ts
{ 'Content-Type': 'application/json' }
```

People Search and company create calls add `Idempotency-Key` when the caller passes `idempotencyKey`. Extra headers can never replace `Authorization`.

### 3. GET serialization

For GET requests, payload objects are converted to `URLSearchParams`.

Behavior in the current code:
- `undefined` and `null` values are skipped
- scalar values are stringified and appended once
- array values are serialized by repeating the same key

That repeated-key encoding is especially important for `xPostsByUrls`, which sends multiple `urls` values on a GET route.

### 4. POST and PATCH serialization

For POST and PATCH requests, payloads are sent with:
- `JSON.stringify(payload)`
- `Content-Type: application/json`

### 5. Response parsing

The helper checks `response.headers.get('content-type')`.

Behavior:
- if the content type contains `application/json`, the SDK parses `response.json()`
- otherwise it parses `response.text()`
- by default, the parsed payload is returned directly
- when a public method is called with `{ includeMetadata: true }`, the parsed payload is returned as `{ data, metadata }`

This is why `extract()` and the legacy `webCrawl()` method return `Promise<string>` while most other methods return JSON-shaped data by default. The opt-in metadata wrapper also works for these text endpoints and JSON array endpoints because metadata is read from response headers instead of being merged into the response body.

### 6. Response cost metadata

The SDK can expose per-request cost metadata without changing the default return shape. Each public method has overloads:
- default call: `Promise<T>`
- opt-in call with `{ includeMetadata: true }`: `Promise<DesearchResponse<T>>`

The wrapper is:

```ts
{
  data: T,
  metadata: {
    costUsd?: number,
    usageCount?: number,
    service?: string,
    currency?: string,
    nextCursor?: string,
  },
}
```

Metadata comes from these response headers on the same API response:
- `X-Desearch-Cost-Usd`
- `X-Desearch-Usage-Count`
- `X-Desearch-Service`
- `X-Desearch-Currency`
- `x-desearch-next-cursor` (`nextCursor`: the next-page cursor of the social, YouTube and Reddit list routes, absent on the last page)

Numeric headers are parsed defensively. Missing, empty, or malformed values are omitted from `metadata` instead of throwing or failing an otherwise successful SDK call.

### 7. Error normalization

The helper uses two error paths:
- HTTP failures become `Error('HTTP <status>: <body>')`
- everything else becomes `Error('Unexpected Error: <message>')`

A method can pass its own error builder in `config`. The only ones today are for pause, resume and cancel. When one of those calls returns 409 with `{ detail, task }`, the helper throws a `PeopleTaskConflictError` (People Search) or a `CompanyTaskConflictError` (Company Search and Company Enrich). Both keep the `HTTP 409: <body>` message and add `status`, `detail` and `task`. They are separate classes, so `instanceof` tells the two products apart.

Why this matters:
- callers get a consistent thrown message shape
- apart from the two task conflict errors, callers do not get typed SDK error classes or structured error instances

## Method groups

### Search

`search` (and its alias `searchApi`) sends `POST /search` with a JSON body.

### AI search methods

These use POST requests with JSON bodies:
- `aiSearch`
- `aiWebLinksSearch` (deprecated; use `search`)
- `aiXLinksSearch`

#### `aiSearch` special behavior

`aiSearch` is the only method that changes caller input before sending it.

It does this:

```ts
const { streaming, ...rest } = payload as AiSearchRequest & { streaming?: boolean };
const body = { ...rest, streaming: false };
```

So even if a caller tries to send `streaming: true`, the SDK forces non-streaming behavior.

### X or Twitter methods

These use GET requests with query-string serialization:
- `xSearch`
- `xPostsByUrls`
- `xPostById`
- `xPostsByUser`
- `xPostRetweeters`
- `xUserPosts`
- `xUserReplies`
- `xPostReplies`
- `xTrends`

The X section also drives most of the type complexity in `src/types.ts`, because tweet and user payloads have many nested fields.

### Web methods

These use GET requests:
- `webSearch`
- `extract`
- `webCrawl` (deprecated compatibility method)

The main difference is the response shape:
- `webSearch` expects JSON
- `extract` and `webCrawl` can return text or HTML, and the SDK treats non-JSON responses as text

### TikTok, Facebook and Instagram methods

- `tiktokSearch`, `facebookSearch` and `instagramSearch` POST a JSON body.
- The other social methods are GET calls. The target (`id`, `username`, `video_id`, `profile_id`, `post_id`, `shortcode` or `tag`) is URL-encoded into the path by `socialPath`, and only `count`, `cursor` (and `region` for trending) go in the query string. The API decodes the path before routing, so an ID or post URL that contains `/` reaches its `{id:path}` route as one value.
- List routes return a JSON array and put the next-page cursor in the `x-desearch-next-cursor` header. The SDK surfaces it as `metadata.nextCursor` when the caller passes `{ includeMetadata: true }`, and the caller sends it back as `cursor` (in the body for the two paginated searches, in the query elsewhere). The SDK never builds or changes a cursor, and has no auto-paging helper for these routes.

### YouTube, Reddit and Threads methods

- `youtubeSearch`, `redditSearch`, `threadsSearch` and `threadsSearchUsers` POST a JSON body.
- The other methods are GET calls. The target (`id`, `video_id`, `handle`, `name`, `post_id` or `username`) goes into the path through `socialPath`, so video, post and comment URLs reach the API as one value. Only the filters (`language`, `order`, `sort`, `timeframe`) and `cursor` go in the query string.
- The paginated YouTube and Reddit routes work like the TikTok ones: a JSON array, the next cursor in `x-desearch-next-cursor`, surfaced as `metadata.nextCursor`. They take no `count`. The Threads routes never send a cursor.

### Network stats methods

- `networkStats` and `networkStatsHistory` are plain GET calls through `handleRequest`, without the `Authorization` header.
- `streamNetworkStats` is an async generator with its own fetch, because `handleRequest` buffers the whole body. It sends `Accept: text/event-stream` and, when given, `Last-Event-ID`. It reads the body with a stream reader, decodes UTF-8 incrementally and feeds `SseParser`, which follows the WHATWG event stream rules (CRLF, LF or CR line ends, comments, multi-line `data`, the last event ID). It yields `{ id, data }` for each `stats` event and skips other event types.
- Leaving the loop cancels the reader, which closes the connection. Aborting `signal` ends the loop without an error. A non-2xx response throws `HTTP <status>: <body>`; a connection failure or invalid event JSON throws `Unexpected Error: <message>`. There is no automatic reconnect.

### People Search methods

People Search searches run as background tasks:
- `xProfileSearch`, `youtubeCreatorSearch`, `linkedinProfileSearch` and `tiktokCreatorSearch` POST a JSON body and return the created task (HTTP 202). These are the only billed People Search calls.
- `listPeopleTasks`, `getPeopleTask`, `getPeopleResults`, `exportPeopleResults`, `listPeopleProfiles` and `exportPeopleProfiles` are free GET calls.
- `pausePeopleTask`, `resumePeopleTask` and `cancelPeopleTask` are free POST calls with no body.

Transport details:
- `task_id` is URL-encoded into the path and left out of the query string
- array query parameters (`has`, `status`) are joined with commas, which the API expects, instead of the repeated-key encoding other GET methods use; empty arrays are omitted
- the `listPeopleTasks` `metadata` filter is flattened to one `metadata.<key>=<value>` query parameter per pair; an empty object adds nothing
- the exports return CSV or JSON Lines as text, because those responses are not `application/json`

Two helpers build on these methods without changing the transport:
- `waitForPeopleTask` calls `getPeopleTask` until the status is `completed`, `partial`, `failed`, `cancelled` or `expired`. It waits `intervalMs` between polls, throws once `timeoutMs` has passed, and calls `onProgress` after every poll.
- `iterPeopleResultPages` is an async generator. It calls `getPeopleResults` and follows `next_cursor` until `has_more` is false.

### Company Search methods

Company Search and Company Enrich run on the People Search engine as background tasks, under their own routes:
- `companySearch` (`POST /desearch/companies/search`) and `companyEnrich` (`POST /desearch/companies/enrich`) POST a JSON body and return the created task (HTTP 202; 200 when an `Idempotency-Key` replays an earlier task). These are the only billed company calls. The body is sent as given, so optional fields such as `max_cost_usd` and `continue_from` are sent only when the caller sets them.
- `listCompanyTasks`, `getCompanyTask`, `getCompanyResults` and `exportCompanyResults` are free GET calls under `/desearch/companies/tasks`.
- `pauseCompanyTask`, `resumeCompanyTask` and `cancelCompanyTask` are free POST calls with no body.

The API keeps the two products apart: a People Search task ID is a 404 on the company routes, and a company task ID is a 404 on the People Search routes. The SDK sends each method to its own routes and does not translate between them.

Transport details are the same as People Search: `task_id` is URL-encoded into the path, `status` arrays are joined with commas, the `metadata` filter is flattened to `metadata.<key>=<value>` parameters, and the export returns CSV or JSON Lines as text. `listCompanyTasks` adds a `type` parameter (`search` or `enrich`). The private helpers for task paths, list queries, idempotent creates, 409 parsing and polling are shared by both products.

Results fill in over time. Each company goes through the stages `profile`, `contacts`, `people`, `email_patterns` and `email_check`, and is published once the stages its request needs have run, with `enrichment.status` `partial`. The later stages then update that company in place. `next_cursor` only moves past companies already delivered, so reading again without `cursor` returns every company in its latest version.

Two helpers build on these methods:
- `waitForCompanyTask` polls `getCompanyTask` with the same end statuses, interval, timeout and `onProgress` as `waitForPeopleTask`. A task in stage `enriching` is still `running`, so the wait goes on until the later stages are done.
- `iterCompanyResults` is an async generator over the companies themselves, not pages. It calls `getCompanyResults` and follows `next_cursor` until `has_more` is false or a page has no new companies. Unlike `iterPeopleResultPages` it does not hand out the cursor; callers that keep `next_cursor` to read only new companies later call `getCompanyResults` themselves.

Types reuse the People Search ones where the API does: task statuses (`PeopleTaskStatus`), links, `created_by`, the export format, the create options (`PeopleSearchOptions`) and the criteria checks of `CompanyScore` (`PeopleCriterionCheck`). The result interfaces (`Company` and its nested objects) have an index signature, like `PersonMetrics` and `PersonAttributes`, because the API allows a newer worker to add fields.

### Monitors methods

A monitor is a search that runs on a schedule and keeps only what is new. The API runs and bills the runs; the SDK only manages monitors and reads what they found:
- `createMonitor` (`POST /desearch/monitors`, HTTP 201) and `estimateMonitor` (`POST /desearch/monitors/estimate`) POST a JSON body. Neither is billed; each run is.
- `listMonitors`, `getMonitor`, `listMonitorRuns`, `getMonitorRun` and `listMonitorItems` are free GET calls. `status` arrays are joined with commas, like the task lists.
- `updateMonitor` is the only PATCH call. It sends only the fields given, so `webhook: null` and `monthly_limit_usd: null` reach the API and remove the webhook or the monthly spend limit, and a field left out keeps its value.
- `deleteMonitor` is the only DELETE call.
- `triggerMonitor`, `testMonitorWebhook` and `rotateMonitorWebhookSecret` are POST calls with no body.

`monitor_id` and `run_id` are URL-encoded into the path. Methods take `{ monitor_id }` (and `run_id`), so a monitor or run object works as is; the list methods read only `limit`, `cursor` and `source` from it, and `updateMonitor` takes the fields to change as a separate argument. Errors keep the plain `HTTP <status>: <body>` format: the API's 409s here (`too_many_monitors`, `run_in_progress`, and `monthly_limit_reached` on trigger) carry no object to attach, unlike the task 409s. The monthly limit errors carry an `error_code` next to `detail`, which stays in the message body.

`iterMonitorItems` is an async generator over items, newest first. It follows `next_cursor` until it is null or a page is empty.

`verifyWebhookSignature` (`src/webhooks.ts`) uses no network. It parses `t=<unix>,v1=<hex>` from the `Desearch-Signature` header, rejects a timestamp more than `toleranceSeconds` (default 300) from now in either direction, computes HMAC-SHA256 of `<t>.<raw body>` with `node:crypto` keyed with the `whsec_...` secret as given, and compares it with `timingSafeEqual`. Any of several `v1` entries may match.

## Type-system design

The type layer follows a few clear patterns.

### Literal unions instead of runtime enums

Examples:
- `ToolEnum`
- `WebToolEnum`
- `DateFilterEnum`
- `ResultTypeEnum`

Why:
- they provide compile-time constraints without adding runtime bundle code

### One request type per method family

Examples:
- `AiSearchRequest`
- `XSearchParams`
- `ExtractParams`
- `WebCrawlParams` (deprecated compatibility alias)

Why:
- the SDK is mostly a typed transport wrapper, so request contracts are a big part of the package value

### Detailed X models

The largest type investment is in X payload modeling:
- tweets
- users
- entities
- media metadata
- professional info
- pagination cursors

Why:
- these endpoints return the richest nested structures in the repo

### Deliberately broad AI response typing

```ts
export type AiSearchResponse = ResponseData | Record<string, unknown> | string;
```

Why:
- the upstream AI response shape is not modeled as a strict discriminated union in this SDK
- the package reflects the API surface instead of imposing a narrower runtime contract

## Packaging architecture

The package is configured for npm distribution with:
- `name: desearch-js`
- `main: ./dist/index.js`
- `module: ./dist/index.mjs`
- `types: ./dist/index.d.ts`
- conditional `exports` for both `require` and `import`

This gives consumers:
- CommonJS support
- ESM support
- bundled TypeScript declarations

## Key design decisions

### Thin wrapper instead of a framework-style SDK

Why:
- the repo exposes a modest set of public endpoints
- keeping transport logic centralized makes the package easy to audit
- most behavior stays close to the HTTP API instead of inventing SDK-only abstractions

Tradeoff:
- fewer convenience features for callers
- fewer extension points for advanced consumers

### Fixed production base URL instead of per-instance configuration

Why:
- the constructor stays minimal
- package behavior is predictable across integrations
- the repo is currently positioned as a direct client for the public hosted API

Tradeoff:
- staging, local, and self-hosted targets are not first-class
- advanced consumers must wrap or patch the SDK if they need alternate environments

### Node transport via `undici`

Why:
- the SDK is explicitly described as Node.js-focused in package metadata
- `undici` gives a predictable fetch implementation in Node
- the current source avoids introducing a broader transport abstraction layer

Tradeoff:
- browser-first use cases are not the primary target
- changing transport later would require a public API decision

For the formal record of these decisions, see [ADR 0001](./decisions/0001-thin-node-sdk-transport.md).
