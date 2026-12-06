import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetch } from 'undici';
import Desearch, {
  CompanyTaskConflictError,
  Desearch as DesearchNamed,
  PeopleTaskConflictError,
  unverifiedCriteria,
  verifyWebhookSignature,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TOLERANCE_SECONDS,
} from './index';
import type {
  Company,
  CompanyCompletionReason,
  CompanyEmail,
  CompanyRole,
  CompanyTask,
  CompanyTaskStage,
  CompanyTaskWarning,
  InstagramSearchResultType,
  Monitor,
  MonitorFacebookItemData,
  MonitorInstagramItemData,
  MonitorItem,
  MonitorMetaAdsItemData,
  MonitorPausedReason,
  MonitorRun,
  MonitorRunFailReason,
  MonitorThreadsItemData,
  MonitorTikTokItemData,
  MonitorWebhookDelivery,
  MonitorWebhookEvent,
  NetworkStatsResponse,
  NetworkStatsStreamEvent,
  PeopleCompletionReason,
  PeopleCriterionCheck,
  PeopleCriterionVerdict,
  PeopleTask,
  PeopleTaskWarning,
  Person,
  PersonAttributes,
  RedditTimeframe,
  SearchApiMode,
  ThreadsPostDetail,
  TikTokPost,
  YouTubeSearchType,
  YouTubeVideo,
} from './index';

vi.mock('undici', () => ({
  fetch: vi.fn(),
}));

const mockedFetch = vi.mocked(fetch);

function mockResponse({
  body,
  contentType = 'application/json',
  headers = {},
  ok = true,
  status = 200,
}: {
  body: unknown;
  contentType?: string;
  headers?: Record<string, string>;
  ok?: boolean;
  status?: number;
}) {
  const responseHeaders = new Map<string, string>([
    ['content-type', contentType],
  ]);
  for (const [key, value] of Object.entries(headers)) {
    responseHeaders.set(key.toLowerCase(), value);
  }

  mockedFetch.mockResolvedValueOnce({
    ok,
    status,
    headers: {
      get: (name: string) => responseHeaders.get(name.toLowerCase()) ?? null,
    },
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(String(body)),
  } as any);
}

describe('public exports', () => {
  it('exposes Desearch as both the default and a named export', () => {
    expect(DesearchNamed).toBe(Desearch);
    expect(typeof Desearch).toBe('function');
    expect(new DesearchNamed('test-key')).toBeInstanceOf(Desearch);
  });

  it('bounds undici to the 6.x and 7.x lines that load on Node 20', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8')
    );
    expect(pkg.dependencies.undici).toBe('^6.28.1 || ^7.29.1');
    expect(pkg.engines.node).toBe('>=20.18.1');
  });
});

describe('Desearch response metadata', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('returns the raw JSON object payload by default even when cost headers are present', async () => {
    const payload = {
      data: [
        {
          title: 'Desearch',
          snippet: 'AI search',
          link: 'https://desearch.ai',
        },
      ],
    };
    mockResponse({
      body: payload,
      headers: {
        'X-Desearch-Cost-Usd': '2.5',
        'X-Desearch-Usage-Count': '3',
      },
    });

    const client = new Desearch('test-key');
    await expect(client.webSearch({ query: 'desearch' })).resolves.toEqual(
      payload
    );
  });

  it('returns the raw JSON array payload by default even when cost headers are present', async () => {
    const payload = [
      {
        id: '1',
        text: 'hello',
        reply_count: 0,
        retweet_count: 0,
        like_count: 0,
        quote_count: 0,
        bookmark_count: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    mockResponse({
      body: payload,
      headers: {
        'X-Desearch-Cost-Usd': '1',
        'X-Desearch-Usage-Count': '1',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.xPostsByUrls({ urls: ['https://x.com/desearch/status/1'] })
    ).resolves.toEqual(payload);
  });

  it('returns the raw text payload by default even when cost headers are present', async () => {
    mockResponse({
      body: 'plain crawled page',
      contentType: 'text/plain',
      headers: {
        'X-Desearch-Cost-Usd': '0.25',
        'X-Desearch-Usage-Count': '1',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.webCrawl({ url: 'https://desearch.ai', format: 'text' })
    ).resolves.toBe('plain crawled page');
  });

  it('uses the canonical Extract route while preserving the legacy webCrawl route', async () => {
    mockResponse({ body: 'canonical content', contentType: 'text/plain' });
    mockResponse({ body: 'legacy content', contentType: 'text/plain' });

    const client = new Desearch('test-key');
    await expect(
      client.extract({
        url: 'https://desearch.ai',
        format: 'text',
        js: true,
        wait: 250,
      })
    ).resolves.toBe('canonical content');
    await expect(
      client.webCrawl({ url: 'https://desearch.ai', format: 'text' })
    ).resolves.toBe('legacy content');

    expect(mockedFetch.mock.calls[0]?.[0]).toBe(
      'https://api.desearch.ai/web/extract?url=https%3A%2F%2Fdesearch.ai&format=text&js=true&wait=250'
    );
    expect(mockedFetch.mock.calls[1]?.[0]).toBe(
      'https://api.desearch.ai/web/crawl?url=https%3A%2F%2Fdesearch.ai&format=text'
    );
  });

  it('requests markdown', async () => {
    mockResponse({ body: '# Desearch', contentType: 'text/markdown' });

    const client = new Desearch('test-key');
    await expect(
      client.extract({ url: 'https://desearch.ai', format: 'markdown' })
    ).resolves.toBe('# Desearch');

    expect(mockedFetch.mock.calls[0]?.[0]).toBe(
      'https://api.desearch.ai/web/extract?url=https%3A%2F%2Fdesearch.ai&format=markdown'
    );
  });

  it('sends full_page for all visible text', async () => {
    mockResponse({ body: 'every section', contentType: 'text/plain' });

    const client = new Desearch('test-key');
    await expect(
      client.extract({ url: 'https://desearch.ai', format: 'text', full_page: true })
    ).resolves.toBe('every section');

    expect(mockedFetch.mock.calls[0]?.[0]).toBe(
      'https://api.desearch.ai/web/extract?url=https%3A%2F%2Fdesearch.ai&format=text&full_page=true'
    );
  });

  it('returns data and parsed cost metadata when explicitly opted in', async () => {
    const payload = {
      data: [
        {
          title: 'Desearch',
          snippet: 'AI search',
          link: 'https://desearch.ai',
        },
      ],
    };
    mockResponse({
      body: payload,
      headers: {
        'X-Desearch-Cost-Usd': '2.5',
        'X-Desearch-Usage-Count': '3',
        'X-Desearch-Service': 'web-search',
        'X-Desearch-Currency': 'USD',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.webSearch({ query: 'desearch' }, { includeMetadata: true })
    ).resolves.toEqual({
      data: payload,
      metadata: {
        costUsd: 2.5,
        usageCount: 3,
        service: 'web-search',
        currency: 'USD',
      },
    });
  });

  it('returns metadata wrappers for JSON array endpoints when explicitly opted in', async () => {
    const payload = [
      {
        id: '1',
        text: 'hello',
        reply_count: 0,
        retweet_count: 0,
        like_count: 0,
        quote_count: 0,
        bookmark_count: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    mockResponse({
      body: payload,
      headers: {
        'X-Desearch-Cost-Usd': '1.75',
        'X-Desearch-Usage-Count': '2',
        'X-Desearch-Service': 'twitter-urls',
        'X-Desearch-Currency': 'USD',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.xPostsByUrls(
        { urls: ['https://x.com/desearch/status/1'] },
        { includeMetadata: true }
      )
    ).resolves.toEqual({
      data: payload,
      metadata: {
        costUsd: 1.75,
        usageCount: 2,
        service: 'twitter-urls',
        currency: 'USD',
      },
    });
  });

  it('returns undefined metadata fields for missing or malformed headers without breaking successful calls', async () => {
    mockResponse({
      body: 'plain crawled page',
      contentType: 'text/plain',
      headers: {
        'X-Desearch-Cost-Usd': 'not-a-number',
        'X-Desearch-Usage-Count': 'NaN',
        'X-Desearch-Service': '',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.webCrawl({ url: 'https://desearch.ai' }, { includeMetadata: true })
    ).resolves.toEqual({
      data: 'plain crawled page',
      metadata: {},
    });
  });
});

const TASK_ID = '7f8c2a4e-1b2d-4c3e-9f00-123456789abc';

function peopleTask(overrides: Partial<PeopleTask> = {}): PeopleTask {
  return {
    task_id: TASK_ID,
    search_type: 'tiktok_creator_search',
    platform: 'tiktok',
    status: 'queued',
    stage: null,
    query: 'Skincare creators who review sunscreen',
    count: 25,
    result_count: 0,
    metadata: {},
    interpreted: null,
    progress: {},
    errors: [],
    reserved_cost_usd: 1.25,
    final_cost_usd: null,
    created_at: '2026-10-17T10:00:00+00:00',
    links: {
      self: `/desearch/people/tasks/${TASK_ID}`,
      results: `/desearch/people/tasks/${TASK_ID}/results`,
      export: `/desearch/people/tasks/${TASK_ID}/export`,
    },
    ...overrides,
  };
}

function person(handle: string): Person {
  return {
    id: `tiktok:${handle}`,
    platform: 'tiktok',
    handle,
    url: `https://www.tiktok.com/@${handle}`,
    metrics: { followers: 12000 },
    links: [],
    contacts: [{ type: 'email', value: `${handle}@example.com` }],
    evidence: [],
    score: {
      value: 82,
      matched_signals: [],
      profile_fit: [],
      buying_triggers: [],
      evidence: [],
      reasons: [],
      concerns: [],
    },
  };
}

function fetchCall(index: number) {
  const [url, init] = mockedFetch.mock.calls[index] as [
    string,
    { method: string; headers: Record<string, string>; body?: string }
  ];
  return { url, ...init };
}

describe('People Search', () => {
  const API = 'https://api.desearch.ai';

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts an X Profile Search with the Idempotency-Key header and returns the task with its reserved cost', async () => {
    const created = {
      ...peopleTask({ search_type: 'x_profile_search', platform: 'x' }),
      cost_usd: 1,
      usage_count: 25,
      service: 'x_profile_search',
      currency: 'USD',
    };
    mockResponse({ body: created, status: 202 });

    const client = new Desearch('test-key');
    const payload = {
      query: 'Indie hackers building in public who share their MRR',
      count: 25,
      min_score: 60,
      exclude: ['already_contacted'],
      filters: { min_followers: 200, verified_only: true, countries: ['US'] },
    };
    await expect(
      client.xProfileSearch(payload, { idempotencyKey: 'run-42' })
    ).resolves.toEqual(created);

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/people/search/x`);
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'run-42',
    });
    expect(JSON.parse(call.body!)).toEqual(payload);
  });

  it('posts YouTube, LinkedIn and TikTok searches to their routes without an Idempotency-Key by default', async () => {
    mockResponse({ body: peopleTask({ platform: 'youtube' }), status: 202 });
    mockResponse({ body: peopleTask({ platform: 'linkedin' }), status: 202 });
    mockResponse({ body: peopleTask(), status: 202 });

    const client = new Desearch('test-key');
    await client.youtubeCreatorSearch({
      query: 'Fitness creators who review supplements',
      filters: {
        min_subscribers: 10000,
        max_subscribers: 500000,
        require_contact: true,
      },
    });
    await client.linkedinProfileSearch({
      query: 'Heads of sales at fintech startups who post about outbound',
      filters: { countries: ['United States', 'United Kingdom'] },
    });
    await client.tiktokCreatorSearch({
      query: 'Skincare creators who review sunscreen',
      count: 10,
      filters: { min_followers: 10000, require_contact: true },
    });

    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/people/search/youtube`,
      `${API}/desearch/people/search/linkedin`,
      `${API}/desearch/people/search/tiktok`,
    ]);
    for (let i = 0; i < 3; i += 1) {
      const call = fetchCall(i);
      expect(call.method).toBe('POST');
      expect(call.headers).toEqual({
        Authorization: 'test-key',
        'Content-Type': 'application/json',
      });
    }
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      query: 'Heads of sales at fintech startups who post about outbound',
      filters: { countries: ['United States', 'United Kingdom'] },
    });
    expect(JSON.parse(fetchCall(2).body!)).toEqual({
      query: 'Skincare creators who review sunscreen',
      count: 10,
      filters: { min_followers: 10000, require_contact: true },
    });
  });

  it('returns search cost metadata from headers when opted in, alongside the Idempotency-Key', async () => {
    const created = peopleTask();
    mockResponse({
      body: created,
      status: 202,
      headers: {
        'X-Desearch-Cost-Usd': '1.25',
        'X-Desearch-Usage-Count': '25',
        'X-Desearch-Service': 'tiktok_creator_search',
        'X-Desearch-Currency': 'USD',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.tiktokCreatorSearch(
        { query: 'Skincare creators who review sunscreen' },
        { includeMetadata: true, idempotencyKey: 'run-43' }
      )
    ).resolves.toEqual({
      data: created,
      metadata: {
        costUsd: 1.25,
        usageCount: 25,
        service: 'tiktok_creator_search',
        currency: 'USD',
      },
    });
    expect(fetchCall(0).headers['Idempotency-Key']).toBe('run-43');
  });

  it('surfaces a failed search as the standard HTTP error', async () => {
    mockResponse({
      body: '{"detail":"Not enough credits"}',
      ok: false,
      status: 402,
    });

    const client = new Desearch('test-key');
    await expect(
      client.xProfileSearch({ query: 'devtools founders' })
    ).rejects.toThrow('HTTP 402: {"detail":"Not enough credits"}');
  });

  it('lists tasks with platform, a comma-separated status list, limit and cursor', async () => {
    const list = { tasks: [peopleTask()], next_cursor: 'abc' };
    mockResponse({ body: list });
    mockResponse({ body: { tasks: [], next_cursor: null } });

    const client = new Desearch('test-key');
    await expect(
      client.listPeopleTasks({
        platform: 'tiktok',
        status: ['running', 'paused'],
        limit: 10,
        cursor: 'xyz',
      })
    ).resolves.toEqual(list);
    await client.listPeopleTasks();

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks?platform=tiktok&status=running%2Cpaused&limit=10&cursor=xyz`
    );
    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(1).url).toBe(`${API}/desearch/people/tasks`);
  });

  it('sends metadata in the body of every search route and returns it on the task', async () => {
    const metadata = { workspace_id: 'ws_42', campaign: 'q4-outbound' };
    for (const platform of ['x', 'youtube', 'linkedin', 'tiktok'] as const) {
      mockResponse({ body: peopleTask({ platform, metadata }), status: 202 });
    }

    const client = new Desearch('test-key');
    const query = 'Heads of growth at devtools startups';
    const tasks = [
      await client.xProfileSearch({ query, metadata }),
      await client.youtubeCreatorSearch({ query, metadata }),
      await client.linkedinProfileSearch({ query, metadata }),
      await client.tiktokCreatorSearch({ query, count: 5, metadata }),
    ];

    for (const task of tasks) {
      expect(task.metadata).toEqual(metadata);
    }
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/people/search/x`,
      `${API}/desearch/people/search/youtube`,
      `${API}/desearch/people/search/linkedin`,
      `${API}/desearch/people/search/tiktok`,
    ]);
    expect(JSON.parse(fetchCall(0).body!)).toEqual({ query, metadata });
    expect(JSON.parse(fetchCall(3).body!)).toEqual({
      query,
      count: 5,
      metadata,
    });
  });

  it('leaves metadata out of the search body when it is not given', async () => {
    mockResponse({ body: peopleTask(), status: 202 });

    const client = new Desearch('test-key');
    const task = await client.tiktokCreatorSearch({
      query: 'Skincare creators',
    });

    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      query: 'Skincare creators',
    });
    expect(task.metadata).toEqual({});
  });

  it('lists tasks by metadata as metadata.<key>=<value> query params', async () => {
    const list = {
      tasks: [peopleTask({ metadata: { campaign: 'q4 outbound & more' } })],
      next_cursor: null,
    };
    mockResponse({ body: list });
    mockResponse({ body: { tasks: [], next_cursor: null } });

    const client = new Desearch('test-key');
    await expect(
      client.listPeopleTasks({
        platform: 'tiktok',
        status: ['completed', 'partial'],
        limit: 5,
        metadata: { campaign: 'q4 outbound & more', 'team.id': 't-1' },
      })
    ).resolves.toEqual(list);
    await client.listPeopleTasks({ metadata: {} });

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks?platform=tiktok&status=completed%2Cpartial&limit=5&metadata.campaign=q4+outbound+%26+more&metadata.team.id=t-1`
    );
    expect(fetchCall(1).url).toBe(`${API}/desearch/people/tasks`);
    const params = new URL(fetchCall(0).url).searchParams;
    expect(params.get('metadata.campaign')).toBe('q4 outbound & more');
    expect(params.has('metadata')).toBe(false);
  });

  it('surfaces a rejected metadata filter as the standard HTTP error', async () => {
    mockResponse({
      body: '{"detail":"At most 3 metadata filters"}',
      ok: false,
      status: 400,
    });

    const client = new Desearch('test-key');
    await expect(
      client.listPeopleTasks({
        metadata: { a: '1', b: '2', c: '3', d: '4' },
      })
    ).rejects.toThrow('HTTP 400: {"detail":"At most 3 metadata filters"}');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks?metadata.a=1&metadata.b=2&metadata.c=3&metadata.d=4`
    );
  });

  it('gets one task by id', async () => {
    const task = peopleTask({ status: 'running', stage: 'searching' });
    mockResponse({ body: task });

    const client = new Desearch('test-key');
    await expect(client.getPeopleTask({ task_id: TASK_ID })).resolves.toEqual(
      task
    );

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/people/tasks/${TASK_ID}`);
    expect(call.method).toBe('GET');
    expect(call.body).toBeUndefined();
    expect(call.headers).toEqual({ Authorization: 'test-key' });
  });

  it('reads a results page with cursor and limit, keeping task_id in the path only', async () => {
    const page = {
      task_id: TASK_ID,
      status: 'running',
      results: [person('glowwithmia')],
      next_cursor: '7',
      has_more: false,
    };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    await expect(
      client.getPeopleResults({ task_id: TASK_ID, cursor: '3', limit: 50 })
    ).resolves.toEqual(page);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks/${TASK_ID}/results?cursor=3&limit=50`
    );
  });

  it.each([
    ['pausePeopleTask', 'pause', 'paused'],
    ['resumePeopleTask', 'resume', 'queued'],
    ['cancelPeopleTask', 'cancel', 'cancelled'],
  ] as const)(
    '%s posts to the %s route without a body',
    async (method, action, status) => {
      const task = peopleTask({ status });
      mockResponse({ body: task });

      const client = new Desearch('test-key');
      await expect(client[method]({ task_id: TASK_ID })).resolves.toEqual(task);

      const call = fetchCall(0);
      expect(call.url).toBe(
        `${API}/desearch/people/tasks/${TASK_ID}/${action}`
      );
      expect(call.method).toBe('POST');
      expect(call.body).toBeUndefined();
      expect(call.headers).toEqual({ Authorization: 'test-key' });
    }
  );

  it('throws PeopleTaskConflictError with the current task when a control action is refused (409)', async () => {
    const current = peopleTask({ status: 'completed' });
    const body = JSON.stringify({
      detail: 'This search has already ended.',
      task: current,
    });
    mockResponse({ body, ok: false, status: 409 });

    const client = new Desearch('test-key');
    const error = await client
      .cancelPeopleTask({ task_id: TASK_ID })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(PeopleTaskConflictError);
    expect(error).toBeInstanceOf(Error);
    const conflict = error as PeopleTaskConflictError;
    expect(conflict.name).toBe('PeopleTaskConflictError');
    expect(conflict.status).toBe(409);
    expect(conflict.detail).toBe('This search has already ended.');
    expect(conflict.task).toEqual(current);
    expect(conflict.message).toBe(`HTTP 409: ${body}`);
  });

  it('keeps the plain HTTP error for other control failures', async () => {
    mockResponse({
      body: '{"detail":"Task not found"}',
      ok: false,
      status: 404,
    });
    mockResponse({ body: 'not json', ok: false, status: 409 });

    const client = new Desearch('test-key');
    const notFound = await client
      .pausePeopleTask({ task_id: TASK_ID })
      .catch((caught: unknown) => caught);
    expect(notFound).not.toBeInstanceOf(PeopleTaskConflictError);
    expect((notFound as Error).message).toBe(
      'HTTP 404: {"detail":"Task not found"}'
    );

    const unparsable = await client
      .resumePeopleTask({ task_id: TASK_ID })
      .catch((caught: unknown) => caught);
    expect(unparsable).not.toBeInstanceOf(PeopleTaskConflictError);
    expect((unparsable as Error).message).toBe('HTTP 409: not json');
  });

  it('exports task results as CSV text with result filters as query params', async () => {
    const csv =
      'handle,name,url,score\nglowwithmia,Mia,https://www.tiktok.com/@glowwithmia,82\n';
    mockResponse({ body: csv, contentType: 'text/csv; charset=utf-8' });

    const client = new Desearch('test-key');
    await expect(
      client.exportPeopleResults({
        task_id: TASK_ID,
        format: 'csv',
        has: ['email', 'instagram'],
        min_audience: 1000,
        max_audience: 500000,
        min_score: 60,
        location: 'united states',
        verified: true,
      })
    ).resolves.toBe(csv);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks/${TASK_ID}/export?format=csv&has=email%2Cinstagram&min_audience=1000&max_audience=500000&min_score=60&location=united+states&verified=true`
    );
  });

  it('skips empty and null result filters', async () => {
    mockResponse({ body: '', contentType: 'application/x-ndjson' });

    const client = new Desearch('test-key');
    await client.exportPeopleResults({
      task_id: TASK_ID,
      format: 'jsonl',
      has: [],
      location: null,
      min_score: undefined,
    });
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks/${TASK_ID}/export?format=jsonl`
    );
  });

  it('lists the profiles library with search, sort, paging and filters', async () => {
    const page = {
      profiles: [
        {
          ...person('glowwithmia'),
          found_by: {
            task_id: TASK_ID,
            query: 'Skincare creators who review sunscreen',
            found_at: '2026-10-17T10:05:00+00:00',
            times_found: 2,
          },
        },
      ],
      total: 1,
      next_cursor: null,
    };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    await expect(
      client.listPeopleProfiles({
        platform: 'tiktok',
        q: 'sunscreen',
        sort: 'audience',
        limit: 20,
        cursor: '40',
        has: ['email'],
        min_score: 70,
      })
    ).resolves.toEqual(page);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/profiles?platform=tiktok&q=sunscreen&sort=audience&limit=20&cursor=40&has=email&min_score=70`
    );
    expect(fetchCall(0).method).toBe('GET');
  });

  it('exports the profiles library as JSON Lines text', async () => {
    const jsonl = '{"handle":"glowwithmia"}\n';
    mockResponse({ body: jsonl, contentType: 'application/x-ndjson' });

    const client = new Desearch('test-key');
    await expect(
      client.exportPeopleProfiles({
        platform: 'youtube',
        format: 'jsonl',
        sort: 'recent',
        has: ['email', 'website'],
        min_audience: 10000,
      })
    ).resolves.toBe(jsonl);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/profiles/export?platform=youtube&format=jsonl&sort=recent&has=email%2Cwebsite&min_audience=10000`
    );
  });

  it('waits for a task to end, reporting every poll', async () => {
    mockResponse({ body: peopleTask({ status: 'queued' }) });
    mockResponse({ body: peopleTask({ status: 'running', result_count: 4 }) });
    const done = peopleTask({
      status: 'completed',
      result_count: 9,
      final_cost_usd: 0.45,
    });
    mockResponse({ body: done });

    const client = new Desearch('test-key');
    const seen: string[] = [];
    await expect(
      client.waitForPeopleTask(peopleTask(), {
        intervalMs: 0,
        onProgress: (task) => seen.push(task.status),
      })
    ).resolves.toEqual(done);

    expect(seen).toEqual(['queued', 'running', 'completed']);
    expect(mockedFetch).toHaveBeenCalledTimes(3);
    expect(fetchCall(2).url).toBe(`${API}/desearch/people/tasks/${TASK_ID}`);
  });

  it.each(['partial', 'failed', 'cancelled', 'expired'] as const)(
    'stops waiting on %s',
    async (status) => {
      mockResponse({ body: peopleTask({ status }) });

      const client = new Desearch('test-key');
      await expect(
        client.waitForPeopleTask({ task_id: TASK_ID })
      ).resolves.toMatchObject({ status });
      expect(mockedFetch).toHaveBeenCalledTimes(1);
    }
  );

  it('polls on the interval and times out when the task does not end', async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 4; i += 1) {
      mockResponse({ body: peopleTask({ status: 'paused' }) });
    }

    const client = new Desearch('test-key');
    const waiting = client.waitForPeopleTask(
      { task_id: TASK_ID },
      { intervalMs: 1000, timeoutMs: 2500 }
    );
    const assertion = expect(waiting).rejects.toThrow(
      `Timed out after 2500ms waiting for People Search task ${TASK_ID} (status: paused)`
    );
    await vi.advanceTimersByTimeAsync(3000);
    await assertion;

    // Polls at 0, 1000, 2000 and a last one at the 2500 ms deadline.
    expect(mockedFetch).toHaveBeenCalledTimes(4);
  });

  it('iterates over every results page by following next_cursor', async () => {
    const pages = [
      {
        task_id: TASK_ID,
        status: 'completed',
        results: [person('a'), person('b')],
        next_cursor: '2',
        has_more: true,
      },
      {
        task_id: TASK_ID,
        status: 'completed',
        results: [person('c'), person('d')],
        next_cursor: '4',
        has_more: true,
      },
      {
        task_id: TASK_ID,
        status: 'completed',
        results: [person('e')],
        next_cursor: '5',
        has_more: false,
      },
    ];
    for (const page of pages) {
      mockResponse({ body: page });
    }

    const client = new Desearch('test-key');
    const handles: string[] = [];
    let lastCursor = '';
    // A whole task object works: only cursor and limit go in the query.
    for await (const page of client.iterPeopleResultPages({
      ...peopleTask({ status: 'completed' }),
      limit: 2,
    })) {
      handles.push(...page.results.map((result) => result.handle));
      lastCursor = page.next_cursor;
    }

    expect(handles).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(lastCursor).toBe('5');
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/people/tasks/${TASK_ID}/results?limit=2`,
      `${API}/desearch/people/tasks/${TASK_ID}/results?cursor=2&limit=2`,
      `${API}/desearch/people/tasks/${TASK_ID}/results?cursor=4&limit=2`,
    ]);
  });

  it('starts iterating from a saved cursor and stops after a page without more results', async () => {
    mockResponse({
      body: {
        task_id: TASK_ID,
        status: 'running',
        results: [],
        next_cursor: '5',
        has_more: false,
      },
    });

    const client = new Desearch('test-key');
    const pages = [];
    for await (const page of client.iterPeopleResultPages({
      task_id: TASK_ID,
      cursor: '5',
    })) {
      pages.push(page);
    }

    expect(pages).toHaveLength(1);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/people/tasks/${TASK_ID}/results?cursor=5`
    );
  });

  it('returns why a task ended, whether a budget limited it, and its warnings', async () => {
    const finished = peopleTask({
      search_type: 'linkedin_profile_search',
      platform: 'linkedin',
      status: 'completed',
      count: 5,
      result_count: 5,
      final_cost_usd: 0.25,
      completion_reason: 'count_reached',
      coverage_limited: false,
      warnings: [
        {
          code: 'partial_enrichment',
          platform: 'linkedin',
          attempted: 20,
          enriched: 13,
          failed: 7,
          by_reason: { not_found: 7 },
          message:
            '7 of 20 LinkedIn profiles could not be read after search; those candidates were scored on search data only, and results among them have attributes.enrichment = "failed".',
        },
      ],
    });
    const limited = peopleTask({
      status: 'completed',
      count: 50,
      result_count: 12,
      completion_reason: 'cost_limit',
      coverage_limited: true,
      warnings: [],
    });
    mockResponse({ body: finished });
    mockResponse({ body: { tasks: [limited], next_cursor: null } });

    const client = new Desearch('test-key');
    const task = await client.getPeopleTask({ task_id: TASK_ID });
    expect(task).toEqual(finished);
    expect(task.completion_reason).toBe('count_reached');
    expect(task.coverage_limited).toBe(false);
    const [warning] = task.warnings ?? [];
    expect(warning.code).toBe('partial_enrichment');
    expect(warning.by_reason).toEqual({ not_found: 7 });

    const { tasks } = await client.listPeopleTasks({ status: 'completed' });
    expect(tasks[0].completion_reason).toBe('cost_limit');
    expect(tasks[0].coverage_limited).toBe(true);
    expect(tasks[0].warnings).toEqual([]);
  });

  it('keeps a running task without a completion reason', async () => {
    const running = peopleTask({
      status: 'running',
      stage: 'processing',
      completion_reason: null,
      coverage_limited: false,
      warnings: [],
    });
    mockResponse({ body: running });

    const client = new Desearch('test-key');
    const task = await client.getPeopleTask({ task_id: TASK_ID });
    expect(task.completion_reason).toBeNull();
  });

  it('returns criteria checks, fully_verified and the enrichment flag on results', async () => {
    const verified: Person = {
      ...person('ana-khutsishvili'),
      platform: 'linkedin',
      attributes: {
        headline: 'Software Engineer at EPAM Systems',
        company: 'EPAM Systems',
        enrichment: 'ok',
      },
      score: {
        ...person('ana-khutsishvili').score!,
        criteria_checks: [
          {
            criterion: 'Profile fit: Software Engineer based in Georgia',
            verdict: 'met',
            quote: 'Software Engineer at EPAM Systems',
            source_url: 'https://www.linkedin.com/in/ana-khutsishvili',
            reason: 'Role and Tbilisi location supplied.',
          },
        ],
        fully_verified: true,
      },
    };
    const unread: Person = {
      ...person('nino'),
      platform: 'linkedin',
      attributes: { enrichment: 'failed', enrichment_error: 'not_found' },
      score: {
        ...person('nino').score!,
        criteria_checks: [
          {
            criterion: 'Profile fit: Software Engineer based in Georgia',
            verdict: 'unknown',
            quote: null,
            source_url: null,
            reason: 'No current location in the profile.',
          },
        ],
        fully_verified: false,
      },
    };
    const page = {
      task_id: TASK_ID,
      status: 'completed',
      results: [verified, unread],
      next_cursor: '2',
      has_more: false,
    };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    const { results } = await client.getPeopleResults({ task_id: TASK_ID });
    expect(results).toEqual(page.results);
    expect(results.map((r) => r.score?.fully_verified)).toEqual([true, false]);
    expect(results.map((r) => r.attributes?.enrichment)).toEqual([
      'ok',
      'failed',
    ]);
    expect(results[1].attributes?.enrichment_error).toBe('not_found');
    expect(
      unverifiedCriteria(results[1].score).map((check) => check.criterion)
    ).toEqual(['Profile fit: Software Engineer based in Georgia']);
    expect(unverifiedCriteria(results[0].score)).toEqual([]);
  });

  it('lists unverified criteria like the CSV column: unmet criteria and disqualifiers that apply', () => {
    const checks: PeopleCriterionCheck[] = [
      {
        criterion: 'Profile fit: Heads of sales at fintech startups',
        verdict: 'met',
        quote: 'Head of Sales at Ramp',
      },
      { criterion: 'Topic signal: outbound', verdict: 'unknown', reason: '' },
      {
        criterion: 'Evidence quality: posts about pipeline',
        verdict: 'not_met',
      },
      {
        criterion: 'Disqualifier: exclude agencies',
        verdict: 'met',
        quote: 'our agency',
      },
      { criterion: 'Disqualifier: exclude students', verdict: 'unknown' },
      { criterion: 'Disqualifier: recruiters', verdict: 'not_met' },
    ];
    const score = { ...person('a').score!, criteria_checks: checks };
    expect(unverifiedCriteria(score).map((check) => check.criterion)).toEqual([
      'Topic signal: outbound',
      'Evidence quality: posts about pipeline',
      'Disqualifier: exclude agencies',
    ]);
    expect(unverifiedCriteria(person('a').score)).toEqual([]);
    expect(unverifiedCriteria(null)).toEqual([]);
    expect(unverifiedCriteria(undefined)).toEqual([]);
  });

  it('uses is_disqualifier when the check has it, and the keyword rule when it does not', () => {
    const score = {
      ...person('a').score!,
      criteria_checks: [
        // The flag wins over the wording, both ways.
        {
          criterion: 'Profile fit: excluding agencies is fine',
          verdict: 'met',
          is_disqualifier: false,
        },
        {
          criterion: 'Agency owners',
          verdict: 'met',
          is_disqualifier: true,
        },
        {
          criterion: 'Disqualifier: students',
          verdict: 'unknown',
          is_disqualifier: true,
        },
        // No flag (scored before it existed) or null: the keyword rule.
        { criterion: 'Disqualifier: recruiters', verdict: 'met' },
        {
          criterion: 'Not qualified leads',
          verdict: 'met',
          is_disqualifier: null,
        },
        { criterion: 'Topic signal: excludes nothing', verdict: 'met' },
      ] as PeopleCriterionCheck[],
    };
    expect(unverifiedCriteria(score).map((check) => check.criterion)).toEqual([
      'Agency owners',
      'Disqualifier: recruiters',
      'Not qualified leads',
    ]);
  });

  it('reads results scored before criteria checks existed', async () => {
    const page = {
      task_id: TASK_ID,
      status: 'completed',
      results: [person('glowwithmia')],
      next_cursor: '1',
      has_more: false,
    };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    const [result] = (await client.getPeopleResults({ task_id: TASK_ID }))
      .results;
    expect(result.score?.criteria_checks).toBeUndefined();
    expect(result.score?.fully_verified).toBeUndefined();
    expect(result.attributes).toBeUndefined();
  });

  it('types the new task and result fields to the values the API returns', () => {
    // Type-only checks: compiled by `tsc --noEmit`, never run against the API.
    const reason: PeopleCompletionReason = 'candidate_budget';
    // @ts-expect-error stop_reason values such as no_more_queries are not completion reasons
    const internal: PeopleCompletionReason = 'no_more_queries';
    const check: PeopleCriterionCheck = {
      criterion: 'Topic signal: coding or development work',
      verdict: 'not_met',
      reason: 'Posts are about marketing.',
    };
    // @ts-expect-error verdicts are met, not_met or unknown
    const badVerdict: PeopleCriterionVerdict = 'maybe';
    const warning: PeopleTaskWarning = { code: 'partial_enrichment' };
    const attributes: PersonAttributes = {
      enrichment: 'failed',
      enrichment_error: 'rate_limited',
      region: 'US',
    };
    // @ts-expect-error enrichment is ok or failed
    const badEnrichment: PersonAttributes = { enrichment: 'partial' };
    expect([
      reason,
      internal,
      check,
      badVerdict,
      warning,
      attributes,
      badEnrichment,
    ]).toHaveLength(7);
  });

  it('types the has filter to the channels the API accepts', () => {
    const client = new Desearch('test-key');
    // Type-only checks: these calls are never awaited or sent.
    const typed = () =>
      client.exportPeopleResults({
        task_id: TASK_ID,
        // @ts-expect-error fax is not a People Search channel
        has: ['fax'],
      });
    const tiktok = () =>
      client.tiktokCreatorSearch({
        query: 'Skincare creators',
        // @ts-expect-error TikTok Creator Search has no countries filter
        filters: { countries: ['US'] },
      });
    expect(typeof typed).toBe('function');
    expect(typeof tiktok).toBe('function');
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('Social routes (TikTok, Facebook, Instagram)', () => {
  const API = 'https://api.desearch.ai';
  const PAGE = { count: 3, cursor: 'c1' };

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it.each([
    {
      name: 'tiktokSearch',
      call: (c: Desearch) =>
        c.tiktokSearch({ query: 'bittensor', count: 3, sort: 'latest' }),
      path: '/desearch/tiktok/search',
      body: { query: 'bittensor', count: 3, sort: 'latest' },
    },
    {
      name: 'facebookSearch',
      call: (c: Desearch) => c.facebookSearch({ query: 'running shoes' }),
      path: '/desearch/facebook/search',
      body: { query: 'running shoes' },
    },
    {
      name: 'facebookSearch (sort)',
      call: (c: Desearch) =>
        c.facebookSearch({ query: 'ChatGPT', count: 2, sort: 'recent' }),
      path: '/desearch/facebook/search',
      body: { query: 'ChatGPT', count: 2, sort: 'recent' },
    },
    {
      name: 'instagramSearch',
      call: (c: Desearch) => c.instagramSearch({ query: 'nasa', count: 2 }),
      path: '/desearch/instagram/search',
      body: { query: 'nasa', count: 2 },
    },
  ])('$name posts its JSON body to $path', async ({ call, path, body }) => {
    mockResponse({ body: [] });

    const client = new Desearch('test-key');
    await expect(call(client)).resolves.toEqual([]);

    const sent = fetchCall(0);
    expect(sent.url).toBe(`${API}${path}`);
    expect(sent.method).toBe('POST');
    expect(sent.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(sent.body!)).toEqual(body);
  });

  it.each([
    {
      name: 'tiktokPostById',
      call: (c: Desearch) => c.tiktokPostById({ id: '7637904247849372948' }),
      url: '/desearch/tiktok/post/7637904247849372948',
    },
    {
      name: 'tiktokProfile',
      call: (c: Desearch) => c.tiktokProfile({ username: 'tiktok' }),
      url: '/desearch/tiktok/profile/tiktok',
    },
    {
      name: 'tiktokProfilePosts',
      call: (c: Desearch) =>
        c.tiktokProfilePosts({ username: 'tiktok', ...PAGE }),
      url: '/desearch/tiktok/profile/tiktok/posts?count=3&cursor=c1',
    },
    {
      name: 'tiktokComments',
      call: (c: Desearch) =>
        c.tiktokComments({ video_id: '7637904247849372948', ...PAGE }),
      url: '/desearch/tiktok/comments/7637904247849372948?count=3&cursor=c1',
    },
    {
      name: 'tiktokHashtag',
      call: (c: Desearch) => c.tiktokHashtag({ tag: 'ai', ...PAGE }),
      url: '/desearch/tiktok/hashtag/ai?count=3&cursor=c1',
    },
    {
      name: 'tiktokTrending',
      call: (c: Desearch) => c.tiktokTrending({ region: 'GB', count: 2 }),
      url: '/desearch/tiktok/trending?region=GB&count=2',
    },
    {
      name: 'tiktokTrending (no params)',
      call: (c: Desearch) => c.tiktokTrending(),
      url: '/desearch/tiktok/trending',
    },
    {
      name: 'facebookPostById',
      call: (c: Desearch) => c.facebookPostById({ id: '1040495851972958' }),
      url: '/desearch/facebook/post/1040495851972958',
    },
    {
      name: 'facebookProfile',
      call: (c: Desearch) => c.facebookProfile({ profile_id: 'facebook' }),
      url: '/desearch/facebook/profile/facebook',
    },
    {
      name: 'facebookProfilePosts',
      call: (c: Desearch) =>
        c.facebookProfilePosts({ profile_id: 'facebook', ...PAGE }),
      url: '/desearch/facebook/profile/facebook/posts?count=3&cursor=c1',
    },
    {
      name: 'facebookComments',
      call: (c: Desearch) =>
        c.facebookComments({ post_id: '1040495851972958', ...PAGE }),
      url: '/desearch/facebook/comments/1040495851972958?count=3&cursor=c1',
    },
    {
      name: 'facebookHashtag',
      call: (c: Desearch) => c.facebookHashtag({ tag: 'ai', ...PAGE }),
      url: '/desearch/facebook/hashtag/ai?count=3&cursor=c1',
    },
    {
      name: 'instagramMedia',
      call: (c: Desearch) => c.instagramMedia({ id: 'DeuOR-CjKE9' }),
      url: '/desearch/instagram/media/DeuOR-CjKE9',
    },
    {
      name: 'instagramProfile',
      call: (c: Desearch) => c.instagramProfile({ username: 'instagram' }),
      url: '/desearch/instagram/profile/instagram',
    },
    {
      name: 'instagramProfilePosts',
      call: (c: Desearch) =>
        c.instagramProfilePosts({ username: 'instagram', ...PAGE }),
      url: '/desearch/instagram/profile/instagram/posts?count=3&cursor=c1',
    },
    {
      name: 'instagramComments',
      call: (c: Desearch) =>
        c.instagramComments({ shortcode: 'DeuOR-CjKE9', ...PAGE }),
      url: '/desearch/instagram/comments/DeuOR-CjKE9?count=3&cursor=c1',
    },
    {
      name: 'instagramHashtag',
      call: (c: Desearch) => c.instagramHashtag({ tag: 'ai', ...PAGE }),
      url: '/desearch/instagram/hashtag/ai?count=3&cursor=c1',
    },
  ])('$name sends GET $url', async ({ call, url }) => {
    const payload = { id: '1' };
    mockResponse({ body: payload });

    const client = new Desearch('test-key');
    await expect(call(client)).resolves.toEqual(payload);

    const sent = fetchCall(0);
    expect(sent.url).toBe(`${API}${url}`);
    expect(sent.method).toBe('GET');
    expect(sent.body).toBeUndefined();
    expect(sent.headers).toEqual({ Authorization: 'test-key' });
  });

  it('leaves unset count and cursor out of the query and the path params out of it entirely', async () => {
    mockResponse({ body: [] });
    mockResponse({ body: [] });

    const client = new Desearch('test-key');
    await client.instagramHashtag({ tag: 'ai' });
    await client.facebookComments({ post_id: '1', count: 5, cursor: null });

    expect(fetchCall(0).url).toBe(`${API}/desearch/instagram/hashtag/ai`);
    expect(fetchCall(1).url).toBe(
      `${API}/desearch/facebook/comments/1?count=5`
    );
  });

  it('URL-encodes path params, so IDs and post URLs that contain / reach the {id:path} routes as one value', async () => {
    for (let i = 0; i < 6; i += 1) {
      mockResponse({ body: {} });
    }

    const client = new Desearch('test-key');
    const fbId = 'Meta/posts/1040495851972958';
    const igUrl = 'https://www.instagram.com/reel/DYMavICJUCU/';
    const ttUrl = 'https://www.tiktok.com/@tiktok/video/7637904247849372948';
    await client.facebookPostById({ id: fbId });
    await client.facebookComments({ post_id: fbId });
    await client.instagramMedia({ id: igUrl });
    await client.tiktokPostById({ id: ttUrl });
    await client.tiktokComments({ video_id: ttUrl, count: 1 });
    await client.tiktokProfile({ username: 'a?b#c d' });

    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/facebook/post/Meta%2Fposts%2F1040495851972958`,
      `${API}/desearch/facebook/comments/Meta%2Fposts%2F1040495851972958`,
      `${API}/desearch/instagram/media/https%3A%2F%2Fwww.instagram.com%2Freel%2FDYMavICJUCU%2F`,
      `${API}/desearch/tiktok/post/https%3A%2F%2Fwww.tiktok.com%2F%40tiktok%2Fvideo%2F7637904247849372948`,
      `${API}/desearch/tiktok/comments/https%3A%2F%2Fwww.tiktok.com%2F%40tiktok%2Fvideo%2F7637904247849372948?count=1`,
      `${API}/desearch/tiktok/profile/a%3Fb%23c%20d`,
    ]);
    // The server decodes the path before routing: each value arrives unchanged.
    const lastSegment = (index: number) =>
      decodeURIComponent(
        new URL(fetchCall(index).url).pathname.split('/').pop()!
      );
    expect(lastSegment(0)).toBe(fbId);
    expect(lastSegment(2)).toBe(igUrl);
    expect(lastSegment(3)).toBe(ttUrl);
    expect(lastSegment(5)).toBe('a?b#c d');
    expect(new URL(fetchCall(5).url).search).toBe('');
  });

  it('sends a cursor back exactly as received, in the query of GET routes and the body of searches', async () => {
    const cursor =
      'eyJ2IjoxLCJyb3V0ZSI6Ii9kZXNlYXJjaC90aWt0b2svaGFzaHRhZyJ9.c2ln-_=';
    mockResponse({ body: [] });
    mockResponse({ body: [] });
    mockResponse({ body: [] });

    const client = new Desearch('test-key');
    await client.tiktokHashtag({ tag: 'ai', cursor });
    await client.tiktokSearch({ query: 'ai', count: 2, cursor });
    await client.facebookSearch({ query: 'ai', cursor });

    expect(new URL(fetchCall(0).url).searchParams.get('cursor')).toBe(cursor);
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      query: 'ai',
      count: 2,
      cursor,
    });
    expect(JSON.parse(fetchCall(2).body!).cursor).toBe(cursor);
  });

  it('returns the raw array by default even when a next cursor is present', async () => {
    const posts: TikTokPost[] = [{ id: '1', hashtags: ['ai'], mentions: [] }];
    mockResponse({
      body: posts,
      headers: { 'x-desearch-next-cursor': 'next-1' },
    });

    const client = new Desearch('test-key');
    await expect(client.tiktokHashtag({ tag: 'ai' })).resolves.toEqual(posts);
  });

  it('returns nextCursor and cost metadata from the headers when opted in', async () => {
    const posts = [{ id: '1' }, { id: '2' }];
    mockResponse({
      body: posts,
      headers: {
        'X-Desearch-Cost-Usd': '0.002',
        'X-Desearch-Usage-Count': '2',
        'X-Desearch-Service': 'tiktok',
        'X-Desearch-Currency': 'USD',
        'x-desearch-next-cursor': 'eyJ2IjoxfQ.c2ln',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.tiktokProfilePosts(
        { username: 'tiktok', count: 2 },
        { includeMetadata: true }
      )
    ).resolves.toEqual({
      data: posts,
      metadata: {
        costUsd: 0.002,
        usageCount: 2,
        service: 'tiktok',
        currency: 'USD',
        nextCursor: 'eyJ2IjoxfQ.c2ln',
      },
    });
  });

  it('leaves nextCursor out on the last page and when the header is empty', async () => {
    mockResponse({ body: [], headers: { 'X-Desearch-Usage-Count': '0' } });
    mockResponse({ body: [], headers: { 'x-desearch-next-cursor': '' } });

    const client = new Desearch('test-key');
    const last = await client.instagramComments(
      { shortcode: 'DeuOR-CjKE9' },
      { includeMetadata: true }
    );
    const empty = await client.facebookHashtag(
      { tag: 'ai' },
      { includeMetadata: true }
    );

    expect(last.metadata).toEqual({ usageCount: 0 });
    expect('nextCursor' in last.metadata).toBe(false);
    expect(empty.metadata).toEqual({});
  });

  it('pages through a list route by following nextCursor until it is absent', async () => {
    mockResponse({
      body: [{ id: 'a' }, { id: 'b' }],
      headers: { 'x-desearch-next-cursor': 'cur-1' },
    });
    mockResponse({
      body: [{ id: 'c' }],
      headers: { 'x-desearch-next-cursor': 'cur-2' },
    });
    mockResponse({ body: [{ id: 'd' }] });

    const client = new Desearch('test-key');
    const ids: (string | null | undefined)[] = [];
    let cursor: string | undefined;
    do {
      const { data, metadata } = await client.instagramProfilePosts(
        { username: 'instagram', count: 2, cursor },
        { includeMetadata: true }
      );
      ids.push(...data.map((media) => media.id));
      cursor = metadata.nextCursor;
    } while (cursor);

    expect(ids).toEqual(['a', 'b', 'c', 'd']);
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/instagram/profile/instagram/posts?count=2`,
      `${API}/desearch/instagram/profile/instagram/posts?count=2&cursor=cur-1`,
      `${API}/desearch/instagram/profile/instagram/posts?count=2&cursor=cur-2`,
    ]);
  });

  it('returns typed objects for the single-item routes', async () => {
    const profile = {
      id: '107955',
      username: 'tiktok',
      nickname: 'TikTok',
      verified: true,
      followers: 90000000,
      heart: 400000000,
    };
    const media = {
      id: '3234567890123456789',
      shortcode: 'DY79rTVS6OK',
      url: 'https://www.instagram.com/p/DY79rTVS6OK/',
      mediaType: 'image',
      author: { username: 'instagram', verified: true },
      stats: { likeCount: 5000, commentCount: 120 },
      hashtags: [],
      mentions: [],
      children: [],
    };
    mockResponse({ body: profile });
    mockResponse({ body: media });

    const client = new Desearch('test-key');
    const tt = await client.tiktokProfile({ username: 'tiktok' });
    const ig = await client.instagramMedia({ id: 'DY79rTVS6OK' });
    expect(tt.followers).toBe(90000000);
    expect(ig.author?.username).toBe('instagram');
    expect(ig.stats?.likeCount).toBe(5000);
  });

  it('surfaces an invalid cursor (422), a missing post (404) and a failed search as HTTP errors', async () => {
    mockResponse({
      body: '{"detail":"Invalid request parameters"}',
      ok: false,
      status: 422,
    });
    mockResponse({
      body: '{"detail":"Post not found"}',
      ok: false,
      status: 404,
    });
    mockResponse({
      body: '{"detail":"cursor is not supported on instagram search"}',
      ok: false,
      status: 422,
    });

    const client = new Desearch('test-key');
    await expect(
      client.tiktokComments({ video_id: '1', cursor: 'tampered' })
    ).rejects.toThrow('HTTP 422: {"detail":"Invalid request parameters"}');
    await expect(
      client.instagramComments({ shortcode: '3234567890123456789' })
    ).rejects.toThrow('HTTP 404: {"detail":"Post not found"}');
    await expect(client.instagramSearch({ query: 'nasa' })).rejects.toThrow(
      'HTTP 422: {"detail":"cursor is not supported on instagram search"}'
    );
  });

  it('wraps a transport failure as Unexpected Error', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('socket hang up'));

    const client = new Desearch('test-key');
    await expect(
      client.facebookProfile({ profile_id: 'facebook' })
    ).rejects.toThrow('Unexpected Error: socket hang up');
  });

  it('types the social requests to what each route accepts', () => {
    const client = new Desearch('test-key');
    // Type-only checks: these calls are never awaited or sent.
    const igSearch = () =>
      client.instagramSearch({
        query: 'nasa',
        // @ts-expect-error Instagram search does not paginate
        cursor: 'c1',
      });
    const trending = () =>
      client.tiktokTrending({
        region: 'US',
        // @ts-expect-error TikTok trending has no cursor
        cursor: 'c1',
      });
    // @ts-expect-error a profile lookup needs its username
    const profile = () => client.tiktokProfile({});
    const kind: InstagramSearchResultType = 'hashtag';
    // @ts-expect-error result types are profile, hashtag or media
    const badKind: InstagramSearchResultType = 'reel';
    expect([igSearch, trending, profile, kind, badKind]).toHaveLength(5);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('YouTube, Reddit and Threads', () => {
  const API = 'https://api.desearch.ai';

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it.each([
    {
      name: 'youtubeSearch',
      call: (c: Desearch) =>
        c.youtubeSearch({
          query: 'bittensor',
          type: 'videos',
          upload_date: 'this_month',
          sort_by: 'popular',
          duration: 'over_20_min',
          cursor: 'c1',
        }),
      path: '/desearch/youtube/search',
      body: {
        query: 'bittensor',
        type: 'videos',
        upload_date: 'this_month',
        sort_by: 'popular',
        duration: 'over_20_min',
        cursor: 'c1',
      },
    },
    {
      name: 'youtubeSearch (query only)',
      call: (c: Desearch) => c.youtubeSearch({ query: 'bittensor' }),
      path: '/desearch/youtube/search',
      body: { query: 'bittensor' },
    },
    {
      name: 'redditSearch',
      call: (c: Desearch) =>
        c.redditSearch({
          query: 'bittensor',
          sort: 'top',
          timeframe: 'week',
          cursor: 'c1',
        }),
      path: '/desearch/reddit/search',
      body: { query: 'bittensor', sort: 'top', timeframe: 'week', cursor: 'c1' },
    },
    {
      name: 'threadsSearch',
      call: (c: Desearch) =>
        c.threadsSearch({
          query: 'bittensor',
          start_date: '2026-01-01',
          end_date: '2026-10-30',
        }),
      path: '/desearch/threads/search',
      body: {
        query: 'bittensor',
        start_date: '2026-01-01',
        end_date: '2026-10-30',
      },
    },
    {
      name: 'threadsSearchUsers',
      call: (c: Desearch) => c.threadsSearchUsers({ query: 'zuck' }),
      path: '/desearch/threads/search/users',
      body: { query: 'zuck' },
    },
  ])('$name posts its JSON body to $path', async ({ call, path, body }) => {
    mockResponse({ body: [] });

    const client = new Desearch('test-key');
    await expect(call(client)).resolves.toEqual([]);

    const sent = fetchCall(0);
    expect(sent.url).toBe(`${API}${path}`);
    expect(sent.method).toBe('POST');
    expect(sent.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(sent.body!)).toEqual(body);
  });

  it.each([
    {
      name: 'youtubeVideo',
      call: (c: Desearch) => c.youtubeVideo({ id: 'dQw4w9WgXcQ' }),
      url: '/desearch/youtube/video/dQw4w9WgXcQ',
    },
    {
      name: 'youtubeTranscript',
      call: (c: Desearch) =>
        c.youtubeTranscript({ video_id: 'dQw4w9WgXcQ', language: 'en' }),
      url: '/desearch/youtube/transcript/dQw4w9WgXcQ?language=en',
    },
    {
      name: 'youtubeComments',
      call: (c: Desearch) =>
        c.youtubeComments({
          video_id: 'dQw4w9WgXcQ',
          order: 'newest',
          cursor: 'c1',
        }),
      url: '/desearch/youtube/comments/dQw4w9WgXcQ?order=newest&cursor=c1',
    },
    {
      name: 'youtubeChannel',
      call: (c: Desearch) => c.youtubeChannel({ handle: 'MrBeast' }),
      url: '/desearch/youtube/channel/MrBeast',
    },
    {
      name: 'youtubeChannelVideos',
      call: (c: Desearch) =>
        c.youtubeChannelVideos({
          handle: 'UCX6OQ3DkcsbYNE6H8uQQuVA',
          sort: 'popular',
          cursor: 'c1',
        }),
      url: '/desearch/youtube/channel/UCX6OQ3DkcsbYNE6H8uQQuVA/videos?sort=popular&cursor=c1',
    },
    {
      name: 'redditSubreddit',
      call: (c: Desearch) => c.redditSubreddit({ name: 'AskReddit' }),
      url: '/desearch/reddit/subreddit/AskReddit',
    },
    {
      name: 'redditSubredditPosts',
      call: (c: Desearch) =>
        c.redditSubredditPosts({
          name: 'AskReddit',
          sort: 'top',
          timeframe: 'week',
          cursor: 'c1',
        }),
      url: '/desearch/reddit/subreddit/AskReddit/posts?sort=top&timeframe=week&cursor=c1',
    },
    {
      name: 'redditPostById',
      call: (c: Desearch) => c.redditPostById({ id: 't3_1q6pxwn' }),
      url: '/desearch/reddit/post/t3_1q6pxwn',
    },
    {
      name: 'redditComments',
      call: (c: Desearch) =>
        c.redditComments({ post_id: '1q6pxwn', cursor: 'c1' }),
      url: '/desearch/reddit/comments/1q6pxwn?cursor=c1',
    },
    {
      name: 'threadsProfile',
      call: (c: Desearch) => c.threadsProfile({ username: 'zuck' }),
      url: '/desearch/threads/profile/zuck',
    },
    {
      name: 'threadsProfilePosts',
      call: (c: Desearch) => c.threadsProfilePosts({ username: 'zuck' }),
      url: '/desearch/threads/profile/zuck/posts',
    },
    {
      name: 'threadsPostById',
      call: (c: Desearch) => c.threadsPostById({ id: 'DK-BydcJHkF' }),
      url: '/desearch/threads/post/DK-BydcJHkF',
    },
  ])('$name sends GET $url', async ({ call, url }) => {
    const payload = { id: '1' };
    mockResponse({ body: payload });

    const client = new Desearch('test-key');
    await expect(call(client)).resolves.toEqual(payload);

    const sent = fetchCall(0);
    expect(sent.url).toBe(`${API}${url}`);
    expect(sent.method).toBe('GET');
    expect(sent.body).toBeUndefined();
    expect(sent.headers).toEqual({ Authorization: 'test-key' });
  });

  it('leaves unset and null options out of the query and the body', async () => {
    for (let i = 0; i < 5; i += 1) {
      mockResponse({ body: [] });
    }

    const client = new Desearch('test-key');
    await client.youtubeTranscript({ video_id: 'dQw4w9WgXcQ' });
    await client.youtubeComments({ video_id: 'dQw4w9WgXcQ', cursor: null });
    await client.youtubeChannelVideos({ handle: 'MrBeast', sort: null });
    await client.redditSubredditPosts({ name: 'AskReddit', sort: 'hot' });
    await client.redditSearch({ query: 'ai', sort: undefined, cursor: null });

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/youtube/transcript/dQw4w9WgXcQ`
    );
    expect(fetchCall(1).url).toBe(`${API}/desearch/youtube/comments/dQw4w9WgXcQ`);
    expect(fetchCall(2).url).toBe(
      `${API}/desearch/youtube/channel/MrBeast/videos`
    );
    expect(fetchCall(3).url).toBe(
      `${API}/desearch/reddit/subreddit/AskReddit/posts?sort=hot`
    );
    // JSON.stringify drops undefined; null is sent as null, which the API treats as unset.
    expect(JSON.parse(fetchCall(4).body!)).toEqual({ query: 'ai', cursor: null });
  });

  it('URL-encodes path params, so post and video URLs reach the API as one value', async () => {
    for (let i = 0; i < 6; i += 1) {
      mockResponse({ body: {} });
    }

    const client = new Desearch('test-key');
    const ytUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const redditUrl =
      'https://www.reddit.com/r/webscraping/comments/1q6pxwn/just_started/';
    const threadsUrl = 'https://www.threads.com/@zuck/post/DK-BydcJHkF';
    await client.youtubeVideo({ id: ytUrl });
    await client.youtubeTranscript({ video_id: 'https://youtu.be/dQw4w9WgXcQ' });
    await client.youtubeChannel({ handle: '@MrBeast' });
    await client.redditPostById({ id: redditUrl });
    await client.redditComments({ post_id: redditUrl, cursor: 'c1' });
    await client.threadsPostById({ id: threadsUrl });

    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/youtube/video/https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ`,
      `${API}/desearch/youtube/transcript/https%3A%2F%2Fyoutu.be%2FdQw4w9WgXcQ`,
      `${API}/desearch/youtube/channel/%40MrBeast`,
      `${API}/desearch/reddit/post/https%3A%2F%2Fwww.reddit.com%2Fr%2Fwebscraping%2Fcomments%2F1q6pxwn%2Fjust_started%2F`,
      `${API}/desearch/reddit/comments/https%3A%2F%2Fwww.reddit.com%2Fr%2Fwebscraping%2Fcomments%2F1q6pxwn%2Fjust_started%2F?cursor=c1`,
      `${API}/desearch/threads/post/https%3A%2F%2Fwww.threads.com%2F%40zuck%2Fpost%2FDK-BydcJHkF`,
    ]);
    const lastSegment = (index: number) =>
      decodeURIComponent(
        new URL(fetchCall(index).url).pathname.split('/').pop()!
      );
    expect(lastSegment(0)).toBe(ytUrl);
    expect(new URL(fetchCall(0).url).search).toBe('');
    expect(lastSegment(2)).toBe('@MrBeast');
    expect(lastSegment(3)).toBe(redditUrl);
    expect(lastSegment(5)).toBe(threadsUrl);
  });

  it('sends a cursor back exactly as received, in the body of searches and the query of GET routes', async () => {
    const cursor = 'eyJ2IjoxLCJyb3V0ZSI6Ii9kZXNlYXJjaC95b3V0dWJlIn0.c2ln-_=';
    for (let i = 0; i < 4; i += 1) {
      mockResponse({ body: [] });
    }

    const client = new Desearch('test-key');
    await client.youtubeSearch({ query: 'ai', cursor });
    await client.redditSearch({ query: 'ai', cursor });
    await client.youtubeChannelVideos({ handle: 'MrBeast', cursor });
    await client.redditSubredditPosts({ name: 'AskReddit', cursor });

    expect(JSON.parse(fetchCall(0).body!)).toEqual({ query: 'ai', cursor });
    expect(JSON.parse(fetchCall(1).body!)).toEqual({ query: 'ai', cursor });
    expect(new URL(fetchCall(2).url).searchParams.get('cursor')).toBe(cursor);
    expect(new URL(fetchCall(3).url).searchParams.get('cursor')).toBe(cursor);
  });

  it('returns nextCursor and cost metadata from the headers when opted in, and the raw array by default', async () => {
    const videos = [{ id: 'a', type: 'video' }];
    const headers = {
      'X-Desearch-Cost-Usd': '0.00207',
      'X-Desearch-Usage-Count': '1',
      'X-Desearch-Service': 'youtube_channel_videos',
      'X-Desearch-Currency': 'USD',
      'x-desearch-next-cursor': 'eyJ2IjoxfQ.c2ln',
    };
    mockResponse({ body: videos, headers });
    mockResponse({ body: videos, headers });

    const client = new Desearch('test-key');
    await expect(
      client.youtubeChannelVideos({ handle: 'MrBeast' })
    ).resolves.toEqual(videos);
    await expect(
      client.youtubeChannelVideos(
        { handle: 'MrBeast' },
        { includeMetadata: true }
      )
    ).resolves.toEqual({
      data: videos,
      metadata: {
        costUsd: 0.00207,
        usageCount: 1,
        service: 'youtube_channel_videos',
        currency: 'USD',
        nextCursor: 'eyJ2IjoxfQ.c2ln',
      },
    });
  });

  it('pages through Reddit comments by following nextCursor until it is absent', async () => {
    mockResponse({
      body: [{ id: 'a', depth: 0, replies: [{ id: 'a1', depth: 1 }] }],
      headers: { 'x-desearch-next-cursor': 'cur-1' },
    });
    mockResponse({ body: [{ id: 'b', depth: 0, replies: [] }] });

    const client = new Desearch('test-key');
    const ids: (string | null | undefined)[] = [];
    let cursor: string | undefined;
    do {
      const { data, metadata } = await client.redditComments(
        { post_id: '1q6pxwn', cursor },
        { includeMetadata: true }
      );
      for (const comment of data) {
        ids.push(comment.id, ...(comment.replies ?? []).map((r) => r.id));
      }
      cursor = metadata.nextCursor;
    } while (cursor);

    expect(ids).toEqual(['a', 'a1', 'b']);
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/reddit/comments/1q6pxwn`,
      `${API}/desearch/reddit/comments/1q6pxwn?cursor=cur-1`,
    ]);
  });

  it('returns typed objects for the single-item routes', async () => {
    const video: YouTubeVideo = {
      id: 'dQw4w9WgXcQ',
      type: 'video',
      channel: { id: 'UCuAXFkgsw1L7xaCfnd5JJOw', handle: 'RickAstleyYT' },
      captionLanguages: [{ languageCode: 'en', autoGenerated: false }],
      keywords: [],
      chapters: [],
    };
    const post: ThreadsPostDetail = {
      code: 'DK-BydcJHkF',
      author: { username: 'zuck', verified: true },
      comments: [{ code: 'DK-reply', text: 'nice' }],
      threadItems: [],
    };
    mockResponse({ body: video, headers: { 'X-Desearch-Usage-Count': '1' } });
    mockResponse({ body: post });

    const client = new Desearch('test-key');
    const yt = await client.youtubeVideo(
      { id: 'dQw4w9WgXcQ' },
      { includeMetadata: true }
    );
    const th = await client.threadsPostById({ id: 'DK-BydcJHkF' });
    expect(yt.data.channel?.handle).toBe('RickAstleyYT');
    expect(yt.data.captionLanguages?.[0]?.languageCode).toBe('en');
    expect(yt.metadata).toEqual({ usageCount: 1 });
    expect(th.author?.username).toBe('zuck');
    expect(th.comments?.[0]?.text).toBe('nice');
  });

  it('surfaces an invalid cursor (422) and a video without captions (404) as HTTP errors', async () => {
    mockResponse({
      body: '{"detail":"Invalid request parameters"}',
      ok: false,
      status: 422,
    });
    mockResponse({
      body: '{"detail":"Transcript not found"}',
      ok: false,
      status: 404,
    });
    mockResponse({
      body: '{"detail":[{"loc":["body","query"],"msg":"String should have at least 1 character","type":"string_too_short"}]}',
      ok: false,
      status: 422,
    });

    const client = new Desearch('test-key');
    await expect(
      client.redditSearch({ query: 'ai', cursor: 'tampered' })
    ).rejects.toThrow('HTTP 422: {"detail":"Invalid request parameters"}');
    await expect(
      client.youtubeTranscript({ video_id: 'no-captions' })
    ).rejects.toThrow('HTTP 404: {"detail":"Transcript not found"}');
    await expect(client.threadsSearch({ query: '' })).rejects.toThrow(
      'HTTP 422:'
    );
  });

  it('types the requests to what each route accepts', () => {
    const client = new Desearch('test-key');
    // Type-only checks: these calls are never awaited or sent.
    const threads = () =>
      client.threadsSearch({
        query: 'ai',
        // @ts-expect-error Threads search does not paginate
        cursor: 'c1',
      });
    const threadsPosts = () =>
      client.threadsProfilePosts({
        username: 'zuck',
        // @ts-expect-error Threads profile posts do not paginate
        cursor: 'c1',
      });
    const comments = () =>
      client.youtubeComments({
        video_id: 'dQw4w9WgXcQ',
        // @ts-expect-error the YouTube and Reddit routes take no count
        count: 5,
      });
    const searchType: YouTubeSearchType = 'shorts';
    // @ts-expect-error search types are plural (videos, shorts, channels, playlists)
    const badType: YouTubeSearchType = 'video';
    const timeframe: RedditTimeframe = 'month';
    expect([threads, threadsPosts, comments, searchType, badType, timeframe])
      .toHaveLength(6);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('Search API', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  const response = {
    results: [
      {
        url: 'https://www.nobelprize.org/prizes/physics/2024/summary/',
        title: 'The Nobel Prize in Physics 2024',
        published_date: '2024-10-08',
        highlights: ['John J. Hopfield and Geoffrey Hinton'],
      },
    ],
    meta: { notices: [] },
    cost_usd: 0.004,
    usage_count: 1,
    service: 'search',
    currency: 'USD',
  };

  it('posts the request to /search and returns ranked results with their cost', async () => {
    mockResponse({ body: response });

    const client = new Desearch('test-key');
    const payload = {
      query: 'Who won the 2024 Nobel Prize in Physics?',
      mode: 'fast' as const,
      count: 15,
      start_date: '2024-01-01',
      end_date: '2024-12-31',
      highlights: true,
      page_text: false,
      include_domains: ['nobelprize.org'],
      exclude_domains: ['pinterest.com'],
    };
    const result = await client.search(payload);
    expect(result).toEqual(response);
    expect(result.results[0].highlights).toEqual([
      'John J. Hopfield and Geoffrey Hinton',
    ]);

    const call = fetchCall(0);
    expect(call.url).toBe('https://api.desearch.ai/search');
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(call.body!)).toEqual(payload);
  });

  it('sends summary fields and returns the summary with its citations', async () => {
    const withSummary = {
      ...response,
      summary: {
        text: 'John Hopfield and Geoffrey Hinton won it [1].',
        citations: [
          {
            index: 1,
            url: 'https://www.nobelprize.org/prizes/physics/2024/summary/',
            title: 'The Nobel Prize in Physics 2024',
          },
        ],
      },
    };
    mockResponse({ body: withSummary });
    mockResponse({
      body: {
        ...response,
        summary: null,
        meta: { notices: ['Summary unavailable.'] },
      },
    });

    const client = new Desearch('test-key');
    const payload = {
      query: 'Who won the 2024 Nobel Prize in Physics?',
      summary: true,
    };
    const result = await client.search(payload);
    expect(result.summary?.citations[0].index).toBe(1);
    expect(JSON.parse(fetchCall(0).body!)).toEqual(payload);

    const unavailable = await client.searchApi(payload);
    expect(unavailable.summary).toBeNull();
    expect(unavailable.meta.notices).toEqual(['Summary unavailable.']);
    expect(fetchCall(1).url).toBe('https://api.desearch.ai/search');
  });

  it('returns header metadata when opted in and surfaces 503 as an HTTP error', async () => {
    mockResponse({
      body: response,
      headers: {
        'X-Desearch-Cost-Usd': '0.004',
        'X-Desearch-Service': 'search',
      },
    });
    mockResponse({
      body: '{"detail":"Search unavailable."}',
      ok: false,
      status: 503,
    });

    const client = new Desearch('test-key');
    await expect(
      client.searchApi({ query: 'desearch' }, { includeMetadata: true })
    ).resolves.toEqual({
      data: response,
      metadata: { costUsd: 0.004, service: 'search' },
    });
    await expect(client.searchApi({ query: 'desearch' })).rejects.toThrow(
      'HTTP 503: {"detail":"Search unavailable."}'
    );
  });

  it('types mode to fast or balanced', () => {
    const mode: SearchApiMode = 'balanced';
    // @ts-expect-error modes are fast or balanced
    const bad: SearchApiMode = 'deep';
    expect([mode, bad]).toHaveLength(2);
  });
});

function networkStats(updatedAt: string): NetworkStatsResponse {
  return {
    total_searchable_pages: 1024383856,
    searches_completed_today: 512895,
    urls_crawled_today: 25484231,
    rates_per_second: {
      total_searchable_pages: 184,
      searches_completed_today: 6,
      urls_crawled_today: 296,
    },
    started_at: '2026-09-16T07:04:12Z',
    updated_at: updatedAt,
    telemetry_kind: 'estimated',
    methodology: 'fixed_rate_projection',
  };
}

/** A ReadableStream body made of text or byte chunks; `open` keeps it from closing. */
function sseBody(
  chunks: (string | Uint8Array)[],
  { open = false }: { open?: boolean } = {}
) {
  const encoder = new TextEncoder();
  const state = {
    cancelled: false,
    controller: undefined as
      | ReadableStreamDefaultController<Uint8Array>
      | undefined,
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      state.controller = controller;
      for (const chunk of chunks) {
        controller.enqueue(
          typeof chunk === 'string' ? encoder.encode(chunk) : chunk
        );
      }
      if (!open) {
        controller.close();
      }
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { stream, state };
}

function mockStreamResponse(
  body: ReadableStream<Uint8Array> | null,
  { ok = true, status = 200, text = '' } = {}
) {
  mockedFetch.mockResolvedValueOnce({
    ok,
    status,
    headers: { get: () => 'text/event-stream' },
    body,
    text: vi.fn().mockResolvedValue(text),
  } as any);
}

function sse(id: number, stats: NetworkStatsResponse) {
  return `id: ${id}\nevent: stats\ndata: ${JSON.stringify(stats)}\n\n`;
}

async function collect(
  iterator: AsyncIterable<NetworkStatsStreamEvent>
): Promise<NetworkStatsStreamEvent[]> {
  const events: NetworkStatsStreamEvent[] = [];
  for await (const event of iterator) {
    events.push(event);
  }
  return events;
}

describe('Network stats', () => {
  const API = 'https://api.desearch.ai';

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('gets the stats and the 20-minute history without sending the API key', async () => {
    const stats = networkStats('2026-10-28T10:00:00Z');
    const history = {
      window_seconds: 1200,
      interval_seconds: 1,
      window_started_at: '2026-10-28T09:40:00Z',
      window_ended_at: '2026-10-28T10:00:00Z',
      points: [
        {
          total_searchable_pages: 1024383856,
          searches_completed_today: 512895,
          urls_crawled_today: 25484231,
          observed_at: '2026-10-28T09:40:00Z',
          telemetry_kind: 'estimated',
          methodology: 'fixed_rate_projection',
        },
      ],
    };
    mockResponse({ body: stats });
    mockResponse({ body: history });

    const client = new Desearch('');
    await expect(client.networkStats()).resolves.toEqual(stats);
    await expect(client.networkStatsHistory()).resolves.toEqual(history);

    expect(fetchCall(0).url).toBe(`${API}/network/stats`);
    expect(fetchCall(1).url).toBe(`${API}/network/stats/history`);
    for (const index of [0, 1]) {
      expect(fetchCall(index).method).toBe('GET');
      expect(fetchCall(index).headers).toEqual({});
      expect(fetchCall(index).body).toBeUndefined();
    }
  });

  it('wraps network stats in { data, metadata } when opted in', async () => {
    const stats = networkStats('2026-10-28T10:00:00Z');
    mockResponse({ body: stats });
    mockResponse({ body: '{"detail":"Not Found"}', ok: false, status: 404 });

    const client = new Desearch('test-key');
    await expect(
      client.networkStats({ includeMetadata: true })
    ).resolves.toEqual({ data: stats, metadata: {} });
    await expect(client.networkStatsHistory()).rejects.toThrow(
      'HTTP 404: {"detail":"Not Found"}'
    );
  });

  it('streams stats events parsed from Server-Sent Events, across chunk boundaries', async () => {
    const first = networkStats('2026-10-28T10:00:00Z');
    const second = networkStats('2026-10-28T10:00:01Z');
    const third = networkStats('2026-10-28T10:00:02Z');
    const wire = `: keep-alive\n\n${sse(1761645600, first)}${sse(
      1761645601,
      second
    ).replace(/\n/g, '\r\n')}${sse(1761645602, third)}`;
    // Split the wire at awkward places: inside a field, inside a CRLF, between events.
    const crlf = wire.indexOf('\r\n');
    const { stream } = sseBody([
      wire.slice(0, 7),
      wire.slice(7, crlf + 1),
      wire.slice(crlf + 1, crlf + 40),
      wire.slice(crlf + 40),
    ]);
    mockStreamResponse(stream);

    const client = new Desearch('test-key');
    const events = await collect(client.streamNetworkStats());

    expect(events).toEqual([
      { id: '1761645600', data: first },
      { id: '1761645601', data: second },
      { id: '1761645602', data: third },
    ]);
    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/network/stats/stream`);
    expect(call.method).toBe('GET');
    expect(call.headers).toEqual({ Accept: 'text/event-stream' });
  });

  it('joins multi-line data, decodes UTF-8 split across chunks, skips other events and drops an unfinished one', async () => {
    const stats = networkStats('2026-10-28T10:00:00Z');
    const json = JSON.stringify({ ...stats, methodology: 'café' });
    // Split the JSON after its first value, where a newline is only whitespace.
    const split = json.indexOf(',') + 1;
    const bytes = new TextEncoder().encode(
      `event: ping\ndata: {}\n\nid: 7\nevent: stats\ndata: ${json.slice(
        0,
        split
      )}\ndata:${json.slice(
        split
      )}\n\nretry: 1000\nevent: stats\ndata: {"partial":`
    );
    const accent = bytes.indexOf(0xc3);
    const { stream } = sseBody([
      bytes.slice(0, accent + 1),
      bytes.slice(accent + 1),
    ]);
    mockStreamResponse(stream);

    const client = new Desearch('test-key');
    const events = await collect(client.streamNetworkStats());

    // data lines join with \n, which JSON ignores between tokens.
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('7');
    expect(events[0].data.methodology).toBe('café');
    expect(events[0].data.urls_crawled_today).toBe(stats.urls_crawled_today);
  });

  it('sends Last-Event-ID to replay missed snapshots', async () => {
    mockStreamResponse(sseBody([]).stream);
    mockStreamResponse(sseBody([]).stream);

    const client = new Desearch('test-key');
    await collect(client.streamNetworkStats({ lastEventId: 1761645600 }));
    await collect(client.streamNetworkStats({ lastEventId: '' }));

    expect(fetchCall(0).headers).toEqual({
      Accept: 'text/event-stream',
      'Last-Event-ID': '1761645600',
    });
    expect(fetchCall(1).headers).toEqual({ Accept: 'text/event-stream' });
  });

  it('closes the connection when the caller breaks out of the loop', async () => {
    const { stream, state } = sseBody(
      [
        sse(1, networkStats('2026-10-28T10:00:00Z')),
        sse(2, networkStats('2026-10-28T10:00:01Z')),
      ],
      { open: true }
    );
    mockStreamResponse(stream);

    const client = new Desearch('test-key');
    const seen: (string | null)[] = [];
    for await (const event of client.streamNetworkStats()) {
      seen.push(event.id);
      break;
    }

    expect(seen).toEqual(['1']);
    expect(state.cancelled).toBe(true);
  });

  it('ends without an error when the signal aborts, before or during the stream', async () => {
    const { stream, state } = sseBody(
      [sse(1, networkStats('2026-10-28T10:00:00Z'))],
      { open: true }
    );
    mockStreamResponse(stream);
    const controller = new AbortController();
    // undici errors the body when its request is aborted.
    controller.signal.addEventListener('abort', () =>
      state.controller?.error(new Error('This operation was aborted'))
    );

    const client = new Desearch('test-key');
    const iterator = client.streamNetworkStats({ signal: controller.signal });
    const first = await iterator.next();
    expect(first.value).toMatchObject({ id: '1' });
    controller.abort();
    await expect(iterator.next()).resolves.toEqual({
      done: true,
      value: undefined,
    });
    const init = mockedFetch.mock.calls[0][1] as { signal?: AbortSignal };
    expect(init.signal).toBe(controller.signal);

    const aborted = new AbortController();
    aborted.abort();
    mockedFetch.mockRejectedValueOnce(new Error('This operation was aborted'));
    await expect(
      collect(client.streamNetworkStats({ signal: aborted.signal }))
    ).resolves.toEqual([]);
  });

  it('throws HTTP and Unexpected errors like the other methods', async () => {
    mockStreamResponse(null, {
      ok: false,
      status: 503,
      text: '{"detail":"Service Unavailable"}',
    });
    mockedFetch.mockRejectedValueOnce(new Error('getaddrinfo ENOTFOUND'));
    mockStreamResponse(sseBody(['event: stats\ndata: {not json\n\n']).stream);

    const client = new Desearch('test-key');
    await expect(collect(client.streamNetworkStats())).rejects.toThrow(
      'HTTP 503: {"detail":"Service Unavailable"}'
    );
    await expect(collect(client.streamNetworkStats())).rejects.toThrow(
      'Unexpected Error: getaddrinfo ENOTFOUND'
    );
    await expect(collect(client.streamNetworkStats())).rejects.toThrow(
      /^Unexpected Error: /
    );
  });
});

const COMPANY_TASK_ID = '5b33f3ee-168b-4780-9c8e-63a626781872';

function companyTask(overrides: Partial<CompanyTask> = {}): CompanyTask {
  return {
    task_id: COMPANY_TASK_ID,
    search_type: 'company_search',
    platform: 'company',
    status: 'queued',
    stage: null,
    query:
      'Series A fintech startups in Berlin building payment infrastructure',
    count: 25,
    result_count: 0,
    request: {
      query:
        'Series A fintech startups in Berlin building payment infrastructure',
      count: 25,
      min_score: 60,
      exclude: ['stripe.com'],
      roles: ['ceo', 'founder', 'cto', 'cfo'],
      infer_emails: true,
      verify_emails: true,
      filters: { countries: ['DE'], require: ['email'] },
    },
    metadata: {},
    interpreted: null,
    progress: {},
    errors: [],
    completion_reason: null,
    coverage_limited: false,
    warnings: [],
    reserved_cost_usd: 2.25,
    final_cost_usd: null,
    created_at: '2026-10-28T10:00:00+00:00',
    links: {
      self: `/desearch/companies/tasks/${COMPANY_TASK_ID}`,
      results: `/desearch/companies/tasks/${COMPANY_TASK_ID}/results`,
      export: `/desearch/companies/tasks/${COMPANY_TASK_ID}/export`,
    },
    ...overrides,
  };
}

function enrichTask(overrides: Partial<CompanyTask> = {}): CompanyTask {
  return companyTask({
    search_type: 'company_enrich',
    platform: 'company_enrich',
    query: 'acme.com, beta.io',
    count: 2,
    request: {
      domains: ['acme.com', 'beta.io'],
      roles: ['ceo', 'cto'],
      infer_emails: true,
      verify_emails: true,
    },
    interpreted: null,
    reserved_cost_usd: 0.1,
    ...overrides,
  });
}

// Modeled on the result example of the API contract (docs/company-search.md).
function acme(): Company {
  const hello: CompanyEmail = {
    value: 'hello@acme.com',
    type: 'general',
    source: 'website',
    source_url: 'https://acme.com/impressum',
    on_domain: true,
    person: null,
    confidence: null,
    pattern: null,
    verification: {
      status: 'valid',
      checks: { syntax: true, mx: 'ok', smtp: 'skipped', web: 'skipped' },
      checked_at: '2026-10-28T10:00:00Z',
    },
  };
  return {
    id: 'company:acme.com',
    platform: 'company',
    handle: 'acme.com',
    domain: 'acme.com',
    url: 'https://acme.com/',
    name: 'Acme',
    description: 'Payment infrastructure for marketplaces.',
    logo_url: 'https://acme.com/logo.png',
    location: {
      country: 'DE',
      city: 'Berlin',
      address: 'Torstraße 1, 10119 Berlin',
    },
    industry: 'Fintech',
    emails: [hello],
    phones: [
      {
        value: '+493012345678',
        type: 'main',
        source: 'website',
        source_url: 'https://acme.com/impressum',
        raw: '+49 30 1234 5678',
      },
    ],
    socials: [
      {
        type: 'linkedin',
        url: 'https://www.linkedin.com/company/acme',
        handle: 'acme',
        source: 'website',
        source_url: 'https://acme.com/',
      },
    ],
    pages: [
      { type: 'home', url: 'https://acme.com/' },
      { type: 'imprint', url: 'https://acme.com/impressum' },
    ],
    people: [
      {
        name: 'Anna Schmidt',
        title: 'Co-founder & CEO',
        roles: ['ceo', 'founder'],
        linkedin_url: 'https://www.linkedin.com/in/annaschmidt',
        x_url: null,
        github_url: null,
        emails: [
          {
            value: 'anna.schmidt@acme.com',
            type: 'personal',
            source: 'inferred',
            source_url: null,
            on_domain: true,
            person: 'Anna Schmidt',
            confidence: 'high',
            pattern: 'first.last',
            verification: {
              status: 'valid',
              checks: {
                syntax: true,
                mx: 'ok',
                smtp: 'accepted',
                web: 'not_found',
              },
              checked_at: '2026-10-28T10:02:00Z',
            },
          },
        ],
        phones: [],
        evidence: {
          quote: 'Anna Schmidt, Geschäftsführerin',
          source_url: 'https://acme.com/impressum',
          source: 'website',
        },
        verified: true,
      },
    ],
    primary_email: hello,
    primary_contact: {
      name: 'Anna Schmidt',
      title: 'Co-founder & CEO',
      email: 'anna.schmidt@acme.com',
      linkedin_url: 'https://www.linkedin.com/in/annaschmidt',
      reason: "CEO, email inferred from the company's pattern and verified",
    },
    contact_coverage: {
      email: true,
      phone: true,
      linkedin: true,
      leader: true,
      leader_email: true,
    },
    enrichment: {
      status: 'complete',
      stages: {
        profile: 'done',
        contacts: 'done',
        people: 'done',
        email_patterns: 'done',
        email_check: 'done',
      },
      errors: [],
    },
    score: {
      value: 86,
      qualified: true,
      relevance: 'high',
      summary: 'Berlin payments infrastructure startup, Series A in 2025.',
      matched_signals: ['payment infrastructure', 'Berlin'],
      reasons: ['Builds payment APIs for marketplaces'],
      concerns: ['Funding stage not on its own site'],
      criteria_checks: [
        {
          criterion: 'Profile fit: payment infrastructure company',
          verdict: 'met',
          quote: 'Payment infrastructure for marketplaces.',
          source_url: 'https://acme.com/',
          reason: 'The homepage says so.',
          is_disqualifier: false,
        },
        {
          criterion: 'Stage: Series A',
          verdict: 'unknown',
          quote: null,
          source_url: null,
          reason: 'No funding round on its pages.',
          is_disqualifier: false,
        },
      ],
      fully_verified: false,
    },
    found_by: [
      {
        query: 'fintech payment infrastructure startup Berlin',
        url: 'https://acme.com/',
        title: 'Acme — Payments',
        kind: 'direct',
      },
    ],
  };
}

function resultsPage(results: Company[], overrides: object = {}) {
  return {
    task_id: COMPANY_TASK_ID,
    status: 'completed',
    results,
    next_cursor: String(results.length),
    has_more: false,
    ...overrides,
  };
}

describe('Company Search', () => {
  const API = 'https://api.desearch.ai';

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts a Company Search with the Idempotency-Key header and returns the task with its reserved cost', async () => {
    const created = {
      ...companyTask({ metadata: { campaign: 'q4' } }),
      cost_usd: 2.25,
      usage_count: 25,
      service: 'company',
      currency: 'USD',
    };
    mockResponse({ body: created, status: 202 });

    const client = new Desearch('test-key');
    const payload = {
      query:
        'Series A fintech startups in Berlin building payment infrastructure',
      count: 25,
      min_score: 60,
      exclude: ['stripe.com'],
      roles: ['ceo', 'founder', 'cto', 'cfo'] as CompanyRole[],
      infer_emails: true,
      verify_emails: true,
      filters: {
        countries: ['DE'],
        require: ['email' as const],
      },
      metadata: { campaign: 'q4' },
    };
    const task = await client.companySearch(payload, {
      idempotencyKey: 'run-42',
    });
    expect(task).toEqual(created);
    expect(task.search_type).toBe('company_search');
    expect(task.cost_usd).toBe(2.25);

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/companies/search`);
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'run-42',
    });
    expect(JSON.parse(call.body!)).toEqual(payload);
  });

  it('starts a Company Enrich without an Idempotency-Key by default and sends only the fields given', async () => {
    const created = enrichTask();
    mockResponse({ body: created, status: 202 });

    const client = new Desearch('test-key');
    const task = await client.companyEnrich({
      domains: ['acme.com', 'https://www.beta.io/about'],
      roles: ['ceo', 'cto'],
    });
    expect(task).toEqual(created);
    expect(task.platform).toBe('company_enrich');
    expect(task.query).toBe('acme.com, beta.io');

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/companies/enrich`);
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(call.body!)).toEqual({
      domains: ['acme.com', 'https://www.beta.io/about'],
      roles: ['ceo', 'cto'],
    });
  });

  it('returns create cost metadata from headers when opted in, alongside the Idempotency-Key', async () => {
    const created = enrichTask();
    mockResponse({
      body: created,
      status: 202,
      headers: {
        'X-Desearch-Cost-Usd': '0.1',
        'X-Desearch-Usage-Count': '2',
        'X-Desearch-Service': 'company_enrich',
        'X-Desearch-Currency': 'USD',
      },
    });

    const client = new Desearch('test-key');
    await expect(
      client.companyEnrich(
        { domains: ['acme.com', 'beta.io'], metadata: { campaign: 'q4' } },
        { includeMetadata: true, idempotencyKey: 'run-43' }
      )
    ).resolves.toEqual({
      data: created,
      metadata: {
        costUsd: 0.1,
        usageCount: 2,
        service: 'company_enrich',
        currency: 'USD',
      },
    });
    expect(fetchCall(0).headers['Idempotency-Key']).toBe('run-43');
    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      domains: ['acme.com', 'beta.io'],
      metadata: { campaign: 'q4' },
    });
  });

  it('surfaces a failed create as the standard HTTP error', async () => {
    mockResponse({
      body: '{"detail":"Company Search needs account credits."}',
      ok: false,
      status: 402,
    });

    const client = new Desearch('test-key');
    await expect(
      client.companySearch({ query: 'fintech startups in Berlin' })
    ).rejects.toThrow(
      'HTTP 402: {"detail":"Company Search needs account credits."}'
    );
  });

  it('sends max_cost_usd and continue_from only when given', async () => {
    const earlier = '0c6f7f0a-4f1b-4a43-9a43-1f3f1c0e2b11';
    const created = {
      ...companyTask({
        count: 50,
        request: {
          ...companyTask().request,
          count: 50,
          exclude: ['stripe.com', 'acme.de', 'beta.de'],
          max_cost_usd: 10,
          continue_from: earlier,
        },
        reserved_cost_usd: 10,
      }),
      cost_usd: 10,
    };
    mockResponse({ body: created, status: 202 });
    mockResponse({ body: companyTask(), status: 202 });

    const client = new Desearch('test-key');
    const task = await client.companySearch({
      query:
        'Series A fintech startups in Berlin building payment infrastructure',
      count: 50,
      exclude: ['stripe.com'],
      max_cost_usd: 10,
      continue_from: earlier,
    });
    expect(task.reserved_cost_usd).toBe(10);
    expect(task.request?.continue_from).toBe(earlier);
    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      query:
        'Series A fintech startups in Berlin building payment infrastructure',
      count: 50,
      exclude: ['stripe.com'],
      max_cost_usd: 10,
      continue_from: earlier,
    });

    await client.companySearch({
      query: 'fintech startups in Berlin',
      count: 25,
    });
    const body = JSON.parse(fetchCall(1).body!);
    expect(body).toEqual({ query: 'fintech startups in Berlin', count: 25 });
    expect('max_cost_usd' in body).toBe(false);
    expect('continue_from' in body).toBe(false);
  });

  it('surfaces a budget below count (422) and a continue_from task that has not ended (409) as plain HTTP errors', async () => {
    mockResponse({
      body: '{"detail":"max_cost_usd must be at least what count reserves: 50 companies at $0.045 is $2.25."}',
      ok: false,
      status: 422,
    });
    mockResponse({
      body: '{"detail":"The search to continue from has not ended: wait for it to finish, or cancel it."}',
      ok: false,
      status: 409,
    });

    const client = new Desearch('test-key');
    await expect(
      client.companySearch({
        query: 'fintech startups in Berlin',
        count: 50,
        max_cost_usd: 1,
      })
    ).rejects.toThrow(
      'HTTP 422: {"detail":"max_cost_usd must be at least what count reserves: 50 companies at $0.045 is $2.25."}'
    );

    const conflict = await client
      .companySearch({
        query: 'fintech startups in Berlin',
        continue_from: COMPANY_TASK_ID,
      })
      .catch((error: unknown) => error);
    expect(conflict).toBeInstanceOf(Error);
    expect(conflict).not.toBeInstanceOf(CompanyTaskConflictError);
    expect((conflict as Error).message).toBe(
      'HTTP 409: {"detail":"The search to continue from has not ended: wait for it to finish, or cancel it."}'
    );
  });

  it('lists tasks with type, a comma-separated status list, limit, cursor and metadata.<key>=<value> filters', async () => {
    const list = {
      tasks: [enrichTask({ metadata: { campaign: 'q4 outbound & more' } })],
      next_cursor: 'abc',
    };
    mockResponse({ body: list });
    mockResponse({ body: { tasks: [], next_cursor: null } });

    const client = new Desearch('test-key');
    await expect(
      client.listCompanyTasks({
        type: 'enrich',
        status: ['running', 'paused'],
        limit: 10,
        cursor: 'xyz',
        metadata: { campaign: 'q4 outbound & more', 'team.id': 't-1' },
      })
    ).resolves.toEqual(list);
    await client.listCompanyTasks();

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/companies/tasks?type=enrich&status=running%2Cpaused&limit=10&cursor=xyz&metadata.campaign=q4+outbound+%26+more&metadata.team.id=t-1`
    );
    expect(fetchCall(0).method).toBe('GET');
    const params = new URL(fetchCall(0).url).searchParams;
    expect(params.get('metadata.campaign')).toBe('q4 outbound & more');
    expect(params.has('metadata')).toBe(false);
    expect(fetchCall(1).url).toBe(`${API}/desearch/companies/tasks`);
  });

  it('gets one task by id with its stage, completion reason and warnings', async () => {
    const enriching = companyTask({
      status: 'running',
      stage: 'enriching',
      result_count: 25,
      progress: {
        candidates_found: 140,
        candidates_processed: 60,
        qualified: 25,
        filtered: { unreachable: 4, not_a_company: 9, no_email: 5 },
        enrichment: { published: 25, complete: 18, pending: 7, failed: 0 },
      },
      warnings: [
        {
          code: 'linkedin_verification_unavailable',
          message:
            'Leaders found through LinkedIn search could not be checked.',
        },
      ],
    });
    const done = enrichTask({
      status: 'completed',
      result_count: 2,
      completion_reason: 'all_domains_processed',
      final_cost_usd: 0.1,
    });
    mockResponse({ body: enriching });
    mockResponse({ body: done });

    const client = new Desearch('test-key');
    const task = await client.getCompanyTask({ task_id: COMPANY_TASK_ID });
    expect(task).toEqual(enriching);
    expect(task.stage).toBe('enriching');
    expect(task.warnings?.[0].code).toBe('linkedin_verification_unavailable');
    expect(task.completion_reason).toBeNull();

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/companies/tasks/${COMPANY_TASK_ID}`);
    expect(call.method).toBe('GET');
    expect(call.body).toBeUndefined();
    expect(call.headers).toEqual({ Authorization: 'test-key' });

    const ended = await client.getCompanyTask(enrichTask());
    expect(ended.completion_reason).toBe('all_domains_processed');
    expect(ended.coverage_limited).toBe(false);
  });

  it('reads a results page with cursor and limit and parses the full company', async () => {
    const page = resultsPage([acme()], { next_cursor: '7', has_more: true });
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    const read = await client.getCompanyResults({
      task_id: COMPANY_TASK_ID,
      cursor: '6',
      limit: 50,
    });
    expect(read).toEqual(page);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results?cursor=6&limit=50`
    );

    const [company] = read.results;
    expect(company.domain).toBe('acme.com');
    expect(company.location?.city).toBe('Berlin');
    expect(company.primary_email?.value).toBe('hello@acme.com');
    expect(company.primary_email?.verification?.checks?.mx).toBe('ok');
    expect(company.phones[0].value).toBe('+493012345678');
    expect(company.socials.map((social) => social.type)).toEqual(['linkedin']);
    expect(company.pages.map((page) => page.type)).toEqual(['home', 'imprint']);

    const [ceo] = company.people;
    expect(ceo.roles).toEqual(['ceo', 'founder']);
    expect(ceo.verified).toBe(true);
    expect(ceo.evidence?.quote).toBe('Anna Schmidt, Geschäftsführerin');
    const [inferred] = ceo.emails;
    expect(inferred.source).toBe('inferred');
    expect(inferred.confidence).toBe('high');
    expect(inferred.pattern).toBe('first.last');
    expect(inferred.verification?.status).toBe('valid');
    expect(inferred.verification?.checks?.smtp).toBe('accepted');

    expect(company.primary_contact?.email).toBe('anna.schmidt@acme.com');
    expect(company.contact_coverage?.leader_email).toBe(true);
    expect(company.enrichment?.status).toBe('complete');
    expect(company.enrichment?.stages?.email_check).toBe('done');
    expect(company.score?.value).toBe(86);
    expect(company.score?.relevance).toBe('high');
    expect(company.score?.fully_verified).toBe(false);
    expect(company.found_by[0].kind).toBe('direct');
    expect(
      unverifiedCriteria(company.score).map((check) => check.criterion)
    ).toEqual(['Stage: Series A']);
  });

  it('reads a Company Enrich result without a score', async () => {
    const enriched: Company = {
      ...acme(),
      score: null,
      found_by: [
        { query: 'acme.com', url: 'https://acme.com/', kind: 'domain' },
      ],
    };
    mockResponse({ body: resultsPage([enriched]) });

    const client = new Desearch('test-key');
    const [company] = (
      await client.getCompanyResults({ task_id: COMPANY_TASK_ID })
    ).results;
    expect(company.score).toBeNull();
    expect(unverifiedCriteria(company.score)).toEqual([]);
    expect(company.found_by[0].kind).toBe('domain');
    expect(company.people[0].name).toBe('Anna Schmidt');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results`
    );
  });

  it('reads a partial company that later stages have not filled in yet', async () => {
    const partial: Company = {
      id: 'company:beta.io',
      platform: 'company',
      handle: 'beta.io',
      domain: 'beta.io',
      url: 'https://beta.io/',
      name: 'Beta',
      description: null,
      logo_url: null,
      location: null,
      industry: null,
      emails: [
        {
          value: 'info@beta.io',
          type: 'general',
          source: 'website',
          source_url: 'https://beta.io/',
          on_domain: true,
          verification: null,
        },
      ],
      phones: [],
      socials: [],
      pages: [{ type: 'home', url: 'https://beta.io/' }],
      people: [],
      primary_email: null,
      primary_contact: null,
      contact_coverage: {
        email: false,
        phone: false,
        linkedin: false,
        leader: false,
        leader_email: false,
      },
      enrichment: {
        status: 'partial',
        stages: {
          profile: 'done',
          contacts: 'pending',
          people: 'pending',
          email_patterns: 'pending',
          email_check: 'pending',
        },
        errors: [],
      },
      score: null,
      found_by: [],
      // A field a newer worker adds is kept as is.
      tech_stack: ['stripe'],
    };
    const failed: Company = {
      ...partial,
      id: 'company:gamma.dev',
      handle: 'gamma.dev',
      domain: 'gamma.dev',
      enrichment: {
        status: 'complete',
        stages: {
          profile: 'done',
          contacts: 'failed',
          people: 'done',
          email_patterns: 'skipped',
          email_check: 'skipped',
        },
        errors: [{ stage: 'contacts', message: 'timeout' }],
      },
    };
    mockResponse({
      body: resultsPage([partial, failed], { status: 'running' }),
    });

    const client = new Desearch('test-key');
    const { status, results } = await client.getCompanyResults({
      task_id: COMPANY_TASK_ID,
    });
    expect(status).toBe('running');
    expect(results[0].enrichment?.status).toBe('partial');
    expect(results[0].enrichment?.stages?.people).toBe('pending');
    expect(results[0].emails[0].verification).toBeNull();
    expect(results[0].primary_email).toBeNull();
    expect(results[0].tech_stack).toEqual(['stripe']);
    expect(results[1].enrichment?.errors).toEqual([
      { stage: 'contacts', message: 'timeout' },
    ]);
  });

  it.each([
    ['pauseCompanyTask', 'pause', 'paused'],
    ['resumeCompanyTask', 'resume', 'queued'],
    ['cancelCompanyTask', 'cancel', 'cancelled'],
  ] as const)(
    '%s posts to the %s route without a body',
    async (method, action, status) => {
      const task = companyTask({ status });
      mockResponse({ body: task });

      const client = new Desearch('test-key');
      await expect(
        client[method]({ task_id: COMPANY_TASK_ID })
      ).resolves.toEqual(task);

      const call = fetchCall(0);
      expect(call.url).toBe(
        `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/${action}`
      );
      expect(call.method).toBe('POST');
      expect(call.body).toBeUndefined();
      expect(call.headers).toEqual({ Authorization: 'test-key' });
    }
  );

  it('throws CompanyTaskConflictError with the current task when a control action is refused (409)', async () => {
    const current = enrichTask({ status: 'completed' });
    const body = JSON.stringify({
      detail: 'This task has already ended.',
      task: current,
    });
    mockResponse({ body, ok: false, status: 409 });

    const client = new Desearch('test-key');
    const error = await client
      .cancelCompanyTask({ task_id: COMPANY_TASK_ID })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CompanyTaskConflictError);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(PeopleTaskConflictError);
    const conflict = error as CompanyTaskConflictError;
    expect(conflict.name).toBe('CompanyTaskConflictError');
    expect(conflict.status).toBe(409);
    expect(conflict.detail).toBe('This task has already ended.');
    expect(conflict.task).toEqual(current);
    expect(conflict.task.platform).toBe('company_enrich');
    expect(conflict.message).toBe(`HTTP 409: ${body}`);
  });

  it('keeps the plain HTTP error for other control failures', async () => {
    mockResponse({
      body: '{"detail":"Task not found"}',
      ok: false,
      status: 404,
    });
    mockResponse({ body: 'not json', ok: false, status: 409 });

    const client = new Desearch('test-key');
    const notFound = await client
      .pauseCompanyTask({ task_id: COMPANY_TASK_ID })
      .catch((caught: unknown) => caught);
    expect(notFound).not.toBeInstanceOf(CompanyTaskConflictError);
    expect((notFound as Error).message).toBe(
      'HTTP 404: {"detail":"Task not found"}'
    );

    const unparsable = await client
      .resumeCompanyTask({ task_id: COMPANY_TASK_ID })
      .catch((caught: unknown) => caught);
    expect(unparsable).not.toBeInstanceOf(CompanyTaskConflictError);
    expect((unparsable as Error).message).toBe('HTTP 409: not json');
  });

  it('exports results as CSV by default and as JSON Lines text', async () => {
    const csv = 'domain,name,url,score\nacme.com,Acme,https://acme.com/,86\n';
    const jsonl = `${JSON.stringify(acme())}\n`;
    mockResponse({ body: csv, contentType: 'text/csv; charset=utf-8' });
    mockResponse({ body: jsonl, contentType: 'application/x-ndjson' });

    const client = new Desearch('test-key');
    await expect(
      client.exportCompanyResults({ task_id: COMPANY_TASK_ID })
    ).resolves.toBe(csv);
    await expect(
      client.exportCompanyResults({
        ...companyTask({ status: 'completed' }),
        format: 'jsonl',
      })
    ).resolves.toBe(jsonl);

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/export`
    );
    // A whole task object works: only format goes in the query.
    expect(fetchCall(1).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/export?format=jsonl`
    );
    expect(fetchCall(1).method).toBe('GET');
  });

  it('surfaces expired results as the standard HTTP error', async () => {
    mockResponse({
      body: '{"detail":"Results expired 30 days after the task ended"}',
      ok: false,
      status: 410,
    });

    const client = new Desearch('test-key');
    await expect(
      client.getCompanyResults({ task_id: COMPANY_TASK_ID })
    ).rejects.toThrow(
      'HTTP 410: {"detail":"Results expired 30 days after the task ended"}'
    );
  });

  it('waits for a task to end, reporting every poll through the enriching stage', async () => {
    mockResponse({ body: companyTask({ status: 'queued' }) });
    mockResponse({
      body: companyTask({
        status: 'running',
        stage: 'enriching',
        result_count: 25,
      }),
    });
    const done = companyTask({
      status: 'completed',
      stage: null,
      result_count: 25,
      completion_reason: 'count_reached',
      final_cost_usd: 2.25,
    });
    mockResponse({ body: done });

    const client = new Desearch('test-key');
    const seen: string[] = [];
    await expect(
      client.waitForCompanyTask(companyTask(), {
        intervalMs: 0,
        onProgress: (task) => seen.push(`${task.status}:${task.stage}`),
      })
    ).resolves.toEqual(done);

    expect(seen).toEqual([
      'queued:null',
      'running:enriching',
      'completed:null',
    ]);
    expect(mockedFetch).toHaveBeenCalledTimes(3);
    expect(fetchCall(2).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}`
    );
  });

  it.each(['partial', 'failed', 'cancelled', 'expired'] as const)(
    'stops waiting on %s',
    async (status) => {
      mockResponse({ body: enrichTask({ status }) });

      const client = new Desearch('test-key');
      await expect(
        client.waitForCompanyTask({ task_id: COMPANY_TASK_ID })
      ).resolves.toMatchObject({ status });
      expect(mockedFetch).toHaveBeenCalledTimes(1);
    }
  );

  it('polls on the interval and times out when the task does not end', async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 4; i += 1) {
      mockResponse({ body: companyTask({ status: 'paused' }) });
    }

    const client = new Desearch('test-key');
    const waiting = client.waitForCompanyTask(
      { task_id: COMPANY_TASK_ID },
      { intervalMs: 1000, timeoutMs: 2500 }
    );
    const assertion = expect(waiting).rejects.toThrow(
      `Timed out after 2500ms waiting for Company Search task ${COMPANY_TASK_ID} (status: paused)`
    );
    await vi.advanceTimersByTimeAsync(3000);
    await assertion;

    // Polls at 0, 1000, 2000 and a last one at the 2500 ms deadline.
    expect(mockedFetch).toHaveBeenCalledTimes(4);
  });

  it('iterates over every company by following next_cursor', async () => {
    const company = (domain: string): Company => ({
      ...acme(),
      id: `company:${domain}`,
      handle: domain,
      domain,
    });
    const pages = [
      resultsPage([company('a.com'), company('b.com')], {
        next_cursor: '2',
        has_more: true,
      }),
      resultsPage([company('c.com'), company('d.com')], {
        next_cursor: '4',
        has_more: true,
      }),
      resultsPage([company('e.com')], { next_cursor: '5', has_more: false }),
    ];
    for (const page of pages) {
      mockResponse({ body: page });
    }

    const client = new Desearch('test-key');
    const domains: string[] = [];
    // A whole task object works: only cursor and limit go in the query.
    for await (const result of client.iterCompanyResults({
      ...companyTask({ status: 'completed' }),
      limit: 2,
    })) {
      domains.push(result.domain);
    }

    expect(domains).toEqual(['a.com', 'b.com', 'c.com', 'd.com', 'e.com']);
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results?limit=2`,
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results?cursor=2&limit=2`,
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results?cursor=4&limit=2`,
    ]);
  });

  it('starts iterating from a saved cursor and stops on a page without new companies', async () => {
    mockResponse({
      body: resultsPage([], {
        status: 'running',
        next_cursor: '5',
        has_more: true,
      }),
    });

    const client = new Desearch('test-key');
    const companies: Company[] = [];
    for await (const company of client.iterCompanyResults({
      task_id: COMPANY_TASK_ID,
      cursor: '5',
    })) {
      companies.push(company);
    }

    expect(companies).toEqual([]);
    expect(mockedFetch).toHaveBeenCalledTimes(1);
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/companies/tasks/${COMPANY_TASK_ID}/results?cursor=5`
    );
  });

  it('types the requests and results to the values the API documents', () => {
    const client = new Desearch('test-key');
    // Type-only checks: compiled by `tsc --noEmit`; these calls are never awaited or sent.
    const badRole = () =>
      client.companyEnrich({
        domains: ['acme.com'],
        // @ts-expect-error vp is not a leader role
        roles: ['vp'],
      });
    const badRequirement = () =>
      client.companySearch({
        query: 'fintech startups',
        // @ts-expect-error fax is not a requirement
        filters: { require: ['fax'] },
      });
    const badBudget = () =>
      client.companySearch({
        query: 'fintech startups',
        // @ts-expect-error max_cost_usd is a number of USD
        max_cost_usd: '10',
      });
    // @ts-expect-error type is search or enrich
    const badType = () => client.listCompanyTasks({ type: 'people' });
    const reason: CompanyCompletionReason = 'all_domains_processed';
    // @ts-expect-error domains_done is a worker stop_reason, not a completion reason
    const internal: CompanyCompletionReason = 'domains_done';
    const stage: CompanyTaskStage = 'enriching';
    const scope: CompanyTaskWarning['code'] = 'scope_not_applied';
    const email: CompanyEmail = {
      value: 'anna@acme.com',
      // @ts-expect-error verification status is valid, invalid, risky or unknown
      verification: { status: 'deliverable' },
    };
    expect([
      badRole,
      badRequirement,
      badBudget,
      badType,
      reason,
      internal,
      stage,
      scope,
      email,
    ]).toHaveLength(9);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('Monitors', () => {
  const API = 'https://api.desearch.ai';
  const MONITOR_ID = '6f1d0c9e-0d55-4b8e-9a3c-3c4d9b8e2a10';
  const RUN_ID = '0c6a3d7e-5b1f-4e2a-9c8d-1a2b3c4d5e6f';

  function monitor(overrides: Partial<Monitor> = {}): Monitor {
    return {
      monitor_id: MONITOR_ID,
      name: 'Bittensor subnet news',
      query: 'Bittensor subnet launches and updates',
      criteria: ['Announces a new subnet, release or partnership'],
      sources: ['web', 'x', 'reddit', 'youtube'],
      interval: '1d',
      options: {
        x: { count: 20, lang: 'en', min_likes: 0 },
        web: { count: 10 },
      },
      min_score: 60,
      summary: false,
      status: 'active',
      paused_reason: null,
      webhook: {
        url: 'https://example.com/hooks/desearch',
        events: ['monitor.items.found', 'monitor.run.failed'],
        consecutive_failures: 0,
        last_delivery: null,
      },
      metadata: { team: 'growth' },
      max_run_cost_usd: 0.0098,
      next_run_at: '2026-11-04T09:00:00Z',
      last_run: {
        run_id: RUN_ID,
        status: 'completed',
        item_count: 3,
        cost_usd: 0.0041,
        finished_at: '2026-11-03T09:00:41Z',
      },
      stats: { runs: 3, items: 12, spent_usd: 0.0213 },
      created_at: '2026-11-03T09:00:00Z',
      updated_at: '2026-11-03T09:00:41Z',
      ...overrides,
    };
  }

  function run(overrides: Partial<MonitorRun> = {}): MonitorRun {
    return {
      run_id: RUN_ID,
      monitor_id: MONITOR_ID,
      trigger: 'schedule',
      status: 'completed',
      fail_reason: null,
      window_start: '2026-11-02T09:00:00Z',
      window_end: '2026-11-03T09:00:00Z',
      item_count: 1,
      stats: {
        sources: {
          x: { fetched: 20, in_window: 18, new: 7, passed: 1, error: null },
        },
        screened: 7,
        passed: 1,
        screen: 'ai',
      },
      summary: null,
      reserved_usd: 0.0098,
      cost_usd: 0.0041,
      created_at: '2026-11-03T09:00:00Z',
      started_at: '2026-11-03T09:00:02Z',
      finished_at: '2026-11-03T09:00:41Z',
      ...overrides,
    };
  }

  function item(id: string, overrides: Partial<MonitorItem> = {}): MonitorItem {
    return {
      item_id: id,
      run_id: RUN_ID,
      source: 'x',
      url: `https://x.com/opentensor/status/${id}`,
      title: null,
      text: 'Subnet 64 is live on mainnet',
      author: {
        name: 'Opentensor',
        handle: 'opentensor',
        url: 'https://x.com/opentensor',
      },
      published_at: '2026-11-03T08:12:00Z',
      score: 91,
      signals: { relevant: 0.91, new_info: 0.84 },
      found_at: '2026-11-03T09:00:41Z',
      data: { likes: 120, reposts: 14, replies: 9, views: 5400 },
      ...overrides,
    };
  }

  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('creates a monitor with every field and returns the webhook secret', async () => {
    const created = { ...monitor(), webhook_secret: 'whsec_abc' };
    mockResponse({ body: created, status: 201 });

    const client = new Desearch('test-key');
    const payload = {
      query: 'Bittensor subnet launches and updates',
      name: 'Bittensor subnet news',
      criteria: ['Announces a new subnet, release or partnership'],
      sources: ['web', 'x', 'reddit', 'youtube'] as const,
      interval: '1d' as const,
      options: { x: { count: 20, lang: 'en' }, web: { count: 10 as const } },
      min_score: 60,
      summary: true,
      webhook: {
        url: 'https://example.com/hooks/desearch',
        events: ['monitor.items.found' as const],
      },
      metadata: { team: 'growth' },
      run_now: false,
    };
    const result = await client.createMonitor({
      ...payload,
      sources: [...payload.sources],
    });
    expect(result).toEqual(created);
    expect(result.webhook_secret).toBe('whsec_abc');

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/monitors`);
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(call.body!)).toEqual({
      ...payload,
      sources: ['web', 'x', 'reddit', 'youtube'],
    });
  });

  it('surfaces 402 and 409 on create as the standard HTTP error', async () => {
    mockResponse({
      body: '{"detail":"Your balance can\'t cover one run of this monitor. Add credits and try again."}',
      ok: false,
      status: 402,
    });
    mockResponse({
      body: '{"detail":"Too many monitors: you already have 25. Delete one to create another."}',
      ok: false,
      status: 409,
    });

    const client = new Desearch('test-key');
    await expect(
      client.createMonitor({ query: 'openai launches' })
    ).rejects.toThrow(/^HTTP 402: .*balance/);
    await expect(
      client.createMonitor({ query: 'openai launches' })
    ).rejects.toThrow(/^HTTP 409: .*Too many monitors/);
  });

  it('estimates a monitor, with an empty body by default', async () => {
    const estimate = {
      max_run_cost_usd: 0.0098,
      runs_per_month: 30,
      max_monthly_cost_usd: 0.294,
      breakdown: { web: 0.005, x: 0.0038, screen: 0.001 },
    };
    mockResponse({ body: estimate });
    mockResponse({ body: estimate });

    const client = new Desearch('test-key');
    await expect(
      client.estimateMonitor({
        sources: ['web', 'x'],
        options: { web: { count: 20 } },
        summary: true,
        interval: '6h',
      })
    ).resolves.toEqual(estimate);
    await client.estimateMonitor();

    expect(fetchCall(0).url).toBe(`${API}/desearch/monitors/estimate`);
    expect(fetchCall(0).method).toBe('POST');
    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      sources: ['web', 'x'],
      options: { web: { count: 20 } },
      summary: true,
      interval: '6h',
    });
    expect(JSON.parse(fetchCall(1).body!)).toEqual({});
  });

  it('lists monitors with a comma-separated status, limit and cursor', async () => {
    const page = { monitors: [monitor()], next_cursor: 'MjAyNi0xMS0wMw' };
    mockResponse({ body: page });
    mockResponse({ body: { monitors: [], next_cursor: null } });

    const client = new Desearch('test-key');
    await expect(
      client.listMonitors({
        status: ['active', 'paused'],
        limit: 10,
        cursor: 'abc',
      })
    ).resolves.toEqual(page);
    await client.listMonitors();

    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors?status=active%2Cpaused&limit=10&cursor=abc`
    );
    expect(fetchCall(1).url).toBe(`${API}/desearch/monitors`);
  });

  it('gets a monitor by id, URL-encoded, and a monitor object works as is', async () => {
    mockResponse({ body: monitor() });
    mockResponse({ body: monitor() });

    const client = new Desearch('test-key');
    await expect(client.getMonitor(monitor())).resolves.toEqual(monitor());
    await client.getMonitor({ monitor_id: 'a/b c' });

    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(0).url).toBe(`${API}/desearch/monitors/${MONITOR_ID}`);
    expect(fetchCall(1).url).toBe(`${API}/desearch/monitors/a%2Fb%20c`);
  });

  it('updates a monitor with PATCH and sends webhook: null to remove the webhook', async () => {
    const paused = monitor({
      status: 'paused',
      paused_reason: 'user',
      webhook: null,
    });
    mockResponse({ body: paused });

    const client = new Desearch('test-key');
    // A whole monitor object as the first argument: only monitor_id is used.
    await expect(
      client.updateMonitor(monitor(), {
        name: 'Renamed',
        status: 'paused',
        webhook: null,
      })
    ).resolves.toEqual(paused);

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/monitors/${MONITOR_ID}`);
    expect(call.method).toBe('PATCH');
    expect(call.headers).toEqual({
      Authorization: 'test-key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(call.body!)).toEqual({
      name: 'Renamed',
      status: 'paused',
      webhook: null,
    });
  });

  it('deletes a monitor and surfaces 404 for an unknown one', async () => {
    mockResponse({ body: { monitor_id: MONITOR_ID, deleted: true } });
    mockResponse({
      body: '{"detail":"Monitor not found"}',
      ok: false,
      status: 404,
    });

    const client = new Desearch('test-key');
    await expect(
      client.deleteMonitor({ monitor_id: MONITOR_ID })
    ).resolves.toEqual({
      monitor_id: MONITOR_ID,
      deleted: true,
    });
    await expect(
      client.deleteMonitor({ monitor_id: MONITOR_ID })
    ).rejects.toThrow('HTTP 404: {"detail":"Monitor not found"}');

    expect(fetchCall(0).method).toBe('DELETE');
    expect(fetchCall(0).url).toBe(`${API}/desearch/monitors/${MONITOR_ID}`);
    expect(fetchCall(0).body).toBeUndefined();
  });

  it('triggers a run without a body and surfaces a run in progress (409)', async () => {
    const queued = run({
      trigger: 'manual',
      status: 'queued',
      item_count: 0,
      cost_usd: null,
    });
    mockResponse({ body: queued, status: 202 });
    mockResponse({
      body: '{"detail":"This monitor is already running."}',
      ok: false,
      status: 409,
    });

    const client = new Desearch('test-key');
    await expect(
      client.triggerMonitor({ monitor_id: MONITOR_ID })
    ).resolves.toEqual(queued);
    await expect(
      client.triggerMonitor({ monitor_id: MONITOR_ID })
    ).rejects.toThrow(
      'HTTP 409: {"detail":"This monitor is already running."}'
    );

    const call = fetchCall(0);
    expect(call.url).toBe(`${API}/desearch/monitors/${MONITOR_ID}/trigger`);
    expect(call.method).toBe('POST');
    expect(call.headers).toEqual({ Authorization: 'test-key' });
    expect(call.body).toBeUndefined();
  });

  // desearch-public-api #779: a monthly spend limit per monitor.
  it('sends monthly_limit_usd on create only when set, and returns the month spend', async () => {
    const limited = monitor({
      monthly_limit_usd: 5,
      spent_this_month_usd: 0.0213,
      items_this_month: 12,
    });
    mockResponse({ body: limited, status: 201 });
    mockResponse({ body: monitor(), status: 201 });

    const client = new Desearch('test-key');
    const result = await client.createMonitor({
      query: 'Bittensor subnet launches and updates',
      monthly_limit_usd: 5,
    });
    expect(result.monthly_limit_usd).toBe(5);
    expect(result.spent_this_month_usd).toBe(0.0213);
    expect(result.items_this_month).toBe(12);
    await client.createMonitor({
      query: 'Bittensor subnet launches and updates',
    });

    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      query: 'Bittensor subnet launches and updates',
      monthly_limit_usd: 5,
    });
    // Left out, the field is not sent: an API without the limit would refuse it (extra fields are forbidden).
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      query: 'Bittensor subnet launches and updates',
    });
  });

  it('updates the monthly limit, removes it with null, and reads a monitor paused at its limit', async () => {
    const waiting = monitor({
      status: 'paused',
      paused_reason: 'monthly_limit',
      monthly_limit_usd: 1,
      spent_this_month_usd: 0.9951,
      items_this_month: 40,
      next_run_at: '2027-01-01T00:00:00Z',
    });
    mockResponse({ body: waiting });
    mockResponse({ body: monitor({ monthly_limit_usd: null }) });
    mockResponse({ body: monitor({ name: 'Renamed', monthly_limit_usd: 1 }) });

    const client = new Desearch('test-key');
    const paused = await client.updateMonitor(
      { monitor_id: MONITOR_ID },
      { monthly_limit_usd: 1 }
    );
    expect(paused.paused_reason).toBe('monthly_limit');
    expect(paused.next_run_at).toBe('2027-01-01T00:00:00Z');
    const removed = await client.updateMonitor(
      { monitor_id: MONITOR_ID },
      { monthly_limit_usd: null }
    );
    expect(removed.monthly_limit_usd).toBeNull();
    await client.updateMonitor({ monitor_id: MONITOR_ID }, { name: 'Renamed' });

    expect(fetchCall(0).method).toBe('PATCH');
    expect(JSON.parse(fetchCall(0).body!)).toEqual({ monthly_limit_usd: 1 });
    // null is sent: it removes the limit.
    expect(JSON.parse(fetchCall(1).body!)).toEqual({ monthly_limit_usd: null });
    // Left out, the limit is kept.
    expect(JSON.parse(fetchCall(2).body!)).toEqual({ name: 'Renamed' });
  });

  it('surfaces monthly_limit_reached (409) and monthly_limit_below_run (422) with their error_code', async () => {
    const reached =
      '{"detail":"This run could take this month\'s spend past the monitor\'s monthly_limit_usd, so it did not start and nothing was charged. Raise the limit, or it runs again on the 1st (UTC).","error_code":"monthly_limit_reached"}';
    const belowRun =
      '{"detail":"monthly_limit_usd is below what one run of this monitor can cost, so it would never run. Set at least max_run_cost_usd (see POST /desearch/monitors/estimate).","error_code":"monthly_limit_below_run"}';
    mockResponse({ body: reached, ok: false, status: 409 });
    mockResponse({ body: belowRun, ok: false, status: 422 });
    mockResponse({ body: belowRun, ok: false, status: 422 });

    const client = new Desearch('test-key');
    await expect(
      client.triggerMonitor({ monitor_id: MONITOR_ID })
    ).rejects.toThrow(`HTTP 409: ${reached}`);
    await expect(
      client.createMonitor({ query: 'openai launches', monthly_limit_usd: 1 })
    ).rejects.toThrow(/^HTTP 422: .*"error_code":"monthly_limit_below_run"/);
    await expect(
      client.updateMonitor({ monitor_id: MONITOR_ID }, { monthly_limit_usd: 1 })
    ).rejects.toThrow(/^HTTP 422: .*"error_code":"monthly_limit_below_run"/);
  });

  it('reads a run refused at the monthly limit', async () => {
    const refused = run({
      status: 'failed',
      fail_reason: 'monthly_limit_reached',
      item_count: 0,
      stats: {},
      reserved_usd: 0,
      cost_usd: 0,
    });
    mockResponse({ body: { ...refused, items: [] } });

    const client = new Desearch('test-key');
    const result = await client.getMonitorRun({
      monitor_id: MONITOR_ID,
      run_id: RUN_ID,
    });
    expect(result.fail_reason).toBe('monthly_limit_reached');
    expect(result.cost_usd).toBe(0);
  });

  it('types the monthly limit fields to the values the API documents', () => {
    const client = new Desearch('test-key');
    // Type-only checks: compiled by `tsc --noEmit`; these calls are never awaited or sent.
    const pausedReason: MonitorPausedReason = 'monthly_limit';
    const failReason: MonitorRunFailReason = 'monthly_limit_reached';
    // @ts-expect-error the pause reason is monthly_limit, not monthly_limit_reached
    const wrongPause: MonitorPausedReason = 'monthly_limit_reached';
    const nullOnCreate = () =>
      client.createMonitor({
        query: 'q q q',
        // @ts-expect-error null removes the limit only on update; create leaves it out
        monthly_limit_usd: null,
      });
    const badLimit = () =>
      client.updateMonitor(
        { monitor_id: MONITOR_ID },
        // @ts-expect-error monthly_limit_usd is a number of USD
        { monthly_limit_usd: '5' }
      );
    expect([
      pausedReason,
      failReason,
      wrongPause,
      nullOnCreate,
      badLimit,
    ]).toHaveLength(5);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('lists runs with limit and cursor, reading only those from a monitor object', async () => {
    const page = { runs: [run()], next_cursor: 'next-runs' };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    await expect(
      client.listMonitorRuns({ ...monitor(), limit: 5, cursor: 'prev' })
    ).resolves.toEqual(page);

    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/runs?limit=5&cursor=prev`
    );
  });

  it('gets one run with its items, and a run object works as is', async () => {
    const detail = { ...run(), items: [item('1842')] };
    mockResponse({ body: detail });

    const client = new Desearch('test-key');
    const result = await client.getMonitorRun(run());
    expect(result).toEqual(detail);
    expect(result.items[0].score).toBe(91);

    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/runs/${RUN_ID}`
    );
  });

  it('lists items with source, limit and cursor, and returns metadata when opted in', async () => {
    const page = { items: [item('1842')], next_cursor: '1842' };
    mockResponse({ body: page });

    const client = new Desearch('test-key');
    await expect(
      client.listMonitorItems(
        { monitor_id: MONITOR_ID, source: 'x', limit: 1, cursor: '1900' },
        { includeMetadata: true }
      )
    ).resolves.toEqual({ data: page, metadata: {} });

    expect(fetchCall(0).method).toBe('GET');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/items?source=x&limit=1&cursor=1900`
    );
  });

  it('iterates over every item by following next_cursor until it is null', async () => {
    mockResponse({
      body: { items: [item('30'), item('29')], next_cursor: '29' },
    });
    mockResponse({
      body: { items: [item('28'), item('27')], next_cursor: '27' },
    });
    mockResponse({ body: { items: [item('26')], next_cursor: null } });

    const client = new Desearch('test-key');
    const ids: string[] = [];
    for await (const found of client.iterMonitorItems({
      monitor_id: MONITOR_ID,
      source: 'reddit',
      limit: 2,
    })) {
      ids.push(found.item_id);
    }

    expect(ids).toEqual(['30', '29', '28', '27', '26']);
    expect(mockedFetch.mock.calls.map(([url]) => url)).toEqual([
      `${API}/desearch/monitors/${MONITOR_ID}/items?source=reddit&limit=2`,
      `${API}/desearch/monitors/${MONITOR_ID}/items?source=reddit&limit=2&cursor=29`,
      `${API}/desearch/monitors/${MONITOR_ID}/items?source=reddit&limit=2&cursor=27`,
    ]);
  });

  it('stops iterating on an empty page even when a cursor comes back', async () => {
    mockResponse({ body: { items: [], next_cursor: '5' } });

    const client = new Desearch('test-key');
    const items: MonitorItem[] = [];
    for await (const found of client.iterMonitorItems({
      monitor_id: MONITOR_ID,
    })) {
      items.push(found);
    }
    expect(items).toEqual([]);
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it('sends a test event and reports what the endpoint answered', async () => {
    const answer = {
      delivered: false,
      status_code: 405,
      error: 'HTTP 405',
      duration_ms: 212,
    };
    mockResponse({ body: answer });
    mockResponse({
      body: '{"detail":"This monitor has no webhook. Add one first."}',
      ok: false,
      status: 400,
    });

    const client = new Desearch('test-key');
    await expect(
      client.testMonitorWebhook({ monitor_id: MONITOR_ID })
    ).resolves.toEqual(answer);
    await expect(
      client.testMonitorWebhook({ monitor_id: MONITOR_ID })
    ).rejects.toThrow(/^HTTP 400: .*no webhook/);

    expect(fetchCall(0).method).toBe('POST');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/webhook/test`
    );
    expect(fetchCall(0).body).toBeUndefined();
  });

  it('rotates the webhook secret', async () => {
    mockResponse({ body: { webhook_secret: 'whsec_new' } });

    const client = new Desearch('test-key');
    await expect(
      client.rotateMonitorWebhookSecret({ monitor_id: MONITOR_ID })
    ).resolves.toEqual({ webhook_secret: 'whsec_new' });

    expect(fetchCall(0).method).toBe('POST');
    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/webhook/rotate-secret`
    );
  });

  it('sends watched accounts and the TikTok source as given, and returns them as the API cleaned them', async () => {
    const cleaned = monitor({
      sources: ['x', 'reddit', 'youtube', 'tiktok'],
      options: {
        x: { count: 20, lang: 'en', accounts: ['OpenAI', 'AnthropicAI'] },
        reddit: { subreddits: ['LocalLLaMA'] },
        youtube: { channels: ['@OpenAI', 'UCXZCJLdBC09xxGZ6gcdrc6A'] },
        tiktok: { count: 20, accounts: ['openai'] },
      },
      min_score: 0,
    });
    mockResponse({ body: cleaned, status: 201 });
    mockResponse({ body: cleaned });

    const client = new Desearch('test-key');
    const options = {
      x: {
        lang: 'en',
        accounts: ['@OpenAI', 'https://x.com/AnthropicAI'],
      },
      reddit: { subreddits: ['r/LocalLLaMA'] },
      youtube: {
        channels: [
          'OpenAI',
          'https://www.youtube.com/channel/UCXZCJLdBC09xxGZ6gcdrc6A',
        ],
      },
      tiktok: { count: 20 as const, accounts: ['@openai'] },
    };
    const result = await client.createMonitor({
      query: 'Product launches',
      sources: ['x', 'reddit', 'youtube', 'tiktok'],
      options,
      min_score: 0,
    });
    expect(result.options.x?.accounts).toEqual(['OpenAI', 'AnthropicAI']);
    expect(result.options.tiktok?.accounts).toEqual(['openai']);
    await client.updateMonitor(result, {
      options: { tiktok: { accounts: ['openai'] } },
    });

    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      query: 'Product launches',
      sources: ['x', 'reddit', 'youtube', 'tiktok'],
      options,
      min_score: 0,
    });
    expect(fetchCall(1).method).toBe('PATCH');
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      options: { tiktok: { accounts: ['openai'] } },
    });
  });

  it('surfaces a bad account name as the standard HTTP 422 error', async () => {
    mockResponse({
      body: '{"detail":[{"loc":["body","options","x","accounts"],"msg":"Value error, \'not a name!\' is not an X username","type":"value_error"}]}',
      ok: false,
      status: 422,
    });

    const client = new Desearch('test-key');
    await expect(
      client.createMonitor({
        query: 'Product launches',
        sources: ['x'],
        options: { x: { accounts: ['not a name!'] } },
      })
    ).rejects.toThrow(/^HTTP 422: .*not an X username/);
  });

  it('reads accounts_failed from run stats and account and TikTok fields from items', async () => {
    const tiktokItem = item('77', {
      source: 'tiktok',
      url: 'https://www.tiktok.com/@openai/video/7420000000000000000',
      data: {
        account: 'openai',
        views: 120000,
        likes: 9100,
        comments: 310,
        shares: 85,
        duration_s: 42,
        thumbnail: 'https://p16-sign.tiktokcdn.com/thumb.jpeg',
      },
    });
    const detail = {
      ...run({
        stats: {
          sources: {
            tiktok: {
              fetched: 10,
              in_window: 4,
              new: 4,
              passed: 1,
              error: null,
              accounts_failed: ['private_account'],
            },
          },
          screened: 4,
          passed: 1,
          screen: 'ai',
        },
      }),
      items: [tiktokItem],
    };
    mockResponse({ body: detail });

    const client = new Desearch('test-key');
    const result = await client.getMonitorRun(run());
    expect(result.stats.sources?.tiktok?.accounts_failed).toEqual([
      'private_account',
    ]);
    expect(result.items[0].source).toBe('tiktok');
    expect(result.items[0].data.account).toBe('openai');
    expect(result.items[0].data.duration_s).toBe(42);
  });

  it('sends TikTok and Instagram hashtags as given, and returns them as the API cleaned them', async () => {
    const cleaned = monitor({
      sources: ['tiktok', 'instagram'],
      options: {
        tiktok: { count: 10, accounts: ['openai'], hashtags: ['სილამაზე', 'skincare'] },
        instagram: { hashtags: ['skincare', 'სილამაზე'] },
      },
      min_score: 0,
    });
    mockResponse({ body: cleaned, status: 201 });

    const client = new Desearch('test-key');
    const options = {
      tiktok: {
        accounts: ['@openai'],
        hashtags: ['#სილამაზე', 'https://www.tiktok.com/tag/skincare'],
      },
      // Instagram may watch hashtags without accounts.
      instagram: {
        hashtags: ['https://www.instagram.com/explore/tags/skincare/', 'სილამაზე'],
      },
    };
    const result = await client.createMonitor({
      query: 'Posts about our skincare brand',
      sources: ['tiktok', 'instagram'],
      options,
      min_score: 0,
    });
    expect(result.options.tiktok?.hashtags).toEqual(['სილამაზე', 'skincare']);
    expect(result.options.instagram?.hashtags).toEqual(['skincare', 'სილამაზე']);
    expect(JSON.parse(fetchCall(0).body!)).toEqual({
      query: 'Posts about our skincare brand',
      sources: ['tiktok', 'instagram'],
      options,
      min_score: 0,
    });
  });

  it('reads hashtags_failed from run stats and the hashtag and post fields from items', async () => {
    const tiktokItem = item('78', {
      source: 'tiktok',
      url: 'https://www.tiktok.com/@someone/video/7570000000000000001',
      data: {
        hashtag: 'skincare',
        post_id: '7570000000000000001',
        type: 'video',
        views: 3400,
        likes: 210,
        comments: 8,
        shares: 3,
        saves: 14,
        duration_s: 21,
        hashtags: ['skincare', 'serum'],
        mentions: ['skincarebrand'],
        media: ['https://v16.tiktokcdn.com/video.mp4'],
        thumbnail: 'https://p16-sign.tiktokcdn.com/thumb.jpeg',
      },
    });
    const facebookItem = item('79', {
      source: 'facebook',
      data: { account: 'NASA', post_id: '1234567890', type: 'reel', views: 52000, hashtags: [], media: [] },
    });
    const detail = {
      ...run({
        stats: {
          sources: {
            instagram: {
              fetched: 12,
              in_window: 3,
              new: 3,
              passed: 0,
              error: null,
              hashtags_failed: ['gone_tag'],
            },
          },
          screened: 3,
          passed: 0,
          screen: 'ai',
        },
      }),
      items: [tiktokItem, facebookItem],
    };
    mockResponse({ body: detail });

    const client = new Desearch('test-key');
    const result = await client.getMonitorRun(run());
    expect(result.stats.screen).toBe('ai');
    expect(result.stats.sources?.instagram?.hashtags_failed).toEqual(['gone_tag']);
    const tiktok = result.items[0].data as MonitorTikTokItemData;
    expect(tiktok.hashtag).toBe('skincare');
    expect(tiktok.post_id).toBe('7570000000000000001');
    expect(tiktok.saves).toBe(14);
    expect(tiktok.mentions).toEqual(['skincarebrand']);
    expect((result.items[1].data as MonitorFacebookItemData).views).toBe(52000);
  });

  it('sends the Instagram, Facebook and Meta ads sources and Threads accounts as given, and returns them as the API cleaned them', async () => {
    const sources: Monitor['sources'] = [
      'instagram',
      'facebook',
      'threads',
      'meta_ads',
    ];
    const cleaned = monitor({
      query: 'ChatGPT',
      sources,
      options: {
        instagram: { accounts: ['openai', 'nasa'] },
        facebook: { pages: ['NASA', '100064869009429'] },
        threads: { accounts: ['zuck', 'mosseri'] },
        meta_ads: { count: 20 },
      },
    });
    const estimate = {
      max_run_cost_usd: 0.02742,
      runs_per_month: 30,
      max_monthly_cost_usd: 0.8226,
      breakdown: {
        instagram: 0.006,
        facebook: 0.006,
        threads: 0.00414,
        meta_ads: 0.003,
        screening: 0.00828,
      },
    };
    mockResponse({ body: estimate });
    mockResponse({ body: cleaned, status: 201 });
    mockResponse({ body: cleaned });

    const client = new Desearch('test-key');
    const options = {
      instagram: {
        accounts: ['@openai', 'https://www.instagram.com/nasa/?hl=en'],
      },
      facebook: {
        pages: [
          'https://www.facebook.com/NASA/',
          'https://www.facebook.com/profile.php?id=100064869009429',
        ],
      },
      threads: { accounts: ['https://www.threads.com/@zuck', '@mosseri'] },
      meta_ads: { count: 20 as const },
    };
    await expect(client.estimateMonitor({ sources, options })).resolves.toEqual(
      estimate
    );
    const result = await client.createMonitor({
      query: 'ChatGPT',
      sources,
      options,
    });
    expect(result.options.instagram?.accounts).toEqual(['openai', 'nasa']);
    expect(result.options.facebook?.pages).toEqual(['NASA', '100064869009429']);
    expect(result.options.threads?.accounts).toEqual(['zuck', 'mosseri']);
    expect(result.options.meta_ads?.count).toBe(20);
    await client.updateMonitor(result, {
      options: { ...result.options, meta_ads: { count: 30 } },
    });

    expect(fetchCall(0).url).toBe(`${API}/desearch/monitors/estimate`);
    expect(JSON.parse(fetchCall(0).body!)).toEqual({ sources, options });
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      query: 'ChatGPT',
      sources,
      options,
    });
    expect(fetchCall(2).method).toBe('PATCH');
    expect(JSON.parse(fetchCall(2).body!)).toEqual({
      options: {
        instagram: { accounts: ['openai', 'nasa'] },
        facebook: { pages: ['NASA', '100064869009429'] },
        threads: { accounts: ['zuck', 'mosseri'] },
        meta_ads: { count: 30 },
      },
    });
  });

  it('surfaces an Instagram or Facebook source without accounts as HTTP 422, on create and update', async () => {
    // Create: a body validator, so detail is a list; PATCH checks the monitor as patched.
    mockResponse({
      body: '{"detail":[{"type":"value_error","loc":["body"],"msg":"Value error, Instagram watches accounts or hashtags: add at least one in options.instagram.accounts or options.instagram.hashtags"}]}',
      ok: false,
      status: 422,
    });
    mockResponse({
      body: '{"detail":"Facebook watches pages: add at least one in options.facebook.pages"}',
      ok: false,
      status: 422,
    });

    const client = new Desearch('test-key');
    await expect(
      client.createMonitor({
        query: 'Product launches',
        sources: ['instagram'],
      })
    ).rejects.toThrow(/^HTTP 422: .*options\.instagram\.accounts or options\.instagram\.hashtags/);
    await expect(
      client.updateMonitor(
        { monitor_id: MONITOR_ID },
        { sources: ['x', 'facebook'] }
      )
    ).rejects.toThrow(/^HTTP 422: .*options\.facebook\.pages/);
    expect(JSON.parse(fetchCall(1).body!)).toEqual({
      sources: ['x', 'facebook'],
    });
  });

  it('reads webhook.last_delivery: null before the first delivery, then the newest delivery', async () => {
    const pending: MonitorWebhookDelivery = {
      event: 'monitor.items.found',
      status: 'pending',
      attempts: 2,
      status_code: 503,
      error: 'HTTP 503',
      created_at: '2026-11-04T09:00:41Z',
      next_attempt_at: '2026-11-04T09:06:41Z',
      delivered_at: null,
    };
    mockResponse({ body: monitor() });
    mockResponse({
      body: monitor({
        webhook: {
          url: 'https://example.com/hooks/desearch',
          events: ['monitor.items.found', 'monitor.run.failed'],
          consecutive_failures: 0,
          last_delivery: pending,
        },
      }),
    });

    const client = new Desearch('test-key');
    const fresh = await client.getMonitor({ monitor_id: MONITOR_ID });
    expect(fresh.webhook).toHaveProperty('last_delivery', null);
    const retrying = await client.getMonitor({ monitor_id: MONITOR_ID });
    expect(retrying.webhook?.last_delivery).toEqual(pending);
    expect(retrying.webhook?.last_delivery?.status).toBe('pending');
    expect(retrying.webhook?.last_delivery?.next_attempt_at).toBe(
      '2026-11-04T09:06:41Z'
    );
  });

  it('filters items by the new sources and reads their fields and signals.criteria', async () => {
    const ad = item('91', {
      source: 'meta_ads',
      url: 'https://www.facebook.com/ads/library/?id=1234567890',
      title: 'Try ChatGPT for work',
      text: 'Draft, summarize and brainstorm with ChatGPT.',
      author: { name: 'OpenAI', handle: null, url: null },
      score: 95,
      signals: { relevant: 0.95, criteria: 0.97 },
      data: {
        page: 'OpenAI',
        active: true,
        cta: 'Learn more',
        link: 'https://chatgpt.com/',
        platforms: ['facebook', 'instagram'],
        thumbnail: 'https://scontent.xx.fbcdn.net/ad.jpg',
      },
    });
    const items = [
      ad,
      item('92', {
        source: 'instagram',
        data: {
          account: 'nasa',
          likes: 51000,
          comments: 420,
          views: null,
          media_type: 'image',
          thumbnail: 'https://scontent.cdninstagram.com/thumb.jpg',
        },
      }),
      item('93', {
        source: 'facebook',
        data: { account: 'NASA', reactions: 3100, comments: 210, shares: 95 },
      }),
      item('94', {
        source: 'threads',
        data: { account: 'zuck', likes: 8800 },
      }),
    ];
    mockResponse({ body: { items: [ad], next_cursor: null } });
    mockResponse({ body: { items, next_cursor: null } });

    const client = new Desearch('test-key');
    const ads = await client.listMonitorItems({
      monitor_id: MONITOR_ID,
      source: 'meta_ads',
    });
    const all = await client.listMonitorItems({ monitor_id: MONITOR_ID });

    expect(fetchCall(0).url).toBe(
      `${API}/desearch/monitors/${MONITOR_ID}/items?source=meta_ads`
    );
    expect(ads.items[0].signals.criteria).toBe(0.97);
    expect(ads.items[0].signals.new_info).toBeUndefined();
    const adData = ads.items[0].data as MonitorMetaAdsItemData;
    expect(adData.link).toBe('https://chatgpt.com/');
    expect(adData.platforms).toEqual(['facebook', 'instagram']);
    expect(adData.active).toBe(true);
    const [, instagram, facebook, threads] = all.items;
    expect((instagram.data as MonitorInstagramItemData).media_type).toBe(
      'image'
    );
    expect(instagram.data.account).toBe('nasa');
    expect((facebook.data as MonitorFacebookItemData).reactions).toBe(3100);
    expect((threads.data as MonitorThreadsItemData).likes).toBe(8800);
  });

  it('types the requests to the values the API documents', () => {
    const client = new Desearch('test-key');
    // Type-only checks: compiled by `tsc --noEmit`; these calls are never awaited or sent.
    const badInterval = () =>
      // @ts-expect-error 2d is not an interval
      client.createMonitor({ query: 'q', interval: '2d' });
    const badSource = () =>
      // @ts-expect-error linkedin is not a monitor source
      client.createMonitor({ query: 'q', sources: ['linkedin'] });
    const tiktok = () =>
      client.createMonitor({
        query: 'q',
        sources: ['tiktok'],
        options: { tiktok: { count: 30, accounts: ['@openai'] } },
      });
    const badWebCount = () =>
      // @ts-expect-error web.count is 10, 15 or 20
      client.estimateMonitor({ options: { web: { count: 12 } } });
    const badTikTokCount = () =>
      // @ts-expect-error tiktok.count is 10, 20 or 30
      client.estimateMonitor({ options: { tiktok: { count: 15 } } });
    const social = () =>
      client.createMonitor({
        query: 'ChatGPT',
        sources: ['instagram', 'facebook', 'threads', 'meta_ads'],
        options: {
          instagram: { accounts: ['@openai'] },
          facebook: { pages: ['NASA'] },
          threads: { accounts: ['@zuck'] },
          meta_ads: { count: 30 },
        },
      });
    const badMetaAdsCount = () =>
      // @ts-expect-error meta_ads.count is 10, 20 or 30
      client.estimateMonitor({ options: { meta_ads: { count: 15 } } });
    const badFacebookAccounts = () =>
      client.estimateMonitor({
        // @ts-expect-error facebook watches pages, not accounts
        options: { facebook: { accounts: ['NASA'] } },
      });
    const badThreadsCount = () =>
      client.estimateMonitor({
        // @ts-expect-error threads has no count
        options: { threads: { count: 10 } },
      });
    const badStatus = () =>
      // @ts-expect-error status is active or paused
      client.updateMonitor({ monitor_id: MONITOR_ID }, { status: 'deleted' });
    const badItemsSource = () =>
      // @ts-expect-error ads is not a monitor source (meta_ads is)
      client.listMonitorItems({ monitor_id: MONITOR_ID, source: 'ads' });
    const badFacebookSort = () =>
      // @ts-expect-error facebookSearch sort is impressions or recent
      client.facebookSearch({ query: 'q', sort: 'latest' });
    expect([
      badInterval,
      badSource,
      tiktok,
      badWebCount,
      badTikTokCount,
      social,
      badMetaAdsCount,
      badFacebookAccounts,
      badThreadsCount,
      badStatus,
      badItemsSource,
      badFacebookSort,
    ]).toHaveLength(12);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('verifyWebhookSignature', () => {
  // Signed by the API's own signer (src/utils/webhooks.py) with this secret, time and body.
  const SECRET = 'whsec_test_secret';
  const T = 1793700041;
  const BODY = '{"id":"5521","type":"monitor.items.found","items":[]}';
  const V1 = 'f4d11312444751f4482c48e61ee3534472e3db1e5a6767e374b25846f95508e1';
  const HEADER = `t=${T},v1=${V1}`;

  it('exports the header name and the default tolerance', () => {
    expect(WEBHOOK_SIGNATURE_HEADER).toBe('Desearch-Signature');
    expect(WEBHOOK_TOLERANCE_SECONDS).toBe(300);
  });

  it('accepts the API signature over the raw body as a string or bytes', () => {
    expect(verifyWebhookSignature(SECRET, HEADER, BODY, { now: T })).toBe(true);
    expect(
      verifyWebhookSignature(SECRET, HEADER, Buffer.from(BODY), {
        now: T + 299,
      })
    ).toBe(true);
    expect(
      verifyWebhookSignature(SECRET, HEADER, new TextEncoder().encode(BODY), {
        now: T - 300,
      })
    ).toBe(true);
    // Spaces around parts, upper-case hex and an extra unknown scheme are fine.
    expect(
      verifyWebhookSignature(
        SECRET,
        ` t=${T}, v0=abc, v1=${V1.toUpperCase()} `,
        BODY,
        { now: T }
      )
    ).toBe(true);
  });

  it('accepts the header when any of several v1 signatures matches', () => {
    const other = '0'.repeat(64);
    expect(
      verifyWebhookSignature(SECRET, `t=${T},v1=${other},v1=${V1}`, BODY, {
        now: T,
      })
    ).toBe(true);
  });

  it('rejects a tampered body, a re-serialized body and the wrong secret', () => {
    expect(
      verifyWebhookSignature(SECRET, HEADER, BODY.replace('5521', '5522'), {
        now: T,
      })
    ).toBe(false);
    expect(
      verifyWebhookSignature(
        SECRET,
        HEADER,
        JSON.stringify(JSON.parse(BODY), null, 2),
        { now: T }
      )
    ).toBe(false);
    expect(
      verifyWebhookSignature('whsec_other', HEADER, BODY, { now: T })
    ).toBe(false);
    // The secret is the key as returned, prefix included.
    expect(
      verifyWebhookSignature('test_secret', HEADER, BODY, { now: T })
    ).toBe(false);
  });

  it('rejects a timestamp more than the tolerance away, in the past or the future', () => {
    expect(verifyWebhookSignature(SECRET, HEADER, BODY, { now: T + 301 })).toBe(
      false
    );
    expect(verifyWebhookSignature(SECRET, HEADER, BODY, { now: T - 301 })).toBe(
      false
    );
    expect(
      verifyWebhookSignature(SECRET, HEADER, BODY, {
        now: T + 3600,
        toleranceSeconds: 3600,
      })
    ).toBe(true);
    // A changed timestamp breaks the signature even inside the window.
    expect(
      verifyWebhookSignature(SECRET, `t=${T + 1},v1=${V1}`, BODY, { now: T })
    ).toBe(false);
  });

  it('uses the current time by default', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date((T + 10) * 1000));
      expect(verifyWebhookSignature(SECRET, HEADER, BODY)).toBe(true);
      vi.setSystemTime(new Date((T + 600) * 1000));
      expect(verifyWebhookSignature(SECRET, HEADER, BODY)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects missing and malformed headers', () => {
    const cases: (string | null | undefined)[] = [
      undefined,
      null,
      '',
      V1,
      `v1=${V1}`,
      `t=${T}`,
      `t=abc,v1=${V1}`,
      `t=${T}.5,v1=${V1}`,
      `t=-${T},v1=${V1}`,
      `t=${T},t=${T},v1=${V1}`,
      `t=${T},v1=${V1.slice(0, 63)}`,
      `t=${T},v1=${V1}00`,
      `t=${T},v1=${'z'.repeat(64)}`,
      `t=${T};v1=${V1}`,
    ];
    for (const header of cases) {
      expect(verifyWebhookSignature(SECRET, header, BODY, { now: T })).toBe(
        false
      );
    }
    expect(verifyWebhookSignature('', HEADER, BODY, { now: T })).toBe(false);
  });

  it('throws on a parsed body instead of failing silently', () => {
    expect(() =>
      verifyWebhookSignature(SECRET, HEADER, JSON.parse(BODY) as never, {
        now: T,
      })
    ).toThrow(TypeError);
  });

  it('types a delivery body', () => {
    const event: MonitorWebhookEvent = {
      id: '5521',
      type: 'monitor.items.found',
      created_at: '2026-11-03T09:00:41Z',
      monitor: { monitor_id: 'm', name: 'n', metadata: {} },
      run: null,
      items: [],
    };
    // @ts-expect-error monitor.deleted is not an event
    const bad: MonitorWebhookEvent['type'] = 'monitor.deleted';
    expect([event, bad]).toHaveLength(2);
  });
});
