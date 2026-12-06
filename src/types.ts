// ============================================================================
// Enums and Literal Types
// ============================================================================

export type ToolEnum =
  | 'web'
  | 'hackernews'
  | 'reddit'
  | 'wikipedia'
  | 'youtube'
  | 'twitter'
  | 'arxiv';

export type WebToolEnum =
  | 'web'
  | 'hackernews'
  | 'reddit'
  | 'wikipedia'
  | 'youtube'
  | 'arxiv';

export type DateFilterEnum =
  | 'PAST_24_HOURS'
  | 'PAST_2_DAYS'
  | 'PAST_WEEK'
  | 'PAST_2_WEEKS'
  | 'PAST_MONTH'
  | 'PAST_2_MONTHS'
  | 'PAST_YEAR'
  | 'PAST_2_YEARS';

export type ResultTypeEnum = 'ONLY_LINKS' | 'LINKS_WITH_FINAL_SUMMARY';

// ============================================================================
// Request Types
// ============================================================================

export interface AiSearchRequest {
  /** Search query prompt */
  prompt: string;
  /** A list of tools to be used for the search */
  tools: (ToolEnum | string)[];
  /** The start date for the search query. Format: YYYY-MM-DDTHH:MM:SSZ (UTC) */
  start_date?: string | null;
  /** The end date for the search query. Format: YYYY-MM-DDTHH:MM:SSZ (UTC) */
  end_date?: string | null;
  /** Predefined date filters for the search results */
  date_filter?: DateFilterEnum | null;
  /** The result type to be used for the search */
  result_type?: ResultTypeEnum | null;
  /** Restrict Web Search results to these domains. */
  include_domains?: string[] | null;
  /** Drop Web Search results from these domains. */
  exclude_domains?: string[] | null;
  /** The system message to be used for the search */
  system_message?: string | null;
  /** System message for scoring the response */
  scoring_system_message?: string | null;
  /** The number of results to return per source. Min 10. Max 200. */
  count?: number | null;
}

export interface AiWebLinksSearchRequest {
  /** Search query prompt */
  prompt: string;
  /** List of tools to search with */
  tools: (WebToolEnum | string)[];
  /** The number of results to return per source. Min 10. Max 200. */
  count?: number | null;
}

export interface AiXLinksSearchRequest {
  /** Search query prompt */
  prompt: string;
  /** The number of results to return per source. Min 10. Max 200. */
  count?: number | null;
}

export interface XSearchParams {
  /** Advanced search query */
  query: string;
  /** Sort by Top or Latest */
  sort?: string | null;
  /** User to search for */
  user?: string | null;
  /** Start date in UTC (YYYY-MM-DD format) */
  start_date?: string | null;
  /** End date in UTC (YYYY-MM-DD format) */
  end_date?: string | null;
  /** Language code (e.g., en, es, fr) */
  lang?: string | null;
  /** Filter for verified users */
  verified?: boolean | null;
  /** Filter for blue checkmark verified users */
  blue_verified?: boolean | null;
  /** Include only tweets with quotes */
  is_quote?: boolean | null;
  /** Include only tweets with videos */
  is_video?: boolean | null;
  /** Include only tweets with images */
  is_image?: boolean | null;
  /** Minimum number of retweets */
  min_retweets?: number | string | null;
  /** Minimum number of replies */
  min_replies?: number | string | null;
  /** Minimum number of likes */
  min_likes?: number | string | null;
  /** Number of tweets to retrieve (1-100) */
  count?: number | null;
}

export interface XPostsByUrlsParams {
  /** List of urls that is to be retrieved */
  urls: string[];
}

export interface XPostByIdParams {
  /** The unique ID of the post */
  id: string;
}

export interface XPostsByUserParams {
  /** User to search for */
  user: string;
  /** Advanced search query */
  query?: string;
  /** Number of tweets to retrieve (1-100) */
  count?: number;
}

export interface XPostRetweetersParams {
  /** The ID of the post to get retweeters for */
  id: string;
  /** Cursor for pagination */
  cursor?: string | null;
}

export interface XUserPostsParams {
  /** Username to fetch posts for */
  username: string;
  /** Cursor for pagination */
  cursor?: string | null;
}

export interface XUserRepliesParams {
  /** The username of the user to search for */
  user: string;
  /** The number of tweets to fetch (1-100) */
  count?: number;
  /** Advanced search query */
  query?: string;
}

export interface XPostRepliesParams {
  /** The ID of the post to search for */
  post_id: string;
  /** The number of tweets to fetch (1-100) */
  count?: number;
  /** Advanced search query */
  query?: string;
}

export interface XTrendsParams {
  /** The WOEID of the location (e.g. 23424977 for United States) */
  woeid: number;
  /** The number of trends to return (30-100) */
  count?: number | null;
}

export interface WebSearchParams {
  /** The search query string */
  query: string;
  /** How many results to skip for pagination (0, 10, 20, etc.) */
  start?: number;
}

export interface ExtractParams {
  /** Public URL to extract content from */
  url: string;
  /** Format of the content to be returned: 'text', 'markdown' or 'html' */
  format?: 'html' | 'text' | 'markdown';
  /** Render JavaScript before extraction */
  js?: boolean;
  /** Optional post-load wait in milliseconds when JavaScript rendering is enabled */
  wait?: number;
  /** Only with format 'text': return all visible text of the page instead of its main content */
  full_page?: boolean;
}

/** @deprecated Use ExtractParams for new integrations. */
export interface WebCrawlParams extends ExtractParams {}

// ============================================================================
// Response Metadata Types
// ============================================================================

/** Cost, usage and paging metadata parsed from Desearch response headers. */
export interface DesearchCostMetadata {
  /** Cost for the request in USD, parsed from X-Desearch-Cost-Usd when present and numeric. */
  costUsd?: number;
  /** @deprecated Use costUsd from X-Desearch-Cost-Usd instead. */
  costCents?: number;
  /** Usage count for the request, parsed from X-Desearch-Usage-Count when present and numeric. */
  usageCount?: number;
  /** Service name for the charged request, parsed from X-Desearch-Service when present. */
  service?: string;
  /** Billing currency for the request, parsed from X-Desearch-Currency when present. */
  currency?: string;
  /**
   * Cursor for the next page of a TikTok, Facebook, Instagram, YouTube or Reddit list route, from the
   * x-desearch-next-cursor header. Absent on the last page. It is opaque: send it back unchanged
   * as `cursor` on the same method with the same target. It is valid for 24 hours.
   */
  nextCursor?: string;
}

/** Wrapper returned when an SDK method is called with { includeMetadata: true }. */
export interface DesearchResponse<T> {
  /** The original response payload that default SDK calls return directly. */
  data: T;
  /** Optional per-request cost and usage metadata parsed from response headers. */
  metadata: DesearchCostMetadata;
}

/** Request options that keep the default raw response payload shape. */
export interface DesearchDefaultRequestOptions {
  /** Leave unset or false to receive the raw response payload. */
  includeMetadata?: false;
}

/** Request options overload that opts in to the metadata response wrapper. */
export interface DesearchMetadataRequestOptions {
  /** Return { data, metadata } instead of the raw response payload. */
  includeMetadata: true;
}

/** SDK request options shared by all public methods. */
export type DesearchRequestOptions =
  | DesearchDefaultRequestOptions
  | DesearchMetadataRequestOptions;

/** Optional cost metadata fields that can appear in compatible JSON object bodies. */
export interface DesearchCostMetadataBodyFields {
  /** Request cost in USD when included by the API body. */
  cost_usd?: number | null;
  /** @deprecated Use cost_usd instead. */
  cost_cents?: number | null;
  /** Request usage count when included by the API body. */
  usage_count?: number | null;
  /** Service name when included by the API body. */
  service?: string | null;
  /** Billing currency when included by the API body. */
  currency?: string | null;
}

// ============================================================================
// Response Types
// ============================================================================

export interface ResponseData extends DesearchCostMetadataBodyFields {
  /** Search results from Hacker News */
  hacker_news_search?: Record<string, string | number>[] | null;
  /** Search results from Reddit */
  reddit_search?: Record<string, string | number>[] | null;
  /** General search results */
  search?: Record<string, string | number>[] | null;
  /** Search results from YouTube */
  youtube_search?: Record<string, string | number>[] | null;
  /** Tweets related to the search query */
  tweets?: Record<string, string | number>[] | null;
  /** Additional text related to the search query */
  text?: string | null;
  /** A map of miner link scores */
  miner_link_scores?: Record<string, string> | null;
  /** Generated completion text or response */
  completion?: string | null;
}

/** Response type for aiSearch — can be structured data, a generic object, or a string */
export type AiSearchResponse = ResponseData | Record<string, unknown> | string;

export interface WebSearchResultItem {
  /** Title of the search result */
  title: string;
  /** Snippet or description of the search result */
  snippet: string;
  /** URL link to the search result */
  link: string;
}

export interface WebSearchResponse extends DesearchCostMetadataBodyFields {
  /** Youtube search results */
  youtube_search_results: WebSearchResultItem[] | null;
  /** Hacker News search results */
  hacker_news_search_results: WebSearchResultItem[] | null;
  /** Reddit search results */
  reddit_search_results: WebSearchResultItem[] | null;
  /** Arxiv search results */
  arxiv_search_results: WebSearchResultItem[] | null;
  /** Wikipedia search results */
  wikipedia_search_results: WebSearchResultItem[] | null;
  /** General search results */
  search_results: WebSearchResultItem[] | null;
}

export interface XLinksSearchResponse extends DesearchCostMetadataBodyFields {
  /** Miner tweets */
  miner_tweets: TwitterScraperTweet[];
}

export interface XRetweetersResponse extends DesearchCostMetadataBodyFields {
  /** List of users who retweeted */
  users: TwitterScraperUser[];
  /** Cursor for pagination */
  next_cursor?: string | null;
}

export interface XUserPostsResponse extends DesearchCostMetadataBodyFields {
  /** User profile information */
  user: TwitterScraperUser;
  /** User's tweets */
  tweets: TwitterScraperTweet[];
  /** Cursor for pagination */
  next_cursor?: string | null;
}

export interface XTrendsResponse extends DesearchCostMetadataBodyFields {
  /** List of trending topics */
  trends: XTrendItem[];
  /** The location for which trends were retrieved */
  woeid?: XTrendsWoeid | null;
}

export interface XTrendItem {
  /** The name of the trending topic */
  name: string;
  /** The search query associated with the trend */
  query?: string | null;
  /** The rank of the trend */
  rank?: number | null;
}

export interface XTrendsWoeid {
  /** The name of the location */
  name: string;
  /** The WOEID (Where On Earth ID) of the location */
  id: number;
}

export interface WebSearchResultsResponse
  extends DesearchCostMetadataBodyFields {
  /** Array of web search result items */
  data: WebSearchResultItem[];
}

// ============================================================================
// Twitter / X Data Types
// ============================================================================

export interface TwitterScraperTweet {
  /** User who posted the tweet */
  user?: TwitterScraperUser | null;
  /** Tweet ID */
  id: string;
  /** Tweet text content */
  text: string;
  /** Number of replies */
  reply_count: number;
  /** Number of views */
  view_count?: number | null;
  /** Number of retweets */
  retweet_count: number;
  /** Number of likes */
  like_count: number;
  /** Number of quotes */
  quote_count: number;
  /** Number of bookmarks */
  bookmark_count: number;
  /** URL of the tweet */
  url?: string | null;
  /** Creation timestamp */
  created_at: string;
  /** Media attachments */
  media?: TwitterScraperMedia[] | null;
  /** Whether this is a quote tweet */
  is_quote_tweet?: boolean | null;
  /** Whether this is a retweet */
  is_retweet?: boolean | null;
  /** Tweet language code */
  lang?: string | null;
  /** Conversation thread ID */
  conversation_id?: string | null;
  /** Username being replied to */
  in_reply_to_screen_name?: string | null;
  /** Tweet ID being replied to */
  in_reply_to_status_id?: string | null;
  /** User ID being replied to */
  in_reply_to_user_id?: string | null;
  /** Quoted tweet ID */
  quoted_status_id?: string | null;
  /** Quoted tweet object */
  quote?: TwitterScraperTweet | null;
  /** Reply tweets */
  replies?: TwitterScraperTweet[] | null;
  /** Text display range indices */
  display_text_range?: number[] | null;
  /** Tweet entities (hashtags, URLs, mentions) */
  entities?: TwitterScraperEntities | null;
  /** Extended entities for media */
  extended_entities?: TwitterScraperExtendedEntities | null;
  /** Retweeted tweet object. Available for user posts endpoint only. */
  retweet?: TwitterScraperTweet | null;
}

export interface TwitterScraperUser {
  /** User ID */
  id: string;
  /** Profile URL */
  url?: string | null;
  /** Display name */
  name?: string | null;
  /** Username / handle */
  username: string;
  /** Account creation date */
  created_at?: string | null;
  /** Profile description / bio */
  description?: string | null;
  /** Number of favourites */
  favourites_count?: number | null;
  /** Number of followers */
  followers_count?: number | null;
  /** Number of accounts followed */
  followings_count?: number | null;
  /** Number of lists the user is on */
  listed_count?: number | null;
  /** Number of media uploads */
  media_count?: number | null;
  /** Profile image URL */
  profile_image_url?: string | null;
  /** Profile banner URL */
  profile_banner_url?: string | null;
  /** Number of statuses/tweets */
  statuses_count?: number | null;
  /** Whether the user is verified */
  verified?: boolean | null;
  /** Whether the user is Blue Tick verified */
  is_blue_verified?: boolean | null;
  /** User profile entities */
  entities?: TwitterScraperUserEntities | null;
  /** Whether the user has DMs enabled */
  can_dm?: boolean | null;
  /** Whether the user can be tagged in media */
  can_media_tag?: boolean | null;
  /** User location */
  location?: string | null;
  /** Pinned tweet IDs */
  pinned_tweet_ids?: string[] | null;
  /** Professional information */
  professional?: TwitterScraperUserProfessional | null;
}

export interface TwitterScraperMedia {
  /** Media URL */
  media_url?: string;
  /** Media type (photo, video, animated_gif) */
  type?: string;
}

export interface TwitterScraperEntities {
  /** Hashtags in the tweet */
  hashtags?: TwitterScraperEntitiesSymbol[] | null;
  /** Media attachments */
  media?: TwitterScraperEntitiesMedia[] | null;
  /** Cashtags/symbols */
  symbols?: TwitterScraperEntitiesSymbol[] | null;
  /** Timestamp entities */
  timestamps?: unknown[] | null;
  /** URLs in the tweet */
  urls?: TwitterScraperEntityUrl[] | null;
  /** Mentioned users */
  user_mentions?: TwitterScraperEntitiesUserMention[] | null;
}

export interface TwitterScraperExtendedEntities {
  /** Extended media information for multiple attachments */
  media?: TwitterScraperEntitiesMedia[] | null;
}

export interface TwitterScraperEntitiesSymbol {
  /** Index positions in the tweet text */
  indices: number[];
  /** Symbol or hashtag text */
  text: string;
}

export interface TwitterScraperEntityUrl {
  /** Shortened display URL */
  display_url: string;
  /** Full expanded URL */
  expanded_url?: string | null;
  /** Shortened t.co URL */
  url: string;
  /** Index positions in the tweet text */
  indices: number[];
}

export interface TwitterScraperEntitiesUserMention {
  /** User ID string */
  id_str: string;
  /** Display name */
  name: string;
  /** Screen name / handle */
  screen_name: string;
  /** Index positions in the tweet text */
  indices: number[];
}

export interface TwitterScraperEntitiesMedia {
  /** Display URL */
  display_url?: string | null;
  /** Expanded URL */
  expanded_url?: string | null;
  /** Media ID string */
  id_str?: string | null;
  /** Index positions in the tweet text */
  indices?: number[] | null;
  /** Media key */
  media_key?: string | null;
  /** HTTPS media URL */
  media_url_https?: string | null;
  /** Media type: photo, video, or animated_gif */
  type?: string | null;
  /** Shortened URL */
  url?: string | null;
  /** Additional media information */
  additional_media_info?: TwitterScraperEntitiesMediaAdditionalInfo | null;
  /** External media availability status */
  ext_media_availability?: TwitterScraperEntitiesMediaExtAvailability | null;
  /** Media features like face detection */
  features?: TwitterScraperEntitiesMediaFeatures | null;
  /** Available media sizes */
  sizes?: TwitterScraperEntitiesMediaSizes | null;
  /** Original media information */
  original_info?: TwitterScraperEntitiesMediaOriginalInfo | null;
  /** Download permission status */
  allow_download_status?: TwitterScraperEntitiesMediaAllowDownloadStatus | null;
  /** Video-specific information */
  video_info?: TwitterScraperEntitiesMediaVideoInfo | null;
  /** Media result details */
  media_results?: TwitterScraperEntitiesMediaResults | null;
}

export interface TwitterScraperEntitiesMediaAdditionalInfo {
  /** Whether the media is monetizable */
  monetizable?: boolean | null;
  /** Source user information */
  source_user?: Record<string, unknown> | null;
}

export interface TwitterScraperEntitiesMediaExtAvailability {
  /** Availability status */
  status?: string | null;
}

export interface TwitterScraperEntitiesMediaFeatures {
  /** Features for large size */
  large?: TwitterScraperEntitiesMediaFeature | null;
  /** Features for medium size */
  medium?: TwitterScraperEntitiesMediaFeature | null;
  /** Features for small size */
  small?: TwitterScraperEntitiesMediaFeature | null;
  /** Features for original size */
  orig?: TwitterScraperEntitiesMediaFeature | null;
}

export interface TwitterScraperEntitiesMediaFeature {
  /** Detected faces in media */
  faces?: Rect[] | null;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TwitterScraperEntitiesMediaSizes {
  /** Large size dimensions */
  large?: MediaSize | null;
  /** Medium size dimensions */
  medium?: MediaSize | null;
  /** Small size dimensions */
  small?: MediaSize | null;
  /** Thumbnail size dimensions */
  thumb?: MediaSize | null;
}

export interface MediaSize {
  w: number;
  h: number;
  resize?: string | null;
}

export interface TwitterScraperEntitiesMediaOriginalInfo {
  /** Original height */
  height: number;
  /** Original width */
  width: number;
  /** Focus rectangles */
  focus_rects?: Rect[] | null;
}

export interface TwitterScraperEntitiesMediaAllowDownloadStatus {
  /** Whether download is allowed */
  allow_download?: boolean | null;
}

export interface TwitterScraperEntitiesMediaVideoInfo {
  /** Video duration in milliseconds */
  duration_millis?: number | null;
  /** Aspect ratio */
  aspect_ratio?: number[] | null;
  /** Available video quality variants */
  variants?: TwitterScraperEntitiesMediaVideoInfoVariant[] | null;
}

export interface TwitterScraperEntitiesMediaVideoInfoVariant {
  /** Content type (e.g., video/mp4) */
  content_type: string;
  /** Video URL */
  url: string;
  /** Bitrate */
  bitrate?: number | null;
}

export interface TwitterScraperEntitiesMediaResult {
  /** Media key */
  media_key: string;
}

export interface TwitterScraperEntitiesMediaResults {
  /** Media result details */
  result?: TwitterScraperEntitiesMediaResult | null;
}

export interface TwitterScraperUserEntities {
  /** Entities in user description */
  description?: TwitterScraperUserEntitiesDescription | null;
  /** Entities in user profile URL */
  url?: TwitterScraperUserEntitiesDescription | null;
}

export interface TwitterScraperUserEntitiesDescription {
  /** URLs in user description or profile */
  urls?: TwitterScraperEntityUrl[] | null;
}

export interface TwitterScraperUserProfessional {
  /** Professional type */
  professional_type: string;
  /** Professional categories */
  category: TwitterScraperUserProfessionalCategory[];
}

export interface TwitterScraperUserProfessionalCategory {
  /** Category ID */
  id: number;
  /** Category name */
  name: string;
}

// ============================================================================
// People Search Types
// ============================================================================

/** Platform a People Search runs on. */
export type PeoplePlatform = 'x' | 'youtube' | 'linkedin' | 'tiktok';

/** Search type stored on a People Search task. */
export type PeopleSearchType =
  | 'x_profile_search'
  | 'youtube_creator_search'
  | 'linkedin_profile_search'
  | 'tiktok_creator_search';

/** Lifecycle status of a People Search task. */
export type PeopleTaskStatus =
  | 'queued'
  | 'running'
  | 'pausing'
  | 'paused'
  | 'cancelling'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'cancelled'
  | 'expired';

/** Statuses after which a People Search task no longer changes. */
export type PeopleTaskEndStatus =
  | 'completed'
  | 'partial'
  | 'failed'
  | 'cancelled'
  | 'expired';

/** What a running People Search task is doing. */
export type PeopleTaskStage =
  | 'planning'
  | 'searching'
  | 'processing'
  | 'finalizing';

/** Channels the `has` result filter accepts. */
export type PeopleFilterChannel =
  | 'email'
  | 'website'
  | 'x'
  | 'linkedin'
  | 'instagram'
  | 'youtube'
  | 'tiktok';

/** Sort order for the profiles library. */
export type PeopleProfileSort = 'score' | 'recent' | 'audience';

/** File format of a People Search export. */
export type PeopleExportFormat = 'csv' | 'jsonl';

/** Fields shared by every People Search request body. */
export interface PeopleSearchRequestBase {
  /** Who you are looking for, in plain language (3-1000 characters). */
  query: string;
  /** How many qualified profiles to find (5-200, default 25). This many are reserved at the route price; only delivered profiles are billed. */
  count?: number;
  /** Only return profiles with at least this fit score (0-100). */
  min_score?: number | null;
  /** Handles to leave out, for example people you already contacted (up to 1000). */
  exclude?: string[] | null;
  /**
   * Your own labels for this search, e.g. the workspace or campaign it belongs to.
   * At most 10 keys; keys are 1-40 characters of a-z, 0-9, '_', '.' or '-'; values are strings of at most 200 characters.
   * Returned as `metadata` on the task and usable as a `listPeopleTasks` filter. Never used by the search itself.
   */
  metadata?: Record<string, string> | null;
}

export interface XProfileSearchFilters {
  /** Minimum follower count. */
  min_followers?: number | null;
  /** Maximum follower count. */
  max_followers?: number | null;
  /** Only verified or X Premium accounts. */
  verified_only?: boolean;
  /** Countries to prefer, e.g. ['US', 'GB']. */
  countries?: string[] | null;
  /** Words that should appear in posts or bios. */
  keywords?: string[] | null;
  /** Leave out profiles that mention these words. */
  exclude_keywords?: string[] | null;
}

export interface YouTubeCreatorSearchFilters {
  /** Minimum subscriber count. */
  min_subscribers?: number | null;
  /** Maximum subscriber count. */
  max_subscribers?: number | null;
  /** Channel countries to prefer, e.g. ['US']. */
  countries?: string[] | null;
  /** Only creators with a public email or contact link. */
  require_contact?: boolean;
  /** Words that should appear in videos or channel descriptions. */
  keywords?: string[] | null;
  /** Leave out creators that mention these words. */
  exclude_keywords?: string[] | null;
}

export interface LinkedInProfileSearchFilters {
  /** Minimum LinkedIn follower count. */
  min_followers?: number | null;
  /** Maximum LinkedIn follower count. */
  max_followers?: number | null;
  /** Countries to prefer, e.g. ['US', 'United Kingdom']. */
  countries?: string[] | null;
  /** Words that should appear in posts, headlines or about sections. */
  keywords?: string[] | null;
  /** Leave out profiles that mention these words. */
  exclude_keywords?: string[] | null;
}

export interface TikTokCreatorSearchFilters {
  /** Minimum TikTok follower count. */
  min_followers?: number | null;
  /** Maximum TikTok follower count. */
  max_followers?: number | null;
  /** Only creators with a public email in their bio. */
  require_contact?: boolean;
  /** Words that should appear in videos or bios. */
  keywords?: string[] | null;
  /** Leave out creators that mention these words. */
  exclude_keywords?: string[] | null;
}

export interface XProfileSearchRequest extends PeopleSearchRequestBase {
  /** X-specific search filters */
  filters?: XProfileSearchFilters | null;
}

export interface YouTubeCreatorSearchRequest extends PeopleSearchRequestBase {
  /** YouTube-specific search filters */
  filters?: YouTubeCreatorSearchFilters | null;
}

export interface LinkedInProfileSearchRequest extends PeopleSearchRequestBase {
  /** LinkedIn-specific search filters */
  filters?: LinkedInProfileSearchFilters | null;
}

export interface TikTokCreatorSearchRequest extends PeopleSearchRequestBase {
  /** TikTok-specific search filters */
  filters?: TikTokCreatorSearchFilters | null;
}

/** Options for the billed create calls of People Search, Company Search and Company Enrich. */
export interface PeopleSearchOptions {
  /** Sent as the `Idempotency-Key` header. Retrying with the same key returns the original task and is not charged again. */
  idempotencyKey?: string;
}

/**
 * Result filters shared by `exportPeopleResults`, `listPeopleProfiles` and `exportPeopleProfiles`.
 * They are sent as query parameters; `has` is joined with commas.
 */
export interface PeopleResultFilters {
  /** Channels every person must have, e.g. ['email', 'instagram']. */
  has?: PeopleFilterChannel[] | null;
  /** Minimum followers (subscribers on YouTube). */
  min_audience?: number | null;
  /** Maximum followers (subscribers on YouTube). */
  max_audience?: number | null;
  /** Minimum fit score (0-100). */
  min_score?: number | null;
  /** Case-insensitive text in the location, e.g. 'united states'. */
  location?: string | null;
  /** Only verified accounts (X, TikTok). */
  verified?: boolean | null;
}

/** Identifies one People Search task. */
export interface PeopleTaskParams {
  /** The task ID returned when the search was created */
  task_id: string;
}

export interface ListPeopleTasksParams {
  /** Only tasks on this platform */
  platform?: PeoplePlatform | null;
  /** Only tasks in these statuses; an array is sent comma-separated */
  status?: PeopleTaskStatus | PeopleTaskStatus[] | null;
  /** Page size (1-100, default 20) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
  /**
   * Only tasks whose `metadata` has all of these key/value pairs (exact match, at most 3).
   * Each pair is sent as a `metadata.<key>=<value>` query parameter. Keep the same filter when you page with `cursor`.
   */
  metadata?: Record<string, string> | null;
}

export interface GetPeopleResultsParams extends PeopleTaskParams {
  /** `next_cursor` from the previous page */
  cursor?: string | null;
  /** Page size (1-500, default 100) */
  limit?: number | null;
}

export interface ExportPeopleResultsParams
  extends PeopleTaskParams,
    PeopleResultFilters {
  /** File format (default csv) */
  format?: PeopleExportFormat;
}

export interface ListPeopleProfilesParams extends PeopleResultFilters {
  /** Platform whose people to list */
  platform: PeoplePlatform;
  /** Text in the name, handle, bio or location */
  q?: string | null;
  /** Sort order (default score) */
  sort?: PeopleProfileSort | null;
  /** Page size (1-200, default 50) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
}

export interface ExportPeopleProfilesParams extends PeopleResultFilters {
  /** Platform whose people to export */
  platform: PeoplePlatform;
  /** File format (default csv) */
  format?: PeopleExportFormat;
  /** Text in the name, handle, bio or location */
  q?: string | null;
  /** Sort order (default score) */
  sort?: PeopleProfileSort | null;
}

/** Options for `waitForPeopleTask`. */
export interface WaitForPeopleTaskOptions {
  /** Milliseconds between polls. Default 5000. */
  intervalMs?: number;
  /** Milliseconds to wait before giving up with an error. Default 600000 (10 minutes). */
  timeoutMs?: number;
  /** Called with the task after every poll, including the last one. */
  onProgress?: (task: PeopleTask) => void;
}

/**
 * Why a People Search ended. `null` on the task while it is queued, running or paused.
 *
 * - `count_reached`: it found `count` profiles.
 * - `rounds_exhausted`: it ran every search it planned and found fewer than `count`.
 * - `no_candidates`: its searches found nobody to check.
 * - `zero_qualified`: it checked the people its searches found and none fit.
 * - `candidate_budget`: it checked as many candidates as a search of this `count` may.
 * - `cost_limit`: what searching cost reached what its results would bill (with `max_cost_usd`, the budget), so it
 *   stopped. Without a budget, set `max_cost_usd` or start a search with `continue_from` to look further.
 * - `time_limit`: it ran for its maximum time.
 * - `cancelled`: it was cancelled.
 * - `failed`: an error ended it.
 */
export type PeopleCompletionReason =
  | 'count_reached'
  | 'rounds_exhausted'
  | 'no_candidates'
  | 'zero_qualified'
  | 'candidate_budget'
  | 'cost_limit'
  | 'time_limit'
  | 'cancelled'
  | 'failed';

/** Something that made part of a search less reliable without failing it. */
export interface PeopleTaskWarning {
  /**
   * Warning code. `partial_enrichment`: some candidates' profiles could not be read after search,
   * so they were scored on what the search returned (their results have `attributes.enrichment` = `failed`).
   */
  code: 'partial_enrichment' | (string & {});
  /** Platform the warning is about */
  platform?: PeoplePlatform | null;
  /** Profile lookups tried (YouTube: channels) */
  attempted?: number | null;
  /** Lookups that read the profile */
  enriched?: number | null;
  /** Lookups that could not read the profile */
  failed?: number | null;
  /**
   * LinkedIn and TikTok: failed lookups by reason (`not_found`, `rate_limited`, `timeout`,
   * `upstream_error`, `request_error`). YouTube: failed lookups by source (`about_page_failed`,
   * `innertube_failed`).
   */
  by_reason?: Record<string, number>;
  /** Human-readable summary */
  message?: string | null;
}

export interface PeopleTaskLinks {
  /** API path of the task */
  self: string;
  /** API path of the task's results */
  results: string;
  /** API path of the task's export */
  export: string;
}

export interface PeopleTaskCreatedBy {
  /** User who created the task */
  user_id?: string | null;
  /** API key that created the task */
  api_key_id?: string | null;
  /** How the task was created, e.g. api_key or console */
  via?: string | null;
}

/** A People Search task. Poll it until `status` is completed, partial, failed or cancelled. */
export interface PeopleTask {
  /** Task ID (UUID) */
  task_id: string;
  /** Search type */
  search_type: PeopleSearchType;
  /** Platform searched */
  platform: PeoplePlatform;
  /** Current status */
  status: PeopleTaskStatus;
  /** Current stage while the task runs */
  stage?: PeopleTaskStage | null;
  /** The search query */
  query: string;
  /** How many profiles were requested */
  count: number;
  /** How many qualified profiles were found so far */
  result_count: number;
  /** The `metadata` sent when the search was created (`{}` when none) */
  metadata: Record<string, string>;
  /** How the search was understood: criteria and the queries it ran */
  interpreted?: Record<string, unknown> | null;
  /** Progress counters */
  progress: Record<string, unknown>;
  /** Errors the task ran into */
  errors: unknown[];
  /** Why the search ended; `null` while it is queued, running or paused */
  completion_reason?: PeopleCompletionReason | null;
  /**
   * True when a budget (`completion_reason` `cost_limit`, `candidate_budget` or `time_limit`) stopped
   * the search before it reached `count`: there may be more matching people than it returned.
   * `status` is still `completed` in that case.
   */
  coverage_limited?: boolean;
  /** What made part of the search less reliable without failing it (`[]` when nothing did) */
  warnings?: PeopleTaskWarning[];
  /** Amount reserved when the task was created, in USD */
  reserved_cost_usd: number;
  /** Final cost once the task has ended, in USD. The rest of the reservation is returned. */
  final_cost_usd?: number | null;
  /** Amount returned from the reservation, in USD */
  refunded_usd?: number | null;
  /** Who created the task */
  created_by?: PeopleTaskCreatedBy | null;
  /** Creation timestamp (ISO 8601) */
  created_at: string;
  /** Start timestamp (ISO 8601) */
  started_at?: string | null;
  /** Pause timestamp (ISO 8601) */
  paused_at?: string | null;
  /** End timestamp (ISO 8601) */
  finished_at?: string | null;
  /** When the results expire (ISO 8601), 30 days after the task ends */
  results_expire_at?: string | null;
  /** API paths for this task */
  links?: PeopleTaskLinks | null;
}

/** The task returned by a People Search create call, with what the call reserved. */
export interface PeopleSearchTask
  extends PeopleTask,
    DesearchCostMetadataBodyFields {}

export interface PeopleTaskList {
  /** Tasks, newest first */
  tasks: PeopleTask[];
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

/** 409 body of pause, resume and cancel: why the action was refused, and the task as it is now. */
export interface PeopleTaskConflictResponse {
  /** Why the action is not allowed */
  detail: string;
  /** The task in its current state */
  task: PeopleTask;
}

export interface PeopleEvidence {
  /** Evidence type, e.g. post or video */
  type: string;
  /** URL of the post or video */
  url?: string | null;
  /** Text of the post or video description */
  text?: string | null;
  /** Video title */
  title?: string | null;
  /** Publish timestamp */
  published_at?: string | null;
  /** Engagement metrics such as views, likes, replies */
  metrics?: Record<string, unknown> | null;
}

/** Verdict of one criterion check. */
export type PeopleCriterionVerdict = 'met' | 'not_met' | 'unknown';

/** One of the search's criteria, checked against the person's own profile and posts. */
export interface PeopleCriterionCheck {
  /** The criterion, word for word */
  criterion: string;
  /**
   * `met`: a quote from the profile or a source shows it. `not_met`: the evidence contradicts it.
   * `unknown`: nothing found shows it either way. For a disqualifier (`is_disqualifier`), `met` means it applies.
   */
  verdict: PeopleCriterionVerdict;
  /** The verbatim text behind a `met` verdict */
  quote?: string | null;
  /** Where the quote is: the post, video or profile URL */
  source_url?: string | null;
  /** A short explanation of the verdict */
  reason?: string;
  /**
   * True when this criterion is a disqualifier, so `met` means it applies. Missing on checks scored
   * before the field existed (2026-10-20).
   */
  is_disqualifier?: boolean | null;
}

export interface PeopleScore {
  /** Fit score (0-100) */
  value?: number | null;
  /** Whether the person qualified */
  qualified?: boolean | null;
  /** One line on why this person matched */
  summary?: string | null;
  /** Signals from the request that matched */
  matched_signals: string[];
  /** Why who they are fits the request */
  profile_fit: string[];
  /** What they post or do that matches the request */
  buying_triggers: string[];
  /** The posts, videos or profile text behind the match */
  evidence: string[];
  /** profile_fit, buying_triggers and evidence combined */
  reasons: string[];
  /** Reasons the match may be weaker */
  concerns: string[];
  /**
   * One check per criterion. Information only: a qualified result can still have `unknown` criteria.
   * Empty or missing on results scored before 2026-10-20.
   */
  criteria_checks?: PeopleCriterionCheck[];
  /**
   * True when every criterion is `met` and no disqualifier (`is_disqualifier`) is.
   * Missing on results scored before 2026-10-20.
   */
  fully_verified?: boolean | null;
}

export interface PersonMetrics {
  /** Followers (X, LinkedIn, TikTok) */
  followers?: number | null;
  /** Accounts followed (X) */
  following?: number | null;
  /** Subscribers (YouTube) */
  subscribers?: number | null;
  /** Videos (YouTube, TikTok) */
  videos?: number | null;
  /** Total views (YouTube) */
  views?: number | null;
  /** Total likes (TikTok) */
  likes?: number | null;
  /** Connections (LinkedIn) */
  connections?: number | null;
  [key: string]: unknown;
}

export interface PersonLink {
  /** Link type: website, x, linkedin, instagram, youtube, tiktok, ... */
  type: string;
  /** Link URL */
  url: string;
  /** Link title */
  title?: string | null;
  /** Where the link was found */
  source?: string | null;
}

export interface PersonContact {
  /** Contact type, e.g. email */
  type: string;
  /** Contact value, e.g. the email address */
  value: string;
  /** Where the contact was found */
  source_url?: string | null;
}

/** Why a profile could not be read after search. */
export type PeopleEnrichmentError =
  | 'not_found'
  | 'rate_limited'
  | 'timeout'
  | 'upstream_error'
  | 'request_error';

/** Platform-specific details of a person. */
export interface PersonAttributes {
  /**
   * LinkedIn, TikTok and YouTube: `ok` when the profile was read after search, `failed` when it
   * could not be. Then fields such as location, followers, experience or channel links come from
   * the search hit only or are missing.
   */
  enrichment?: 'ok' | 'failed';
  /** Why the profile could not be read, when `enrichment` is `failed` */
  enrichment_error?: PeopleEnrichmentError | (string & {}) | null;
  [key: string]: unknown;
}

/** One qualified profile (X, LinkedIn) or creator (YouTube, TikTok). */
export interface Person {
  /** Stable person ID, e.g. x:handle */
  id: string;
  /** Platform of the profile */
  platform: PeoplePlatform;
  /** Handle on the platform */
  handle: string;
  /** Profile URL */
  url?: string | null;
  /** Display name */
  name?: string | null;
  /** Avatar URL */
  avatar_url?: string | null;
  /** Bio or about text */
  bio?: string | null;
  /** Location */
  location?: string | null;
  /** Audience and activity numbers */
  metrics: PersonMetrics;
  /** Platform-specific details such as verified, headline, company, region, enrichment */
  attributes?: PersonAttributes | null;
  /** Links found on the profile */
  links: PersonLink[];
  /** Public contacts such as emails */
  contacts: PersonContact[];
  /** The posts or videos behind the match */
  evidence: PeopleEvidence[];
  /** Fit score and reasons */
  score?: PeopleScore | null;
}

export interface PeopleResultsPage {
  /** Task ID */
  task_id: string;
  /** Task status when the page was read */
  status: PeopleTaskStatus;
  /** Profiles on this page, in the order they were found */
  results: Person[];
  /** Pass as `cursor` on the next call. When `has_more` is false, keep it and call again later to get only new results. */
  next_cursor: string;
  /** True when more results are already available after this page */
  has_more: boolean;
}

export interface PersonFoundBy {
  /** Task that found the person (its best-scoring result) */
  task_id: string;
  /** Query of that task */
  query: string;
  /** When the person was found */
  found_at: string;
  /** How many of your searches found this person */
  times_found: number;
}

/** A person from your searches, with the search that found them. */
export interface PeopleProfile extends Person {
  /** The search behind this entry */
  found_by: PersonFoundBy;
}

export interface PeopleProfilesPage {
  /** People on this page */
  profiles: PeopleProfile[];
  /** People matching the filter across all your searches */
  total: number;
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

// ============================================================================
// Social Pagination Types
// ============================================================================

/**
 * Paging fields of the TikTok, Facebook and Instagram list routes.
 * One call reads one provider page: `count` is a maximum, and a page can be smaller.
 */
export interface SocialPageParams {
  /** Maximum number of items to return (1-100, default 20). The provider page may be smaller. */
  count?: number;
  /**
   * Opaque cursor for the next page: the `nextCursor` metadata (x-desearch-next-cursor header) of the
   * previous page, sent back unchanged with the same target. Omit it for the first page. A cursor is
   * valid for 24 hours; an expired, changed or other-target cursor is a 422 and is not charged.
   */
  cursor?: string | null;
}

// ============================================================================
// TikTok Types
// ============================================================================

export interface TikTokSearchRequest {
  /** Keyword or phrase to search on TikTok */
  query: string;
  /** Maximum number of results to return (1-100, default 10). The provider page may be smaller. */
  count?: number;
  /** `nextCursor` from the previous page, sent back unchanged with the same query and sort */
  cursor?: string | null;
  /** Sort option when supported */
  sort?: string | null;
}

export interface TikTokPostByIdParams {
  /** TikTok video/post ID */
  id: string;
}

export interface TikTokProfileParams {
  /** TikTok username without @ */
  username: string;
}

export interface TikTokProfilePostsParams extends SocialPageParams {
  /** TikTok username without @ */
  username: string;
}

export interface TikTokCommentsParams extends SocialPageParams {
  /** TikTok video/post ID */
  video_id: string;
}

export interface TikTokHashtagParams extends SocialPageParams {
  /** Hashtag without # */
  tag: string;
}

export interface TikTokTrendingParams {
  /** Two-letter region code (default US) */
  region?: string;
  /** Maximum number of items to return (1-100, default 20). The provider page may be smaller. */
  count?: number;
}

export interface TikTokAuthor {
  id?: string | null;
  username?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
  following?: number | null;
  followers?: number | null;
  /** Total likes the account received */
  heart?: number | null;
}

export interface TikTokStats {
  playCount?: number | null;
  /** Likes */
  digCount?: number | null;
  commentCount?: number | null;
  shareCount?: number | null;
  collectCount?: number | null;
}

export interface TikTokMusic {
  id?: string | null;
  title?: string | null;
  authorName?: string | null;
}

/** A normalized public TikTok post. Fields the provider does not send are left out. */
export interface TikTokPost {
  /** Canonical TikTok video ID; pass it to `tiktokComments` or `tiktokPostById` */
  id?: string | null;
  /** Opaque upstream ID, when present */
  providerId?: string | null;
  url?: string | null;
  text?: string | null;
  createTime?: string | null;
  author?: TikTokAuthor | null;
  stats?: TikTokStats | null;
  /** Left out when the provider payload has no music object. Hashtag and trending posts have none. */
  music?: TikTokMusic | null;
  /** Hashtags from the post or its caption; empty when none */
  hashtags?: string[];
  /** Mentions from the post or @handles in its caption; empty when none */
  mentions?: string[];
  videoDuration?: number | null;
  videoWidth?: number | null;
  videoHeight?: number | null;
  thumbnailUrl?: string | null;
  mediaUrl?: string | null;
}

/** A normalized public TikTok profile. */
export interface TikTokProfile {
  id?: string | null;
  username?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
  following?: number | null;
  followers?: number | null;
  /** Total likes the account received */
  heart?: number | null;
  bio?: string | null;
  videoCount?: number | null;
  digCount?: number | null;
}

/** A normalized public TikTok comment. */
export interface TikTokComment {
  /** TikTok comment ID. Left out when the provider page does not include one. */
  id?: string | null;
  videoId?: string | null;
  text?: string | null;
  createTime?: string | null;
  author?: TikTokAuthor | null;
  likes?: number | null;
  replies?: Record<string, unknown>[];
}

// ============================================================================
// Facebook Types
// ============================================================================

export interface FacebookSearchRequest {
  /** Meta Ad Library keyword, phrase, or hashtag to search */
  query: string;
  /** Maximum number of results to return (1-100, default 10). The provider page may be smaller. */
  count?: number;
  /**
   * `impressions` (the default: most seen first) or `recent` (Meta's monthly relevance grouping,
   * which puts recently started ads first)
   */
  sort?: FacebookSearchSort | null;
  /** `nextCursor` from the previous page, sent back unchanged with the same query and sort */
  cursor?: string | null;
}

/** Order of `facebookSearch` results. */
export type FacebookSearchSort = 'impressions' | 'recent';

export interface FacebookPostByIdParams {
  /** Facebook public post/media ID */
  id: string;
}

export interface FacebookProfileParams {
  /** Facebook profile/page ID or public handle */
  profile_id: string;
}

export interface FacebookProfilePostsParams extends SocialPageParams {
  /** Facebook profile/page ID or public handle */
  profile_id: string;
}

export interface FacebookCommentsParams extends SocialPageParams {
  /** Facebook public post/media ID */
  post_id: string;
}

export interface FacebookHashtagParams extends SocialPageParams {
  /** Hashtag without # */
  tag: string;
}

/** A normalized public Facebook profile or page. */
export interface FacebookProfile {
  id?: string | null;
  username?: string | null;
  name?: string | null;
  url?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
  bio?: string | null;
  category?: string | null;
  followers?: number | null;
  likes?: number | null;
}

export interface FacebookPostStats {
  reactionCount?: number | null;
  commentCount?: number | null;
  shareCount?: number | null;
  viewCount?: number | null;
}

export interface FacebookMedia {
  type?: string | null;
  url?: string | null;
  thumbnail?: string | null;
  width?: number | null;
  height?: number | null;
}

/** A normalized public Facebook post, or a Meta Ad Library record (search and hashtag). */
export interface FacebookPost {
  id?: string | null;
  /** The Ad Library or post URL */
  url?: string | null;
  text?: string | null;
  createTime?: string | null;
  author?: FacebookProfile | null;
  stats?: FacebookPostStats | null;
  media?: FacebookMedia[];
  hashtags?: string[];
  /** Ad landing URL */
  linkUrl?: string | null;
  /** Ad call to action: the button text, or the CTA type such as SHOP_NOW */
  cta?: string | null;
  /** Ad headline */
  headline?: string | null;
  /** Ad link description */
  linkDescription?: string | null;
  /** Ad end date: the provider's date string, or ISO 8601 UTC. Left out when the provider sends none. */
  endDate?: string | null;
  /** Whether the ad is active. Left out when the provider does not say. */
  active?: boolean | null;
  /** Publisher platforms, such as FACEBOOK or INSTAGRAM. Empty when none. */
  platforms?: string[];
}

/** A normalized public Facebook comment. */
export interface FacebookComment {
  id?: string | null;
  postId?: string | null;
  text?: string | null;
  createTime?: string | null;
  author?: FacebookProfile | null;
  likes?: number | null;
  replies?: Record<string, unknown>[];
}

// ============================================================================
// Instagram Types
// ============================================================================

/** Instagram search returns one page and does not paginate, so it takes no `cursor`. */
export interface InstagramSearchRequest {
  /** Keyword, username, or phrase to search on Instagram */
  query: string;
  /** Maximum number of results to return (1-100, default 10). The provider page may be smaller. */
  count?: number;
}

export interface InstagramMediaParams {
  /** Instagram media shortcode, ID, or public URL */
  id: string;
}

export interface InstagramProfileParams {
  /** Instagram username without @ */
  username: string;
}

export interface InstagramProfilePostsParams extends SocialPageParams {
  /** Instagram username without @ */
  username: string;
}

export interface InstagramCommentsParams extends SocialPageParams {
  /**
   * Instagram post shortcode: the code in the post URL, such as `DeuOR-CjKE9` in
   * https://www.instagram.com/p/DeuOR-CjKE9/. Numeric media IDs and composite post IDs return 404.
   */
  shortcode: string;
}

export interface InstagramHashtagParams extends SocialPageParams {
  /** Hashtag without # */
  tag: string;
}

/** A normalized public Instagram profile. */
export interface InstagramProfile {
  id?: string | null;
  username?: string | null;
  fullName?: string | null;
  biography?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
  private?: boolean | null;
  /** Exact follower count when the provider includes one */
  followers?: number | null;
  following?: number | null;
  /** Exact account post total when the profile payload proves one */
  postsCount?: number | null;
  externalUrl?: string | null;
  category?: string | null;
}

export interface InstagramStats {
  likeCount?: number | null;
  commentCount?: number | null;
  viewCount?: number | null;
  playCount?: number | null;
}

/** A normalized public Instagram post, reel or carousel. */
export interface InstagramMedia {
  id?: string | null;
  /** Pass it to `instagramComments` */
  shortcode?: string | null;
  url?: string | null;
  caption?: string | null;
  createTime?: string | null;
  mediaType?: string | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  author?: InstagramProfile | null;
  stats?: InstagramStats | null;
  hashtags?: string[];
  mentions?: string[];
  /** Carousel items */
  children?: Record<string, unknown>[];
}

/** A normalized public Instagram comment. */
export interface InstagramComment {
  id?: string | null;
  mediaId?: string | null;
  text?: string | null;
  createTime?: string | null;
  author?: InstagramProfile | null;
  likes?: number | null;
  replies?: Record<string, unknown>[];
}

/** Kind of an Instagram search result. */
export type InstagramSearchResultType = 'profile' | 'hashtag' | 'media';

/** One Instagram search result. */
export interface InstagramSearchResult {
  id?: string | null;
  type: InstagramSearchResultType;
  username?: string | null;
  title?: string | null;
  url?: string | null;
  avatar?: string | null;
  /** Exact follower count when profile enrichment includes one */
  followers?: number | null;
  /** Not returned: search does not provide an exact account post total */
  mediaCount?: number | null;
}

// ============================================================================
// YouTube, Reddit and Threads Pagination Types
// ============================================================================

/**
 * Paging field of the YouTube and Reddit list routes. They take no `count`: one call returns one
 * provider page.
 */
export interface SocialCursorParams {
  /**
   * Opaque cursor for the next page: the `nextCursor` metadata (x-desearch-next-cursor header) of the
   * previous page, sent back unchanged with the same target. Omit it for the first page. A cursor is
   * valid for 24 hours; an expired, changed or other-target cursor is a 422 and is not charged.
   */
  cursor?: string | null;
}

// ============================================================================
// YouTube Types
// ============================================================================

/** Kind of result `youtubeSearch` returns. Omit it for mixed results. */
export type YouTubeSearchType = 'videos' | 'shorts' | 'channels' | 'playlists';

/** Upload window of a YouTube search. */
export type YouTubeUploadDate = 'today' | 'this_week' | 'this_month' | 'this_year';

/** Order of YouTube search results. */
export type YouTubeSearchSort = 'relevance' | 'popular';

/** Video length filter of a YouTube search. Applies to videos, not Shorts. */
export type YouTubeDuration =
  | 'under_3_min'
  | 'between_3_and_20_min'
  | 'over_20_min';

export interface YouTubeSearchRequest {
  /** Keyword or phrase (1-500 characters). Use `intitle:"…"` for stricter title matching. */
  query: string;
  /** Only return this kind of result. Omit for mixed results. */
  type?: YouTubeSearchType | null;
  /** Only return videos uploaded in this window */
  upload_date?: YouTubeUploadDate | null;
  /** Result order */
  sort_by?: YouTubeSearchSort | null;
  /** Video length filter */
  duration?: YouTubeDuration | null;
  /** `nextCursor` from the previous page, sent back unchanged with the same query and filters */
  cursor?: string | null;
}

export interface YouTubeVideoParams {
  /** YouTube video or Short ID, or its full URL */
  id: string;
}

export interface YouTubeTranscriptParams {
  /** YouTube video or Short ID, or its full URL */
  video_id: string;
  /** Caption language code, for example `en` or `es`. Omit for YouTube's default track. */
  language?: string | null;
}

/** Order of YouTube comments. */
export type YouTubeCommentOrder = 'top' | 'newest';

export interface YouTubeCommentsParams extends SocialCursorParams {
  /** YouTube video or Short ID, or its full URL */
  video_id: string;
  /** Comment order */
  order?: YouTubeCommentOrder | null;
}

export interface YouTubeChannelParams {
  /** Channel handle (with or without @) or channel ID (`UC…`) */
  handle: string;
}

/** Order of a YouTube channel's videos. */
export type YouTubeChannelVideosSort = 'latest' | 'popular';

export interface YouTubeChannelVideosParams extends SocialCursorParams {
  /** Channel handle (with or without @) or channel ID (`UC…`) */
  handle: string;
  /** Video order (default latest) */
  sort?: YouTubeChannelVideosSort | null;
}

/** Kind of a YouTube search or channel-tab entry. */
export type YouTubeItemType = 'video' | 'short' | 'live' | 'channel' | 'playlist';

/** The channel a YouTube video belongs to. */
export interface YouTubeChannelRef {
  id?: string | null;
  title?: string | null;
  handle?: string | null;
  url?: string | null;
  thumbnail?: string | null;
  subscriberCountText?: string | null;
}

/** A YouTube search or channel-tab entry. Fields depend on `type`. */
export interface YouTubeItem {
  id?: string | null;
  type?: YouTubeItemType | null;
  /** Left out for channel and playlist search results */
  url?: string | null;
  title?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  /** Channel results only */
  handle?: string | null;
  channel?: YouTubeChannelRef | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  /** Best-effort ISO timestamp derived from `publishedText` (lists only show a relative label) */
  publishedAt?: string | null;
  publishedText?: string | null;
  durationSeconds?: number | null;
  durationText?: string | null;
  badges?: string[] | null;
  /** Channel results only */
  subscriberCountText?: string | null;
  /** Channel results only */
  videoCountText?: string | null;
  /** Playlist results only */
  videoCount?: number | null;
}

export interface YouTubeChapter {
  title?: string | null;
  startSeconds?: number | null;
  startText?: string | null;
}

export interface YouTubeCaptionLanguage {
  languageCode?: string | null;
  name?: string | null;
  autoGenerated?: boolean | null;
}

/** A normalized public YouTube video or Short. */
export interface YouTubeVideo {
  id?: string | null;
  type?: string | null;
  url?: string | null;
  title?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  channel?: YouTubeChannelRef | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  publishedAt?: string | null;
  durationSeconds?: number | null;
  genre?: string | null;
  keywords?: string[];
  chapters?: YouTubeChapter[];
  /** Caption tracks YouTube offers. Fetch one with `youtubeTranscript`. */
  captionLanguages?: YouTubeCaptionLanguage[] | null;
  isPaidPromotion?: boolean | null;
  isMadeWithAI?: boolean | null;
}

export interface YouTubeTranscriptSegment {
  text?: string | null;
  startMs?: number | null;
  endMs?: number | null;
  startText?: string | null;
}

/** The public captions of a YouTube video or Short. */
export interface YouTubeTranscript {
  videoId?: string | null;
  type?: string | null;
  url?: string | null;
  language?: string | null;
  /** The whole transcript as plain text */
  text?: string | null;
  segments?: YouTubeTranscriptSegment[];
}

export interface YouTubeCommentAuthor {
  name?: string | null;
  channelId?: string | null;
  url?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
  isCreator?: boolean | null;
}

/** A public top-level YouTube comment. */
export interface YouTubeComment {
  id?: string | null;
  videoId?: string | null;
  text?: string | null;
  /** Best-effort ISO timestamp derived from `publishedText` */
  publishedAt?: string | null;
  publishedText?: string | null;
  author?: YouTubeCommentAuthor | null;
  likes?: number | null;
  replyCount?: number | null;
}

/** Public YouTube channel metadata. */
export interface YouTubeChannel {
  id?: string | null;
  url?: string | null;
  handle?: string | null;
  name?: string | null;
  description?: string | null;
  avatar?: string | null;
  subscribers?: number | null;
  subscriberCountText?: string | null;
  videoCountText?: string | null;
  viewCountText?: string | null;
  joinedText?: string | null;
  country?: string | null;
  tags?: string[] | null;
  links?: string[] | null;
  /** Only when the channel lists a public email */
  email?: string | null;
  twitter?: string | null;
  instagram?: string | null;
}

// ============================================================================
// Reddit Types
// ============================================================================

/** Order of Reddit search results. */
export type RedditSearchSort = 'relevance' | 'new' | 'top' | 'comment_count';

/** Time window of a Reddit search or of a subreddit's `top` posts. */
export type RedditTimeframe = 'all' | 'day' | 'week' | 'month' | 'year';

export interface RedditSearchRequest {
  /** Keyword or phrase to search across Reddit posts (1-500 characters) */
  query: string;
  /** Result order */
  sort?: RedditSearchSort | null;
  /** Only return posts from this window */
  timeframe?: RedditTimeframe | null;
  /** `nextCursor` from the previous page, sent back unchanged with the same query and filters */
  cursor?: string | null;
}

export interface RedditSubredditParams {
  /** Subreddit name without r/. Case-sensitive: `AskReddit`, not `askreddit`. */
  name: string;
}

/** Order of a subreddit's posts. */
export type RedditSubredditSort = 'best' | 'hot' | 'new' | 'top' | 'rising';

export interface RedditSubredditPostsParams extends SocialCursorParams {
  /** Subreddit name without r/. Case-sensitive. */
  name: string;
  /** Post order */
  sort?: RedditSubredditSort | null;
  /** Time window for `top`. Ignored with another sort; without a sort it means `top`. */
  timeframe?: RedditTimeframe | null;
}

export interface RedditPostByIdParams {
  /** Reddit post ID (for example `1q6pxwn`, with or without `t3_`) or its full URL */
  id: string;
}

export interface RedditCommentsParams extends SocialCursorParams {
  /** Reddit post ID (for example `1q6pxwn`, with or without `t3_`) or its full URL */
  post_id: string;
}

/** A normalized public Reddit post. */
export interface RedditPost {
  id?: string | null;
  /** Reddit fullname (`t3_` + id) */
  name?: string | null;
  title?: string | null;
  /** Body of a text post */
  text?: string | null;
  author?: string | null;
  subreddit?: string | null;
  /** Reddit permalink of the post */
  url?: string | null;
  /** Outbound link of a link post, when different from `url` */
  linkUrl?: string | null;
  score?: number | null;
  upvotes?: number | null;
  upvoteRatio?: number | null;
  commentCount?: number | null;
  createdAt?: string | null;
  flair?: string | null;
  isVideo?: boolean | null;
  over18?: boolean | null;
  locked?: boolean | null;
  archived?: boolean | null;
  subredditSubscribers?: number | null;
}

/** Public subreddit metadata. */
export interface RedditSubreddit {
  id?: string | null;
  name?: string | null;
  url?: string | null;
  description?: string | null;
  rules?: string | null;
  weeklyActiveUsers?: number | null;
  weeklyContributions?: number | null;
  icon?: string | null;
  header?: string | null;
  createdAt?: string | null;
  advertiserCategory?: string | null;
  submitText?: string | null;
}

/** A public Reddit comment with the replies Reddit loaded alongside it. */
export interface RedditComment {
  id?: string | null;
  /** Reddit fullname (`t1_` + id) */
  name?: string | null;
  postId?: string | null;
  /** Fullname of the parent post (`t3_`) or comment (`t1_`) */
  parentId?: string | null;
  author?: string | null;
  text?: string | null;
  score?: number | null;
  createdAt?: string | null;
  url?: string | null;
  /** 0 for a top-level comment */
  depth?: number | null;
  /** Replies loaded with this page */
  replies?: RedditComment[];
  /** True when Reddit has more replies than were loaded */
  hasMoreReplies?: boolean | null;
}

// ============================================================================
// Threads Types
// ============================================================================

/** Threads search returns one page of posts and does not paginate, so it takes no `cursor`. */
export interface ThreadsSearchRequest {
  /** Keyword or phrase to search on Threads (1-500 characters) */
  query: string;
  /** Only posts on or after this date (YYYY-MM-DD) */
  start_date?: string | null;
  /** Only posts on or before this date (YYYY-MM-DD) */
  end_date?: string | null;
}

export interface ThreadsSearchUsersRequest {
  /** Username or name to search for (1-100 characters) */
  query: string;
}

export interface ThreadsProfileParams {
  /** Threads username without @ */
  username: string;
}

/** Threads shows only an account's latest 20-30 posts publicly, so this route takes no `cursor`. */
export interface ThreadsProfilePostsParams {
  /** Threads username without @ */
  username: string;
}

export interface ThreadsPostByIdParams {
  /** Threads post URL or shortcode */
  id: string;
}

/** A Threads account as it appears on a post or in user search. */
export interface ThreadsUser {
  id?: string | null;
  username?: string | null;
  fullName?: string | null;
  avatar?: string | null;
  verified?: boolean | null;
}

/** A normalized public Threads post. */
export interface ThreadsPost {
  id?: string | null;
  /** Post shortcode from the URL */
  code?: string | null;
  url?: string | null;
  text?: string | null;
  createdAt?: string | null;
  author?: ThreadsUser | null;
  likes?: number | null;
  replies?: number | null;
  reposts?: number | null;
  quotes?: number | null;
  reshares?: number | null;
  views?: number | null;
  images?: string[] | null;
  videos?: string[] | null;
}

/** A Threads post with the replies and thread continuation posts returned alongside it. */
export interface ThreadsPostDetail extends ThreadsPost {
  /** Public replies returned with the post */
  comments?: ThreadsPost[];
  /** The author's own continuation posts in the same thread */
  threadItems?: ThreadsPost[];
}

/** A public Threads profile. */
export interface ThreadsProfile {
  id?: string | null;
  username?: string | null;
  url?: string | null;
  fullName?: string | null;
  bio?: string | null;
  avatar?: string | null;
  followers?: number | null;
  verified?: boolean | null;
  isPrivate?: boolean | null;
  isThreadsOnly?: boolean | null;
  links?: string[] | null;
}

// ============================================================================
// Search API Types
// ============================================================================

/** `fast` returns results sooner. `balanced` favors relevance. */
export type SearchApiMode = 'fast' | 'balanced';

export interface SearchApiRequest {
  /** Search query (1-2000 characters) */
  query: string;
  /** `fast` or `balanced` (default balanced) */
  mode?: SearchApiMode;
  /** Number of results to return: 10, 15 or 20 (default 10) */
  count?: number;
  /** Only return pages published on or after this date (YYYY-MM-DD) */
  start_date?: string | null;
  /** Only return pages published on or before this date (YYYY-MM-DD) */
  end_date?: string | null;
  /** Include the passage that best matches the query (default true) */
  highlights?: boolean;
  /** Include the full page text (default false) */
  page_text?: boolean;
  /** Only return pages on these domains or their subdomains (at most 100) */
  include_domains?: string[];
  /** Never return pages on these domains or their subdomains (at most 1,200). Wins over `include_domains` and `site:`. */
  exclude_domains?: string[];
  /** Also return a short answer written from the results, with numbered citations (default false) */
  summary?: boolean;
}

/** One ranked page from the Search API. */
export interface SearchApiResult {
  url: string;
  title: string;
  /** Publication date (YYYY-MM-DD) when known */
  published_date?: string | null;
  /** Passages that best match the query. Returned unless the request sets `highlights: false`. */
  highlights?: string[] | null;
  /** Full page text. Returned only when the request sets `page_text: true`. */
  page_text?: string | null;
}

/** A page cited in the summary. `[index]` in `SearchApiSummary.text` refers to it. */
export interface SearchApiCitation {
  index: number;
  url: string;
  title: string;
}

/** Short answer written from the results. Every cited page is also in `results`. */
export interface SearchApiSummary {
  /** Answer text with citations like [1] and [2] */
  text: string;
  citations: SearchApiCitation[];
}

export interface SearchApiMeta {
  /** Notes on this answer, such as `Summary unavailable.` */
  notices: string[];
}

export interface SearchApiResponse {
  /** Ranked pages */
  results: SearchApiResult[];
  /** Present when the request sets `summary: true`; null when the summary could not be written */
  summary?: SearchApiSummary | null;
  meta: SearchApiMeta;
  /** Cost charged for this request in USD */
  cost_usd: number;
  /** Billable usage units for this request */
  usage_count: number;
  /** Pricing service used for the charge */
  service: string;
  /** Currency of `cost_usd` */
  currency: string;
}

// ============================================================================
// Network Stats Types
// ============================================================================

/** Per-second growth of each network counter. */
export interface NetworkStatsRates {
  total_searchable_pages: number;
  searches_completed_today: number;
  urls_crawled_today: number;
}

/** Public Desearch network counters. The current source is an estimate (`telemetry_kind`). */
export interface NetworkStatsResponse {
  total_searchable_pages: number;
  searches_completed_today: number;
  urls_crawled_today: number;
  rates_per_second: NetworkStatsRates;
  /** ISO 8601 timestamp */
  started_at: string;
  /** ISO 8601 timestamp of this snapshot */
  updated_at: string;
  /** `estimated` */
  telemetry_kind?: string;
  /** `fixed_rate_projection` */
  methodology?: string;
}

/** One second of the network stats timeline. */
export interface NetworkStatsHistoryPoint {
  total_searchable_pages: number;
  searches_completed_today: number;
  urls_crawled_today: number;
  /** ISO 8601 timestamp */
  observed_at: string;
  /** `estimated` */
  telemetry_kind?: string;
  /** `fixed_rate_projection` */
  methodology?: string;
}

/** The latest 20 minutes of network stats, one point per second. */
export interface NetworkStatsHistoryResponse {
  window_seconds: number;
  interval_seconds: number;
  /** ISO 8601 timestamp */
  window_started_at: string;
  /** ISO 8601 timestamp */
  window_ended_at: string;
  points: NetworkStatsHistoryPoint[];
}

/** Options for `streamNetworkStats`. */
export interface StreamNetworkStatsOptions {
  /**
   * The `id` of the last event you read. Sent as the `Last-Event-ID` header, so the stream first
   * replays the snapshots you missed (up to 20 minutes) and then continues live.
   */
  lastEventId?: string | number | null;
  /** Stops the stream. The loop then ends without an error. */
  signal?: AbortSignal;
}

/** One `stats` event of the network stats stream. */
export interface NetworkStatsStreamEvent {
  /** SSE event id (the snapshot time in unix seconds). Pass it as `lastEventId` to resume. */
  id: string | null;
  /** The snapshot: the same JSON as `networkStats()` */
  data: NetworkStatsResponse;
}

// ============================================================================
// Company Search Types
// ============================================================================

/** Which product a company task belongs to: Company Search (`search`) or Company Enrich (`enrich`). The `type` filter of `listCompanyTasks`. */
export type CompanyTaskType = 'search' | 'enrich';

/** Search type stored on a company task. */
export type CompanySearchType = 'company_search' | 'company_enrich';

/** The task's service: `company` (Company Search) or `company_enrich` (Company Enrich). */
export type CompanyPlatform = 'company' | 'company_enrich';

/**
 * What a running company task is doing. `enriching`: every company is published and only the later
 * stages of some of them (leaders, inferred emails, email checks) are left.
 */
export type CompanyTaskStage =
  | 'planning'
  | 'searching'
  | 'processing'
  | 'enriching'
  | 'finalizing';

/**
 * A leader role to look for. A managing director (Geschäftsführer) counts as `ceo` when `ceo` is asked for.
 */
export type CompanyRole =
  | 'ceo'
  | 'founder'
  | 'cto'
  | 'cfo'
  | 'coo'
  | 'cmo'
  | 'president'
  | 'owner'
  | 'managing_director';

/**
 * What a company must have to be delivered (`filters.require`), with the same names as `contact_coverage`:
 * `email`, `phone`, `linkedin` (the company's LinkedIn page), `leader` (one of `roles`), `leader_email` (a leader with an email).
 */
export type CompanyRequirement =
  | 'email'
  | 'phone'
  | 'linkedin'
  | 'leader'
  | 'leader_email';

/** Where an email, phone or social profile came from. */
export type CompanyContactSource =
  | 'website'
  | 'search'
  | 'linkedin'
  | 'inferred';

/**
 * The stages every company goes through, in order: its homepage (`profile`), its contact, about, team and
 * imprint pages (`contacts`), its leaders (`people`), their inferred emails (`email_patterns`), then a check of
 * every email (`email_check`).
 */
export type CompanyEnrichmentStage =
  | 'profile'
  | 'contacts'
  | 'people'
  | 'email_patterns'
  | 'email_check';

/**
 * State of one stage of a company. `skipped`: turned off by the request (such as `infer_emails: false`),
 * nothing to do, or cut by the task's time limit (`enrichment.errors` then says so).
 */
export type CompanyStageState = 'pending' | 'done' | 'failed' | 'skipped';

/**
 * Kind of email. `other` is a role address that is none of these, e.g. `license@`. Two names joined by `.`, `-`
 * or `_` read as `personal`.
 */
export type CompanyEmailType =
  | 'personal'
  | 'leadership'
  | 'sales'
  | 'general'
  | 'press'
  | 'support'
  | 'careers'
  | 'legal'
  | 'other';

/**
 * Result of an email check: `valid`; `invalid`; `risky` (catch-all domain, or no MX but an A record);
 * `unknown` (nothing could confirm or refute it).
 */
export type CompanyEmailVerificationStatus =
  | 'valid'
  | 'invalid'
  | 'risky'
  | 'unknown';

/** Kind of phone number. Fax numbers are left out. */
export type CompanyPhoneType =
  | 'main'
  | 'sales'
  | 'support'
  | 'mobile'
  | 'other';

/** Kind of social profile. Share and intent links are left out. */
export type CompanySocialType =
  | 'linkedin'
  | 'x'
  | 'facebook'
  | 'instagram'
  | 'github'
  | 'youtube'
  | 'tiktok'
  | 'crunchbase'
  | 'discord'
  | 'telegram'
  | 'medium';

/** Kind of page that was read. */
export type CompanyPageType =
  | 'home'
  | 'contact'
  | 'about'
  | 'team'
  | 'imprint'
  | 'legal'
  | 'other';

export interface CompanySearchFilters {
  /**
   * Where the companies should be: ISO 3166-1 alpha-2 codes (`DE`) or country names. Scoring treats them as a
   * location criterion. Up to 20.
   */
  countries?: string[] | null;
  /**
   * Only deliver companies that have all of these. A company is published once the stage that can show them has
   * run (`email`, `phone`, `linkedin`: the contact pages; `leader`: the leaders; `leader_email`: the email checks).
   * One that does not have them then is not delivered and not billed.
   */
  require?: CompanyRequirement[] | null;
}

/** Find companies from a description and collect their public contact data. */
export interface CompanySearchRequest {
  /**
   * The companies you are looking for, in plain language: what they do, where, how far along (3-1000 characters).
   * To check only companies you name, give their websites: "Restrict this search to Acme (acme.com.au) and Beta
   * (beta.co.uk). Return only those." checks only those domains (`interpreted.interpretation.only_domains`) and ends
   * `all_domains_processed`. Names without websites cannot restrict it: the search runs as usual with warning
   * `scope_not_applied`.
   */
  query: string;
  /**
   * How many companies to deliver (5-200, default 25). This many are reserved at the route price (with `max_cost_usd`,
   * the whole budget is); only delivered companies are billed, unless a budget bills search effort.
   */
  count?: number;
  /** Only deliver companies with at least this fit score (0-100). */
  min_score?: number | null;
  /**
   * Companies to leave out, as domains or URLs, for example ones you already contacted (up to 1000). Each is
   * reduced to its host without `www.`.
   */
  exclude?: string[] | null;
  /** The leaders to look for (at least one). Default `['ceo', 'founder', 'cto', 'cfo']`. */
  roles?: CompanyRole[];
  /**
   * Guess leaders' emails from the company's address pattern (for example `first.last`), learned from the
   * addresses found on its site. Inferred emails say `source: 'inferred'` and a `confidence`. Default true.
   */
  infer_emails?: boolean;
  /**
   * Check every email: syntax, mail server (MX) and, for inferred ones, a web search. Each email then has a
   * `verification`. Turn off to finish sooner without it. Default true.
   */
  verify_emails?: boolean;
  /** Countries and contact requirements */
  filters?: CompanySearchFilters | null;
  /**
   * Your search budget in USD (more than 0, at most 100): the most the task may charge. It must be at least what
   * `count` reserves at the route price; below that the API answers 422. Without it, a search stops once it costs more
   * than the companies it found pay for (`completion_reason` `cost_limit`, `coverage_limited` true). With it, the whole
   * budget is reserved and the search keeps going until it delivers `count` or spends the budget. Its search effort is
   * billed where the companies delivered do not cover it, up to the budget, even when it finds few companies or none.
   * The unused part is returned.
   */
  max_cost_usd?: number | null;
  /**
   * The `task_id` of an earlier Company Search of yours that has ended. This search leaves out every company that one
   * excluded, delivered or held for review (`progress.review`), so it only finds new ones. Send the same `query` and
   * filters with the `count` still wanted. The API answers 409 while that task is running or paused, and 404 when it
   * is not your Company Search.
   */
  continue_from?: string | null;
  /**
   * Your own labels for this task, e.g. the workspace or campaign it belongs to.
   * At most 10 keys; keys are 1-40 characters of a-z, 0-9, '_', '.' or '-'; values are strings of at most 200 characters.
   * Returned as `metadata` on the task and usable as a `listCompanyTasks` filter. Never used by the task itself.
   */
  metadata?: Record<string, string> | null;
}

/** Collect public contact data for companies you already know, by domain. */
export interface CompanyEnrichRequest {
  /**
   * 1-200 company domains or URLs, e.g. `acme.com` or `https://www.acme.com/about`. Each is reduced to its host
   * without `www.` and lowercased; duplicates are removed and the task's `count` is the number left.
   */
  domains: string[];
  /** The leaders to look for (at least one). Default `['ceo', 'founder', 'cto', 'cfo']`. */
  roles?: CompanyRole[];
  /** Guess leaders' emails from the company's address pattern. Default true. */
  infer_emails?: boolean;
  /** Check every email (syntax, MX and, for inferred ones, a web search). Default true. */
  verify_emails?: boolean;
  /**
   * Your own labels for this task (same rules as Company Search). Returned as `metadata` on the task and usable
   * as a `listCompanyTasks` filter. Never used by the task itself.
   */
  metadata?: Record<string, string> | null;
}

/** Identifies one Company Search or Company Enrich task. */
export interface CompanyTaskParams {
  /** The task ID returned when the task was created */
  task_id: string;
}

export interface ListCompanyTasksParams {
  /** Only Company Search (`search`) or only Company Enrich (`enrich`) tasks */
  type?: CompanyTaskType | null;
  /** Only tasks in these statuses; an array is sent comma-separated */
  status?: PeopleTaskStatus | PeopleTaskStatus[] | null;
  /** Page size (1-100, default 20) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
  /**
   * Only tasks whose `metadata` has all of these key/value pairs (exact match, at most 3).
   * Each pair is sent as a `metadata.<key>=<value>` query parameter. Keep the same filter when you page with `cursor`.
   */
  metadata?: Record<string, string> | null;
}

export interface GetCompanyResultsParams extends CompanyTaskParams {
  /** `next_cursor` from the previous page */
  cursor?: string | null;
  /** Page size (1-500, default 100) */
  limit?: number | null;
}

export interface ExportCompanyResultsParams extends CompanyTaskParams {
  /** File format (default csv) */
  format?: PeopleExportFormat;
}

/** Options for `waitForCompanyTask`. */
export interface WaitForCompanyTaskOptions {
  /** Milliseconds between polls. Default 5000. */
  intervalMs?: number;
  /** Milliseconds to wait before giving up with an error. Default 600000 (10 minutes). */
  timeoutMs?: number;
  /** Called with the task after every poll, including the last one. */
  onProgress?: (task: CompanyTask) => void;
}

/**
 * Why a company task ended. `null` on the task while it is queued, running or paused.
 *
 * - `count_reached`: it delivered `count` companies.
 * - `all_domains_processed` (Company Enrich, or a search restricted to the domains its query names): it read every domain.
 * - `rounds_exhausted`: it ran every search it planned and delivered fewer than `count`.
 * - `no_candidates`: its searches found no company to check.
 * - `zero_qualified`: it checked the companies its searches found and none fit.
 * - `candidate_budget`: it checked as many candidates as a task of this `count` may.
 * - `cost_limit`: what searching cost reached what its results would bill (with `max_cost_usd`, the budget), so it
 *   stopped. Without a budget, set `max_cost_usd` or start a search with `continue_from` to look further.
 * - `time_limit`: it ran for its maximum time.
 * - `cancelled`: it was cancelled.
 * - `failed`: an error ended it.
 */
export type CompanyCompletionReason =
  | 'count_reached'
  | 'all_domains_processed'
  | 'rounds_exhausted'
  | 'no_candidates'
  | 'zero_qualified'
  | 'candidate_budget'
  | 'cost_limit'
  | 'time_limit'
  | 'cancelled'
  | 'failed';

/** Something that made part of a company task less reliable without failing it. */
export interface CompanyTaskWarning {
  /**
   * What happened, e.g. `enrichment_time_limit`. `scope_not_applied`: the query restricts the search to companies it
   * names without their websites, so it was not restricted.
   */
  code:
    | 'planning_fallback'
    | 'scope_not_applied'
    | 'ai_scoring_unavailable'
    | 'enrichment_time_limit'
    | 'linkedin_verification_unavailable'
    | (string & {});
  /** Human-readable summary */
  message?: string | null;
  [key: string]: unknown;
}

/** A Company Search or Company Enrich task. Poll it until `status` is completed, partial, failed or cancelled. */
export interface CompanyTask {
  /** Task ID (UUID) */
  task_id: string;
  /** `company_search` or `company_enrich` */
  search_type: CompanySearchType;
  /** The task's service: `company` (Company Search) or `company_enrich` (Company Enrich) */
  platform: CompanyPlatform;
  /** Current status (the same statuses as People Search) */
  status: PeopleTaskStatus;
  /** What the task is doing now; `enriching` once every company is published and only later stages are left */
  stage?: CompanyTaskStage | null;
  /** Company Search: the description. Company Enrich: a short label of the domains, e.g. `acme.com, beta.io and 3 more`. */
  query: string;
  /** Companies asked for (Company Enrich: the domains left after deduplication) */
  count: number;
  /** Companies delivered so far */
  result_count: number;
  /**
   * The normalized request. Company Search: `query`, `count`, `min_score`, `exclude`, `roles`, `infer_emails`,
   * `verify_emails`, `filters`, and `max_cost_usd` and `continue_from` when they were sent (a continued search's
   * `exclude` also has the earlier search's companies). Company Enrich: `domains`, `roles`, `infer_emails`,
   * `verify_emails`.
   */
  request?: Record<string, unknown> | null;
  /** The `metadata` sent when the task was created (`{}` when none) */
  metadata: Record<string, string>;
  /**
   * Company Search: how the description was understood (criteria and the queries it ran). A query restricted to the
   * companies it names lists their domains in `interpretation.only_domains`.
   */
  interpreted?: Record<string, unknown> | null;
  /**
   * Counters while the task runs: `candidates_found`, `candidates_processed`, `qualified`, `filtered` (companies
   * left out, by reason: `unreachable`, `not_a_company`, `below_min_score`, `no_<requirement>`), `enrichment`
   * (`published`, `complete`, `pending`, `failed`), `email_checks` (`checked`, `valid`, `invalid`, `risky`,
   * `unknown`), `review` (companies held for review: not delivered, not billed), `effort_units` (searches with
   * `max_cost_usd` only: the search effort billed where the companies delivered do not cover it) and `stop_reason`,
   * the worker's internal reason for stopping. Prefer `completion_reason` and `coverage_limited`.
   */
  progress: Record<string, unknown>;
  /** Errors the task ran into */
  errors: unknown[];
  /** Why the task ended; `null` while it is queued, running or paused */
  completion_reason?: CompanyCompletionReason | null;
  /**
   * True when a budget (`completion_reason` `cost_limit`, `candidate_budget` or `time_limit`) stopped the task
   * before it reached `count`: there may be more matching companies than it returned. `status` is still
   * `completed` in that case. To look further, start a search with `continue_from` set to this task's ID.
   */
  coverage_limited?: boolean;
  /** What made part of the task less reliable without failing it (`[]` when nothing did) */
  warnings?: CompanyTaskWarning[];
  /** Amount reserved when the task was created, in USD */
  reserved_cost_usd: number;
  /** Final cost once the task has ended, in USD. The rest of the reservation is returned. */
  final_cost_usd?: number | null;
  /** Amount returned from the reservation, in USD */
  refunded_usd?: number | null;
  /** Who created the task */
  created_by?: PeopleTaskCreatedBy | null;
  /** Creation timestamp (ISO 8601) */
  created_at: string;
  /** Start timestamp (ISO 8601) */
  started_at?: string | null;
  /** Pause timestamp (ISO 8601) */
  paused_at?: string | null;
  /** End timestamp (ISO 8601) */
  finished_at?: string | null;
  /** When the results expire (ISO 8601), 30 days after the task ends */
  results_expire_at?: string | null;
  /** API paths for this task (under `/desearch/companies/tasks`) */
  links?: PeopleTaskLinks | null;
}

/** The task returned by `companySearch` and `companyEnrich`, with what the call reserved. */
export interface CompanySearchTask
  extends CompanyTask,
    DesearchCostMetadataBodyFields {}

export interface CompanyTaskList {
  /** Tasks, newest first */
  tasks: CompanyTask[];
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

/** 409 body of pause, resume and cancel: why the action was refused, and the task as it is now. */
export interface CompanyTaskConflictResponse {
  /** Why the action is not allowed */
  detail: string;
  /** The task in its current state */
  task: CompanyTask;
}

/** What the email checks found. */
export interface CompanyEmailChecks {
  /** Whether the address is well formed */
  syntax?: boolean | null;
  /** Mail server: `ok`, `implicit` (no MX but an A record), `none`, `error` */
  mx?: 'ok' | 'implicit' | 'none' | 'error' | null;
  /** SMTP probe: `accepted`, `rejected`, `catch_all`, `unreachable`, `skipped` */
  smtp?:
    | 'accepted'
    | 'rejected'
    | 'catch_all'
    | 'unreachable'
    | 'skipped'
    | null;
  /** Web search for an inferred address: `found`, `not_found`, `skipped` */
  web?: 'found' | 'not_found' | 'skipped' | null;
  [key: string]: unknown;
}

export interface CompanyEmailVerification {
  /** `valid`, `invalid`, `risky` or `unknown` */
  status?: CompanyEmailVerificationStatus | null;
  /** The individual checks */
  checks?: CompanyEmailChecks | null;
  /** When the email was checked (ISO 8601) */
  checked_at?: string | null;
  [key: string]: unknown;
}

/** An email of the company or of one of its leaders. */
export interface CompanyEmail {
  /** The address */
  value: string;
  /** Kind of address */
  type?: CompanyEmailType | null;
  /** Where it came from (`inferred`: guessed from the company's address pattern) */
  source?: CompanyContactSource | null;
  /** The page the email was found on (null when inferred) */
  source_url?: string | null;
  /** True when the address is on the company's domain */
  on_domain?: boolean | null;
  /** The person the address belongs to, when known */
  person?: string | null;
  /**
   * Inferred emails only: `high` when the pattern was learned from this company's own addresses, `low` for a
   * common pattern.
   */
  confidence?: 'high' | 'low' | null;
  /** Inferred emails only: the pattern used, e.g. `first.last` */
  pattern?: string | null;
  /** Null until the email checks have run (or when `verify_emails` is false) */
  verification?: CompanyEmailVerification | null;
  [key: string]: unknown;
}

export interface CompanyPhone {
  /** E.164 when the number parses, otherwise the digits as written */
  value: string;
  /** Kind of number */
  type?: CompanyPhoneType | null;
  /** Where it came from */
  source?: CompanyContactSource | null;
  /** The page the number was found on */
  source_url?: string | null;
  /** The number as written on the page */
  raw?: string | null;
  [key: string]: unknown;
}

export interface CompanySocial {
  /** Kind of profile */
  type: CompanySocialType;
  /** Profile URL */
  url: string;
  /** Handle on the platform */
  handle?: string | null;
  /** Where it came from */
  source?: CompanyContactSource | null;
  /** The page the link was found on */
  source_url?: string | null;
  [key: string]: unknown;
}

/** A page of the company's site that was read. */
export interface CompanyPage {
  /** Kind of page */
  type: CompanyPageType;
  /** Page URL */
  url: string;
  [key: string]: unknown;
}

export interface CompanyLocation {
  /** Country, e.g. `DE` */
  country?: string | null;
  /** City */
  city?: string | null;
  /** Street address */
  address?: string | null;
  [key: string]: unknown;
}

/** What shows a leader's role, and where. */
export interface CompanyPersonEvidence {
  /** The text that shows the role */
  quote?: string | null;
  /** Where the quote is */
  source_url?: string | null;
  /** Where it came from */
  source?: 'website' | 'linkedin' | 'search' | null;
  [key: string]: unknown;
}

/** A leader of the company. */
export interface CompanyPerson {
  /** Full name */
  name: string;
  /** Title as written, e.g. `Co-founder & CEO` */
  title?: string | null;
  /** Which of the request's `roles` this person holds */
  roles: CompanyRole[];
  /** LinkedIn profile URL */
  linkedin_url?: string | null;
  /** X profile URL */
  x_url?: string | null;
  /** GitHub profile URL */
  github_url?: string | null;
  /** The person's emails, found or inferred */
  emails: CompanyEmail[];
  /** The person's phone numbers */
  phones: CompanyPhone[];
  /** What shows the role, and where */
  evidence?: CompanyPersonEvidence | null;
  /** True when a quote on the company's own site or the person's current LinkedIn position shows the role */
  verified?: boolean | null;
  [key: string]: unknown;
}

/** The person to contact first. */
export interface CompanyPrimaryContact {
  /** Full name */
  name?: string | null;
  /** Title */
  title?: string | null;
  /** Email address */
  email?: string | null;
  /** LinkedIn profile URL */
  linkedin_url?: string | null;
  /** Why this person was picked */
  reason?: string | null;
  [key: string]: unknown;
}

/** What was found, with the same names as `filters.require`. */
export interface CompanyContactCoverage {
  email?: boolean | null;
  phone?: boolean | null;
  linkedin?: boolean | null;
  leader?: boolean | null;
  leader_email?: boolean | null;
  [key: string]: unknown;
}

/** State of each stage: `pending`, `done`, `failed` or `skipped`. */
export interface CompanyEnrichmentStages {
  profile?: CompanyStageState | null;
  contacts?: CompanyStageState | null;
  people?: CompanyStageState | null;
  email_patterns?: CompanyStageState | null;
  email_check?: CompanyStageState | null;
  [key: string]: unknown;
}

export interface CompanyEnrichmentError {
  /** The stage that failed */
  stage?: CompanyEnrichmentStage | (string & {}) | null;
  /** What went wrong */
  message?: string | null;
  [key: string]: unknown;
}

/** How far the stages of one company got. */
export interface CompanyEnrichment {
  /** `partial` while any stage is `pending`, then `complete` */
  status?: 'partial' | 'complete' | null;
  /** State of each stage */
  stages?: CompanyEnrichmentStages | null;
  /** Stages that failed, and why */
  errors: CompanyEnrichmentError[];
  [key: string]: unknown;
}

/** Fit score of a Company Search result. Null for Company Enrich. */
export interface CompanyScore {
  /** Fit score (0-100) */
  value?: number | null;
  /** Whether the company qualified */
  qualified?: boolean | null;
  /** How relevant the company is */
  relevance?: 'high' | 'medium' | 'low' | null;
  /** One line on why this company matched */
  summary?: string | null;
  /** Signals from the request that matched */
  matched_signals: string[];
  /** Why the company fits */
  reasons: string[];
  /** Reasons the match may be weaker */
  concerns: string[];
  /** One check per criterion: what the company's own pages confirm. Information only. */
  criteria_checks: PeopleCriterionCheck[];
  /** True when every criterion is `met` and no disqualifier (`is_disqualifier`) is */
  fully_verified?: boolean | null;
  [key: string]: unknown;
}

/** A search that found the company. */
export interface CompanyFoundBy {
  /** The search that found the company (Company Enrich: the domain) */
  query?: string | null;
  /** The URL it found */
  url?: string | null;
  /** Title of the hit */
  title?: string | null;
  /** How it was found: `direct` (a hit on the company's own site), `list` (a page listing companies) or `domain` (Company Enrich) */
  kind?: 'direct' | 'list' | 'domain' | (string & {}) | null;
  [key: string]: unknown;
}

/**
 * One company. Published once the stages its request needs have run; the later stages fill it in
 * (`enrichment.status` is `partial` until then), so read it again for its latest version.
 */
export interface Company {
  /** Stable company ID, e.g. company:acme.com */
  id: string;
  /** Always `company`, also for Company Enrich */
  platform: 'company';
  /** The company's domain */
  handle: string;
  /** The company's domain, e.g. acme.com */
  domain: string;
  /** Homepage URL */
  url?: string | null;
  /** Company name */
  name?: string | null;
  /** What the company does */
  description?: string | null;
  /** Logo URL */
  logo_url?: string | null;
  /** Country, city and address */
  location?: CompanyLocation | null;
  /** Industry, e.g. Fintech */
  industry?: string | null;
  /**
   * The company's emails. System addresses (noreply@, postmaster@ ...) and junk (placeholders, vendor addresses)
   * are left out.
   */
  emails: CompanyEmail[];
  /** The company's phone numbers (at most 4). Fax numbers are left out. */
  phones: CompanyPhone[];
  /** The company's social profiles */
  socials: CompanySocial[];
  /** The pages that were read */
  pages: CompanyPage[];
  /** Leaders with one of the request's `roles` */
  people: CompanyPerson[];
  /**
   * The company's best email: never a `support`, `legal`, `careers`, `press` or `other` address; an inferred one
   * only when `valid`.
   */
  primary_email?: CompanyEmail | null;
  /** The person to contact first, and why */
  primary_contact?: CompanyPrimaryContact | null;
  /** What was found: the same names as `filters.require` */
  contact_coverage?: CompanyContactCoverage | null;
  /** How far the stages got */
  enrichment?: CompanyEnrichment | null;
  /** The fit score. Null for Company Enrich. */
  score?: CompanyScore | null;
  /** The searches that found the company */
  found_by: CompanyFoundBy[];
  [key: string]: unknown;
}

export interface CompanyResultsPage {
  /** Task ID */
  task_id: string;
  /** Task status when the page was read */
  status: PeopleTaskStatus;
  /** Companies on this page, in the order they were found */
  results: Company[];
  /**
   * Pass as `cursor` on the next call to get only companies delivered after this page. Companies already
   * delivered are filled in place by later stages: read again without `cursor` to get their latest version.
   */
  next_cursor: string;
  /** True when more results are already available after this page */
  has_more: boolean;
}

// ============================================================================
// Monitors Types
// ============================================================================

/**
 * Where a monitor looks. `instagram` and `facebook` read watched feeds only (they have no keyword
 * search), so they need `options.instagram.accounts` or `options.instagram.hashtags`, and
 * `options.facebook.pages`. `meta_ads` searches the Meta Ad Library by keyword.
 */
export type MonitorSource =
  | 'web'
  | 'x'
  | 'reddit'
  | 'youtube'
  | 'threads'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'meta_ads';

/** How often a monitor runs. */
export type MonitorInterval = '1h' | '3h' | '6h' | '12h' | '1d' | '7d';

/**
 * A webhook event a monitor can send. `monitor.items.found`: a run kept at least one item;
 * `monitor.run.completed`: every completed run; `monitor.run.failed`: a run failed. The default is
 * `['monitor.items.found', 'monitor.run.failed']`.
 */
export type MonitorEvent =
  | 'monitor.items.found'
  | 'monitor.run.completed'
  | 'monitor.run.failed';

/** The `type` of a delivery: one of the monitor's events, or `monitor.test` from `testMonitorWebhook`. */
export type MonitorWebhookEventType = MonitorEvent | 'monitor.test';

/** `paused` monitors have no scheduled runs; a manual trigger still works. */
export type MonitorStatus = 'active' | 'paused';

/**
 * Why a monitor is paused: `user` (you paused it), `insufficient_credits` (a run could not be held on
 * the balance) or `webhook_failing` (5 deliveries in a row failed every attempt). Resume it with
 * `updateMonitor(..., { status: 'active' })`.
 *
 * `monthly_limit`: this calendar month's spend (UTC) reached the monitor's `monthly_limit_usd`. It
 * starts again by itself on the 1st (UTC), shown in `next_run_at`; raising or removing the limit
 * starts it at once.
 */
export type MonitorPausedReason =
  | 'user'
  | 'insufficient_credits'
  | 'webhook_failing'
  | 'monthly_limit';

export type MonitorRunStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

/**
 * Why a run failed. `monthly_limit_reached`: the run could have taken this month's spend past the
 * monitor's `monthly_limit_usd`, so it never started; nothing was held or charged, and the monitor
 * pauses (`paused_reason: 'monthly_limit'`) until the 1st (UTC).
 */
export type MonitorRunFailReason =
  | 'insufficient_credits'
  | 'monthly_limit_reached'
  | 'all_sources_failed'
  | 'worker_lost'
  | 'internal_error';

/** `schedule` (the monitor's interval) or `manual` (`triggerMonitor`). */
export type MonitorRunTrigger = 'schedule' | 'manual';

/** Web settings of a monitor. */
export interface MonitorWebOptions {
  /** Pages read per run: 10, 15 or 20 (default 10) */
  count?: 10 | 15 | 20;
}

/**
 * X settings of a monitor. With `accounts`, X reads each account's timeline (20 posts) instead of
 * searching, `count` is not used, and `lang` and `min_likes` filter the timeline.
 */
export interface MonitorXOptions {
  /** Newest posts read per run (1-100, default 20). Not used with `accounts`. */
  count?: number;
  /** Only posts in this language, e.g. `en` */
  lang?: string | null;
  /** Only posts with at least this many likes */
  min_likes?: number | null;
  /**
   * Up to 10 X usernames to watch: `OpenAI`, `@OpenAI` or a profile URL. The API returns them
   * cleaned (`OpenAI`) and answers 422 for an invalid name or more than 10.
   */
  accounts?: string[] | null;
}

/** Reddit settings of a monitor. */
export interface MonitorRedditOptions {
  /**
   * Up to 10 subreddits to watch instead of searching: `LocalLLaMA`, `r/LocalLLaMA` or a URL. The
   * API returns them cleaned (`LocalLLaMA`) and answers 422 for an invalid name or more than 10.
   */
  subreddits?: string[] | null;
}

/** YouTube settings of a monitor. */
export interface MonitorYouTubeOptions {
  /**
   * Up to 10 channels to watch instead of searching: `@handle`, a `UC...` channel ID or a channel
   * URL. The API returns a handle as `@handle` and an ID as is, and answers 422 for an invalid
   * channel or more than 10.
   */
  channels?: string[] | null;
}

/** TikTok settings of a monitor. */
export interface MonitorTikTokOptions {
  /** Posts read per run, per account and per hashtag with `accounts` or `hashtags`: 10, 20 or 30 (default 10) */
  count?: 10 | 20 | 30;
  /**
   * Up to 10 TikTok usernames to watch instead of searching: `openai`, `@openai` or a profile URL.
   * The API returns them cleaned (`openai`) and answers 422 for an invalid name or more than 10.
   */
  accounts?: string[] | null;
  /**
   * Up to 10 hashtags to watch instead of searching, in any script: `skincare`, `#სილამაზე` or a
   * `https://www.tiktok.com/tag/skincare` URL. A hashtag feed lists posts from any account, so it finds
   * posts outside the watched accounts. The API returns them without `#` (`skincare`) and answers 422
   * for an invalid hashtag or more than 10.
   */
  hashtags?: string[] | null;
}

/** Threads settings of a monitor. */
export interface MonitorThreadsOptions {
  /**
   * Up to 10 Threads usernames to watch instead of searching: `zuck`, `@zuck` or a profile URL. The
   * API returns them cleaned (`zuck`) and answers 422 for an invalid name or more than 10. Threads
   * keyword search returns loosely matched posts, so accounts work better.
   */
  accounts?: string[] | null;
}

/**
 * Instagram settings of a monitor. The `instagram` source reads watched accounts and hashtags only,
 * so it needs at least one of them (422 without).
 */
export interface MonitorInstagramOptions {
  /**
   * Up to 10 Instagram usernames to watch: `openai`, `@openai` or a profile URL. The API returns
   * them cleaned (`openai`) and answers 422 for an invalid name or more than 10. Each run reads up to
   * 12 posts per account.
   */
  accounts?: string[] | null;
  /**
   * Up to 10 hashtags to watch, in any script: `skincare`, `#სილამაზე` or a
   * `https://www.instagram.com/explore/tags/skincare/` URL. A hashtag feed lists posts from any
   * account, so it finds posts outside the watched accounts. The API returns them without `#`
   * (`skincare`) and answers 422 for an invalid hashtag or more than 10. Each run reads up to 12 posts
   * per hashtag.
   */
  hashtags?: string[] | null;
}

/** Facebook settings of a monitor. The `facebook` source reads watched pages only. */
export interface MonitorFacebookOptions {
  /**
   * 1-10 Facebook page names or numeric IDs to watch: `NASA`, `100064869009429` or a page URL.
   * Required with the `facebook` source (422 without). The API returns a page URL as its name, and
   * `profile.php?id=...` and `/pages/Name/123...` as the ID, and answers 422 for an invalid page or
   * more than 10. Each run reads up to 10 posts per page. Facebook has no organic hashtag feed; for
   * ads by keyword, use `meta_ads`.
   */
  pages?: string[] | null;
}

/** Meta ads settings of a monitor. */
export interface MonitorMetaAdsOptions {
  /** Meta Ad Library results read per run: 10, 20 or 30 (default 10) */
  count?: 10 | 20 | 30;
}

/**
 * Per-source settings. A source with watched accounts (`x.accounts`, `reddit.subreddits`,
 * `youtube.channels`, `tiktok.accounts`, `threads.accounts`, `instagram.accounts`,
 * `facebook.pages`) or watched hashtags (`tiktok.hashtags`, `instagram.hashtags`) reads those
 * feeds each run instead of searching; the query and criteria still decide what is kept, and
 * `min_score: 0` keeps every new post. `instagram` needs accounts or hashtags and `facebook` pages:
 * create and update answer 422 when either source has none.
 */
export interface MonitorOptions {
  web?: MonitorWebOptions | null;
  x?: MonitorXOptions | null;
  reddit?: MonitorRedditOptions | null;
  youtube?: MonitorYouTubeOptions | null;
  threads?: MonitorThreadsOptions | null;
  tiktok?: MonitorTikTokOptions | null;
  instagram?: MonitorInstagramOptions | null;
  facebook?: MonitorFacebookOptions | null;
  meta_ads?: MonitorMetaAdsOptions | null;
}

/** Where a monitor sends new items. */
export interface MonitorWebhookConfig {
  /** HTTPS URL on a public address. Redirects are not followed. */
  url: string;
  /** Events to send (at least one). Default `['monitor.items.found', 'monitor.run.failed']`. */
  events?: MonitorEvent[];
}

/** Create a monitor. Every field but `query` has a default. */
export interface MonitorCreateRequest {
  /** What to watch, in plain words (3-500 characters). Each source is searched with it. */
  query: string;
  /** A label for the console and webhooks (at most 120 characters) */
  name?: string | null;
  /** Up to 5 conditions an item must meet to be kept (each at most 300 characters) */
  criteria?: string[] | null;
  /** Where to look (at least one). Default `['web', 'x']`. */
  sources?: MonitorSource[];
  /** How often it runs. Default `1d`. */
  interval?: MonitorInterval;
  /** Per-source settings */
  options?: MonitorOptions | null;
  /** Relevance (0-100) an item needs to be kept. Default 60. */
  min_score?: number;
  /** Write a short digest of the items each run keeps (billed: LLM usage + 50%). Default false. */
  summary?: boolean;
  /** Where to send new items. The response then carries `webhook_secret`, returned only here and by `rotateMonitorWebhookSecret`. */
  webhook?: MonitorWebhookConfig | null;
  /** Your labels, echoed in webhooks: at most 20 keys of 1-64 characters, string values of at most 500 characters. */
  metadata?: Record<string, string> | null;
  /**
   * The most this monitor may spend in a calendar month (UTC), in USD: 1 to 10,000, at most 2 decimals.
   * No limit when left out. A run that could take the month's spend past it does not start, and the
   * monitor pauses (`paused_reason: 'monthly_limit'`) until the 1st. A limit below `max_run_cost_usd`
   * is refused with HTTP 422 `error_code: 'monthly_limit_below_run'`.
   */
  monthly_limit_usd?: number;
  /** Queue the first run at once. Default true. */
  run_now?: boolean;
}

/** Change a monitor. Every field is optional; send only what changes. */
export interface MonitorUpdateRequest {
  query?: string;
  name?: string | null;
  criteria?: string[] | null;
  sources?: MonitorSource[];
  interval?: MonitorInterval;
  options?: MonitorOptions | null;
  min_score?: number;
  summary?: boolean;
  /** `paused` stops scheduled runs; `active` resumes them, also after a pause for credits or a failing webhook. */
  status?: MonitorStatus;
  /** A new webhook, or `null` to remove it */
  webhook?: MonitorWebhookConfig | null;
  metadata?: Record<string, string> | null;
  /**
   * A new monthly spend limit in USD (1 to 10,000, at most 2 decimals), or `null` to remove it; leave it
   * out to keep the current one. Raising or removing it starts a monitor paused at its limit again;
   * lowering it under this month's spend pauses the monitor until the 1st (UTC).
   */
  monthly_limit_usd?: number | null;
}

/** What `estimateMonitor` prices: the same fields as a monitor, with the same defaults. */
export interface MonitorEstimateRequest {
  sources?: MonitorSource[];
  options?: MonitorOptions | null;
  summary?: boolean;
  interval?: MonitorInterval;
}

/** Identifies one monitor. A monitor object works as is. */
export interface MonitorParams {
  /** The `monitor_id` returned when the monitor was created */
  monitor_id: string;
}

/** Identifies one run. A run object works as is. */
export interface MonitorRunParams extends MonitorParams {
  /** A `run_id` from the monitor's runs */
  run_id: string;
}

export interface ListMonitorsParams {
  /** Only monitors in these statuses; an array is sent comma-separated */
  status?: MonitorStatus | MonitorStatus[] | null;
  /** Page size (1-100, default 20) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
}

export interface ListMonitorRunsParams extends MonitorParams {
  /** Page size (1-100, default 20) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
}

export interface ListMonitorItemsParams extends MonitorParams {
  /** Only items from this source */
  source?: MonitorSource | null;
  /** Page size (1-200, default 50) */
  limit?: number | null;
  /** `next_cursor` from the previous page */
  cursor?: string | null;
}

/** A monitor's webhook. The secret is never returned here. */
export interface MonitorWebhook {
  url: string;
  events: MonitorEvent[];
  /** Deliveries in a row that failed every attempt; at 5 the monitor pauses with `webhook_failing` */
  consecutive_failures: number;
  /** The newest delivery to this webhook; null before the first. Test events are not deliveries. */
  last_delivery?: MonitorWebhookDelivery | null;
}

/**
 * Where a delivery stands: `pending` waits for its first or next attempt, `delivered` got a 2xx,
 * `failed` used every retry (after 1, 5, 30, 120 and 360 minutes).
 */
export type MonitorWebhookDeliveryStatus = 'pending' | 'delivered' | 'failed';

/** One delivery of a monitor event to its webhook. Timestamps are ISO 8601 strings. */
export interface MonitorWebhookDelivery {
  event: MonitorEvent;
  status: MonitorWebhookDeliveryStatus;
  /** Attempts made so far */
  attempts: number;
  /** The endpoint's answer to the last attempt; null when there was none */
  status_code?: number | null;
  /** Why the last attempt failed */
  error?: string | null;
  created_at?: string | null;
  /** When the next attempt is due; set only while `pending` */
  next_attempt_at?: string | null;
  delivered_at?: string | null;
}

/** The monitor's latest run, in short. */
export interface MonitorLastRun {
  run_id: string;
  status: MonitorRunStatus;
  item_count: number;
  cost_usd?: number | null;
  fail_reason?: MonitorRunFailReason | null;
  created_at?: string | null;
  finished_at?: string | null;
}

/** Totals over every run of a monitor. */
export interface MonitorStats {
  runs: number;
  items: number;
  spent_usd: number;
}

/** A search that runs on a schedule and keeps only what is new. Timestamps are ISO 8601 strings. */
export interface Monitor {
  monitor_id: string;
  name?: string | null;
  query: string;
  criteria: string[];
  sources: MonitorSource[];
  interval: MonitorInterval;
  options: MonitorOptions;
  min_score: number;
  summary: boolean;
  status: MonitorStatus;
  /** Why the monitor is paused; null when active */
  paused_reason?: MonitorPausedReason | null;
  /** Null when the monitor has no webhook */
  webhook?: MonitorWebhook | null;
  metadata: Record<string, string>;
  /** The most one run can cost; held on the balance while it runs */
  max_run_cost_usd: number;
  /** The most it may spend in a calendar month (UTC); null when it has no limit */
  monthly_limit_usd?: number | null;
  /** What its runs started this month (UTC) were billed, plus what a run in progress still holds */
  spent_this_month_usd?: number | null;
  /** Items its runs kept this month (UTC) */
  items_this_month?: number | null;
  /** When the next scheduled run is due; null while paused (on the 1st, UTC, when paused at its monthly limit) */
  next_run_at?: string | null;
  last_run?: MonitorLastRun | null;
  stats: MonitorStats;
  created_at: string;
  updated_at: string;
}

/** `createMonitor` returns the monitor with its webhook signing secret when it has a webhook. */
export interface MonitorCreated extends Monitor {
  /** `whsec_...`: verify deliveries with it (`verifyWebhookSignature`). Returned only on create and rotate. */
  webhook_secret?: string | null;
}

export interface MonitorList {
  /** Monitors, newest first */
  monitors: Monitor[];
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

/** What one source returned in a run. */
export interface MonitorRunSourceStats {
  /** Items the search returned */
  fetched: number;
  /** Items dated inside the run's window */
  in_window: number;
  /** Items the monitor had not seen before */
  new: number;
  /** Items the screen kept */
  passed: number;
  /** Why the source failed; null when it worked */
  error?: string | null;
  /**
   * Watched accounts that could not be read (unknown or private). The source fails only when all of
   * its accounts and hashtags do.
   */
  accounts_failed?: string[];
  /** Watched hashtags that could not be read (TikTok and Instagram). */
  hashtags_failed?: string[];
  [key: string]: unknown;
}

export interface MonitorRunStats {
  /** Per source */
  sources?: Partial<Record<MonitorSource, MonitorRunSourceStats>>;
  /** New items screened */
  screened?: number;
  /** Items kept */
  passed?: number;
  /** `ai` (screened by an AI classifier), or `keyword` when the run fell back to a keyword screen */
  screen?: 'ai' | 'keyword' | (string & {});
  [key: string]: unknown;
}

/** One run of a monitor. `cost_usd` is null until the run is billed. */
export interface MonitorRun {
  run_id: string;
  monitor_id: string;
  trigger: MonitorRunTrigger;
  status: MonitorRunStatus;
  fail_reason?: MonitorRunFailReason | null;
  /** The run searched from `window_start` to `window_end` */
  window_start?: string | null;
  window_end?: string | null;
  /** Items the run kept */
  item_count: number;
  stats: MonitorRunStats;
  /** The digest, with `summary: true` */
  summary?: string | null;
  /** What the run held on the balance */
  reserved_usd?: number | null;
  /** What the run was billed; null until then */
  cost_usd?: number | null;
  created_at: string;
  started_at?: string | null;
  finished_at?: string | null;
}

/** A run with the items it kept, most relevant first. */
export interface MonitorRunWithItems extends MonitorRun {
  items: MonitorItem[];
}

export interface MonitorRunList {
  /** Runs, newest first */
  runs: MonitorRun[];
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

/** Who posted an item. */
export interface MonitorItemAuthor {
  name?: string | null;
  handle?: string | null;
  url?: string | null;
  [key: string]: unknown;
}

/** The AI screen's answers for an item, 0-1. */
export interface MonitorItemSignals {
  /** The item is about what the monitor watches */
  relevant?: number | null;
  /** The item reports something new; not asked for Meta ads */
  new_info?: number | null;
  /** The lowest answer across the monitor's criteria; only when it has criteria */
  criteria?: number | null;
  [key: string]: unknown;
}

/** Something new a monitor kept. */
export interface MonitorItem {
  item_id: string;
  run_id: string;
  source: MonitorSource;
  url?: string | null;
  title?: string | null;
  text?: string | null;
  author?: MonitorItemAuthor | null;
  published_at?: string | null;
  /** The lowest of `relevant` and the criteria, x 100 */
  score?: number | null;
  signals: MonitorItemSignals;
  found_at: string;
  /**
   * Source fields: X `likes`, `reposts`, `replies`, `views`; Reddit `subreddit`, `score`, `comments`;
   * YouTube `channel`, `views`, `thumbnail`; TikTok `views`, `likes`, `comments`, `shares`, `saves`,
   * `duration_s`; Threads `likes`; Instagram `likes`, `comments`, `views`, `media_type`; Facebook
   * `reactions`, `comments`, `shares`, `views`; Meta ads `page`, `active`, `cta`, `link`,
   * `platforms`, `thumbnail`; web `highlights`, `domain`. TikTok, Instagram and Facebook items also
   * have `post_id`, `type`, `hashtags`, `mentions` (TikTok and Instagram), `media` and `thumbnail`
   * (see `MonitorSocialPostItemData`). An item read from a watched account also has `account`, the
   * name it was watched as, and one read from a watched hashtag has `hashtag`.
   * `MonitorTikTokItemData`, `MonitorThreadsItemData`, `MonitorInstagramItemData`,
   * `MonitorFacebookItemData` and `MonitorMetaAdsItemData` type the fields of those sources.
   */
  data: MonitorItemData;
}

/** An item's source fields; see `MonitorItem.data`. */
export interface MonitorItemData {
  /** The watched account the item was read from, as the monitor stores it */
  account?: string;
  /** The watched hashtag the item was read from, without `#` (TikTok and Instagram) */
  hashtag?: string;
  [key: string]: unknown;
}

/**
 * Post fields of a TikTok, Instagram or Facebook item. The metrics are the post's when the run found
 * it; `GET /desearch/social/post?url=<link>` reads them again (`author=true` adds the author's
 * followers).
 */
export interface MonitorSocialPostItemData extends MonitorItemData {
  /** The ID `GET /desearch/social/post` gives the same post (an Instagram shortcode) */
  post_id?: string | null;
  /** `video`, `image`, `carousel`, `reel`, ..., as `GET /desearch/social/post` names it */
  type?: string | null;
  /** Hashtags of the post, without `#` */
  hashtags?: string[];
  /** Links to the post's videos and pictures. They expire after a few days, so copy what you keep. */
  media?: string[];
  /** The cover image. The link expires too. */
  thumbnail?: string | null;
}

/** `data` of a TikTok item (`source: 'tiktok'`). */
export interface MonitorTikTokItemData extends MonitorSocialPostItemData {
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  /** Times the video was saved */
  saves?: number | null;
  duration_s?: number | null;
  /** Accounts the post mentions, without `@` */
  mentions?: string[];
}

/** `data` of a Threads item (`source: 'threads'`). */
export interface MonitorThreadsItemData extends MonitorItemData {
  likes?: number | null;
}

/** `data` of an Instagram item (`source: 'instagram'`), read from a watched account or hashtag. */
export interface MonitorInstagramItemData extends MonitorSocialPostItemData {
  likes?: number | null;
  comments?: number | null;
  /** Plays of a video or reel */
  views?: number | null;
  /** The post's media type as Instagram reports it */
  media_type?: string | null;
  /** Accounts the post mentions, without `@` */
  mentions?: string[];
}

/** `data` of a Facebook item (`source: 'facebook'`), a post of a watched page. */
export interface MonitorFacebookItemData extends MonitorSocialPostItemData {
  reactions?: number | null;
  comments?: number | null;
  shares?: number | null;
  /** Plays of a video or reel */
  views?: number | null;
}

/**
 * `data` of a Meta ad (`source: 'meta_ads'`). The item's `title` is the ad headline, `url` its Meta
 * Ad Library record and `published_at` when the ad started.
 */
export interface MonitorMetaAdsItemData extends MonitorItemData {
  /** The Facebook page that runs the ad */
  page?: string | null;
  /** Whether the ad is still running */
  active?: boolean | null;
  /** The call-to-action button text */
  cta?: string | null;
  /** The ad's landing page */
  link?: string | null;
  /** Where the ad runs, as Meta names the platforms */
  platforms?: string[];
  /** The first image or video cover of the ad */
  thumbnail?: string | null;
}

export interface MonitorItemList {
  /** Items, newest first */
  items: MonitorItem[];
  /** Pass as `cursor` for the next page; null on the last page */
  next_cursor?: string | null;
}

/** The most a monitor with these settings can cost. */
export interface MonitorEstimate {
  /** The most one run can cost */
  max_run_cost_usd: number;
  /** Runs in 30 days at this interval */
  runs_per_month: number;
  /** `max_run_cost_usd` x `runs_per_month` */
  max_monthly_cost_usd: number;
  /** The most each part of a run can cost, in USD: one key per source, `screening`, and `summary` with `summary: true` */
  breakdown: Record<string, number>;
}

export interface MonitorDeleted {
  monitor_id: string;
  deleted: true;
}

/** What your endpoint answered a test delivery. `delivered` means a 2xx. */
export interface MonitorWebhookTestResult {
  delivered: boolean;
  status_code?: number | null;
  error?: string | null;
  duration_ms: number;
}

export interface MonitorWebhookSecret {
  /** The new `whsec_...` secret. Deliveries from now on are signed with it. */
  webhook_secret: string;
}

/** The JSON body of a webhook delivery. Verify it with `verifyWebhookSignature` before you parse it. */
export interface MonitorWebhookEvent {
  /** The delivery ID, also sent as the `Desearch-Delivery` header */
  id: string;
  type: MonitorWebhookEventType;
  created_at: string;
  monitor: {
    monitor_id: string;
    name?: string | null;
    metadata: Record<string, string>;
  };
  /** The run; null for `monitor.test` */
  run: MonitorRun | null;
  items: MonitorItem[];
}

/** Options for `verifyWebhookSignature`. */
export interface VerifyWebhookSignatureOptions {
  /** Reject a signature whose timestamp is further than this from now. Default 300 (5 minutes). */
  toleranceSeconds?: number;
  /** The current Unix time in seconds. Default `Date.now() / 1000`. */
  now?: number;
}

// ============================================================================
// Error Response Types
// ============================================================================

export interface UnauthorizedResponse {
  detail: Record<string, string | number>;
}

export interface TooManyRequestsResponse {
  detail: Record<string, string | number>;
}

export interface InternalServerErrorResponse {
  detail: Record<string, string | number>;
}

export interface MovedPermanentlyResponse {
  detail: Record<string, string | number>;
}

export interface HTTPValidationError {
  detail?: ValidationError[];
}

export interface ValidationError {
  loc: (string | number)[];
  msg: string;
  type: string;
}
