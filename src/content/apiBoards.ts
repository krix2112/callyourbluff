import type { TaskDifficulty } from '../systems/Scoring';

export interface ApiWirePair {
  endpoint: string;
  target: string;
  mismatchLog: string;
}

export interface ApiBoard {
  id: string;
  title: string;
  difficulty: TaskDifficulty;
  pairs: readonly ApiWirePair[];
}

export const API_BOARDS: readonly ApiBoard[] = [
  {
    id: 'api-1', title: 'Lost & Found Core', difficulty: 'easy',
    pairs: [
      { endpoint: 'POST /items/photo', target: 'ImageBucket', mismatchLog: '500: Binary blob rejected by SQL row' },
      { endpoint: 'GET /items/search', target: 'SearchFeedUI', mismatchLog: '400: Feed expected JSON list' },
      { endpoint: 'PATCH /items/:id/claim', target: 'ClaimsTable', mismatchLog: '404: Claim state unpersisted' },
    ],
  },
  {
    id: 'api-2', title: 'Crop Alert Flow', difficulty: 'easy',
    pairs: [
      { endpoint: 'GET /mandi/prices', target: 'PriceTickerUI', mismatchLog: '422: Ticker got empty schema' },
      { endpoint: 'POST /alerts/sms', target: 'SmsGateway', mismatchLog: '502: Gateway missing phone payload' },
      { endpoint: 'PUT /farms/prefs', target: 'FarmersTable', mismatchLog: '403: Preferences write misrouted' },
    ],
  },
  {
    id: 'api-3', title: 'Study Room Service', difficulty: 'medium',
    pairs: [
      { endpoint: 'POST /rooms/join', target: 'PresenceWS', mismatchLog: '426: Upgrade required for socket' },
      { endpoint: 'GET /rooms/noise', target: 'HeatMapUI', mismatchLog: '400: Decibel array mismatch' },
      { endpoint: 'DELETE /rooms/leave', target: 'SessionsTable', mismatchLog: '409: Ghost seat leaked' },
      { endpoint: 'POST /timer/sync', target: 'PomodoroWidget', mismatchLog: '408: Clock skew detected' },
    ],
  },
  {
    id: 'api-4', title: 'Laundry Scheduler', difficulty: 'easy',
    pairs: [
      { endpoint: 'GET /machines', target: 'SlotGridUI', mismatchLog: '500: Status cards undefined' },
      { endpoint: 'POST /slots/reserve', target: 'BookingsTable', mismatchLog: '409: Double-booked washer!' },
      { endpoint: 'POST /push/done', target: 'NotifyWorker', mismatchLog: '503: Alert queue unreachable' },
    ],
  },
  {
    id: 'api-5', title: 'Transit Live Map', difficulty: 'medium',
    pairs: [
      { endpoint: 'POST /rider/tapin', target: 'CrowdTable', mismatchLog: '422: Missing routeId' },
      { endpoint: 'GET /routes/eta', target: 'MapOverlayUI', mismatchLog: '400: Polygon coords invalid' },
      { endpoint: 'GET /stops/nearby', target: 'GeoIndex', mismatchLog: '500: Full table scan timeout' },
      { endpoint: 'WS /bus/stream', target: 'LivePinLayer', mismatchLog: '426: Wrong transport protocol' },
    ],
  },
  {
    id: 'api-6', title: 'Pantry Scanner', difficulty: 'medium',
    pairs: [
      { endpoint: 'POST /receipt/ocr', target: 'VisionQueue', mismatchLog: '413: Sync timeout on image' },
      { endpoint: 'GET /fridge/expiring', target: 'AlertBannerUI', mismatchLog: '400: Date format mismatch' },
      { endpoint: 'GET /recipes/match', target: 'MealCardsUI', mismatchLog: '404: Ingredients key missing' },
      { endpoint: 'PATCH /item/used', target: 'InventoryTable', mismatchLog: '409: Stale stock count' },
    ],
  },
  {
    id: 'api-7', title: 'Clinic Token Ops', difficulty: 'hard',
    pairs: [
      { endpoint: 'POST /tokens/issue', target: 'QueueTable', mismatchLog: '409: Duplicate ticket #42' },
      { endpoint: 'GET /tokens/eta', target: 'WaitBoardUI', mismatchLog: '422: ETA missing doctor slot' },
      { endpoint: 'POST /sms/called', target: 'SmsGateway', mismatchLog: '502: Patient never notified' },
      { endpoint: 'PATCH /doctor/shift', target: 'ScheduleCache', mismatchLog: '500: Cache invalidation miss' },
      { endpoint: 'GET /audit/export', target: 'ReportBucket', mismatchLog: '403: CSV bucket policy denied' },
    ],
  },
  {
    id: 'api-8', title: 'Flood Pin Pipeline', difficulty: 'hard',
    pairs: [
      { endpoint: 'POST /pins/report', target: 'PinsTable', mismatchLog: '422: Invalid lat/lng pair' },
      { endpoint: 'POST /pins/photo', target: 'ImageBucket', mismatchLog: '415: Bad MIME type' },
      { endpoint: 'GET /routes/safe', target: 'NavMapUI', mismatchLog: '500: Reroute graph null' },
      { endpoint: 'POST /alerts/city', target: 'BroadcastQueue', mismatchLog: '503: Fanout stalled' },
      { endpoint: 'PATCH /pins/verify', target: 'ModerationUI', mismatchLog: '403: Missing mod scope' },
    ],
  },
  {
    id: 'api-9', title: 'Textbook Exchange', difficulty: 'easy',
    pairs: [
      { endpoint: 'POST /books/list', target: 'ListingsTable', mismatchLog: '400: Missing ISBN field' },
      { endpoint: 'GET /books/filter', target: 'CatalogUI', mismatchLog: '422: Query param mismatch' },
      { endpoint: 'POST /chat/offer', target: 'MessagesWS', mismatchLog: '426: HTTP fallback dropped' },
    ],
  },
  {
    id: 'api-10', title: 'Scholarship API', difficulty: 'medium',
    pairs: [
      { endpoint: 'GET /grants/match', target: 'MatchListUI', mismatchLog: '400: Profile band null' },
      { endpoint: 'POST /docs/upload', target: 'VaultBucket', mismatchLog: '413: File stream refused' },
      { endpoint: 'GET /deadlines/ics', target: 'CalendarExport', mismatchLog: '415: Expected text/calendar' },
      { endpoint: 'PATCH /checklist/ok', target: 'ProgressTable', mismatchLog: '404: Row ID missing' },
    ],
  },
];
