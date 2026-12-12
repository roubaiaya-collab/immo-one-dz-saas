# Insights Service — RabbitMQ and external API integration

The Insights service is the matching/recommendation service in this repository
(`services/matching-service`). This document covers the Phase 4 event
integration. It has been tested with mocked RabbitMQ and mocked HTTP APIs;
it has **not** been run end-to-end against the real Properties, Clients or
Identity services.

## 1. Event contracts

### Incoming — `property.created` / `property.updated`

```json
{
  "event_id": "uuid",
  "event_type": "property.created",
  "agency_id": "uuid",
  "property_id": "uuid",
  "occurred_at": "2026-12-12T15:00:00Z"
}
```

Validation rules:

- `event_id`, `agency_id` and `property_id` are required UUIDs.
- `event_type` (or the legacy alias `event`) is required.
- Only `property.created` and `property.updated` are handled.
- `occurred_at` is optional but, when present, must be ISO 8601.
- Messages contain identifiers only; no business object is read from the
  message body. The property is always fetched from the Properties API.

The Properties service that already exists in this repository publishes the
same payload but uses `"event"` instead of `"event_type"`, so both keys are
accepted. The provisional `event_type` key wins when both are present.

### Outgoing — `recommendation.created`

```json
{
  "event_id": "uuid",
  "event_type": "recommendation.created",
  "agency_id": "uuid",
  "recommendation_id": "uuid",
  "client_id": "uuid",
  "property_id": "uuid",
  "occurred_at": "2026-12-12T15:00:00Z"
}
```

An event is published only when a **new active** recommendation was created
during this event. Inactive records that the existing engine stores for
ineligible properties are not published. Recalculated recommendations are
never published again.

## 2. RabbitMQ topology

| Setting | Default |
| --- | --- |
| Exchange | `immo.events` (topic, durable, declared by both publisher and consumer) |
| Insights queue | `insights.property-events` (durable) |
| Bindings | `property.created`, `property.updated` |
| Publisher routing key | `recommendation.created` |
| Message persistence | `delivery_mode=2`, `content_type=application/json`, `message_id=event_id` |

The publisher uses broker confirms. The consumer uses manual acknowledgements
and `prefetch_count=1` by default.

## 3. Configuration

All values are read from environment variables through Django settings.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PROPERTIES_SERVICE_URL` | `http://localhost:8002` | Properties API base URL |
| `CLIENTS_SERVICE_URL` | `http://localhost:8003` | Clients API base URL |
| `SERVICE_HTTP_TIMEOUT` | `3` | HTTP timeout in seconds |
| `INSIGHTS_SERVICE_AUTH_TOKEN` | empty | Bearer token for outgoing calls (required) |
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672/%2F` | Broker URL |
| `RABBITMQ_EXCHANGE` | `immo.events` | Topic exchange |
| `INSIGHTS_PROPERTY_EVENTS_QUEUE` | `insights.property-events` | Durable queue |
| `INSIGHTS_PROPERTY_EVENT_ROUTING_KEYS` | `property.created,property.updated` | Comma-separated bindings |
| `INSIGHTS_RECOMMENDATION_ROUTING_KEY` | `recommendation.created` | Outgoing routing key |
| `INSIGHTS_EVENT_MAX_RETRIES` | `3` | Retry limit for transient failures |
| `INSIGHTS_CONSUMER_PREFETCH_COUNT` | `1` | Consumer prefetch |
| `INSIGHTS_RECONNECT_DELAY_SECONDS` | `5` | Delay between consumer reconnects |
| `INSIGHTS_CONSUMER_SOCKET_TIMEOUT` | `10` | Consumer socket timeout |

Consul is not configured in this repository yet. Base URLs are configured
directly and isolated in the API clients; a future Consul resolver only needs
to populate `PROPERTIES_SERVICE_URL` / `CLIENTS_SERVICE_URL` (or return the
same values from a discovery helper) without changing matching logic.

## 4. External API assumptions

### Properties

`GET /api/v1/properties/{property_id}/`

The client normalizes the response before matching:

| Matching field | Source |
| --- | --- |
| `id` | `id`, verified against the event `property_id` |
| `agency_id` | `agency_id`, verified against the event agency |
| `price`, `surface`, `bedrooms` | same names |
| `property_type` | `property_type` |
| `municipality` | `municipality`, else `city` |
| `region` | `region`, else `zone` |
| `features` | `features` mapping, else `amenities` list |
| `published` / `available` | explicit booleans, else derived from `status` |

Status mapping: `available` → published and available; `reserved` /
`negotiating` → published but not available; `sold` / `rented` / `archived` →
neither. The property must expose `agency_id`; otherwise the event fails
permanently and is not processed, because agency isolation cannot be verified.

### Clients

`GET /api/v1/search-profiles/`

Expected DRF pagination: `count`, `next`, `previous`, `results`. The client
follows `next` links, but refuses links outside the configured base origin.
Each profile is normalized as:

| Field | Source |
| --- | --- |
| `id` | `id` |
| `client_id` | `client_id` |
| active | `is_active`, else `active`, else `status == "active"` |
| criteria | `criteria`, `profile`, `matching_criteria`, or the six criteria keys at top level |

Profiles without an explicit active marker are ignored. If a profile exposes
`agency_id`, it must match the event agency; foreign profiles are discarded.
Agency scoping is still expected to be enforced by the Clients API through the
JWT.

## 5. Authentication requirements

Outgoing calls use `Authorization: Bearer <token>`. The token source is an
adapter (`matching/integration/auth.py`):

- `StaticTokenAuthProvider` — token from `INSIGHTS_SERVICE_AUTH_TOKEN`.
- `CallableTokenAuthProvider` — callable `(agency_id) -> token`, used by tests
  and available for a future Identity client-credentials integration.
- `UnconfiguredAuthProvider` — fails loudly. There is no unauthenticated
  fallback.

**Missing integration with Identity:** Identity does not yet expose a
service-to-service token issuance endpoint. No endpoint has been invented.
Identity must provide either:

1. a client-credentials/service-token flow for machine clients, ideally with a
   way to request a token scoped to a specific `agency_id`, or
2. a documented token-injection mechanism for the deployment environment.

The current Identity implementation signs access tokens with HS256 and a
shared secret, while the Matching Service verifies RS256 public-key tokens for
incoming requests. Identity and the service owners must align on one signing
scheme before production use. This integration only transports whatever token
the adapter returns; it does not verify or mint tokens itself.

## 6. Processing flow

1. Validate the event (`contracts.parse_property_event`).
2. Claim `event_id` in `ProcessedEvent` inside a transaction.
3. Fetch the property through the Properties API.
4. Verify the property belongs to the event agency and matches the event ID.
5. Fetch active search profiles through the Clients API (agency-scoped).
6. Deduplicate profiles by `client_id`, skip foreign-agency profiles.
7. Call the existing `run_matching_for_client` for each profile and property.
8. For every newly created **active** recommendation, publish
   `recommendation.created`.
9. Mark `ProcessedEvent` as `succeeded` and commit.
10. Acknowledge the RabbitMQ message only after `process()` returns.

### Idempotency and failure handling

- `ProcessedEvent.event_id` is unique. Duplicates are acknowledged without
  repeating work; `failed` events are also treated as terminal.
- Permanent failures (invalid payload, unknown event type, property not found,
  agency mismatch, invalid Response data, missing scoring configuration) are
  recorded as `failed` and acknowledged, so they cannot loop forever.
- Transient failures (HTTP 5xx/timeouts/connection errors, publisher failure,
  unexpected code error) are retried by republishing the original body with an
  `x-insights-retry-count` header, up to `INSIGHTS_EVENT_MAX_RETRIES`. After
  the limit, the event is recorded as `failed` and acknowledged.
- Malformed JSON is rejected with `basic_nack(requeue=False)`.
- Failed processing is never marked as `succeeded`.

### Why there is no outbox table

Publishing happens inside the same database transaction as the recommendation
writes. If publishing fails, the transaction rolls back, so recommendations
and the event claim are not committed and the message is retried. This avoids
losing events without adding a table, migration or relay process. The
trade-off is a small window: a commit failure after a successful publish can
emit an event for a rolled-back recommendation. Consumers should deduplicate
by `recommendation_id` or by `(agency_id, client_id, property_id)`. If strict
exactly-once publishing is required, add a transactional outbox plus a relay.

## 7. Running the consumer

From `services/matching-service`:

```powershell
.\venv\Scripts\python.exe manage.py consume_property_events
```

The consumer is a standalone process and does not start the HTTP server. It
reconnects automatically on broker failures. Use `--max-messages N` for a
bounded smoke run.

## 8. Running the tests

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py test matching
```

RabbitMQ and the other services are not required; all network calls are
mocked.

## 9. Known limitations and adaptation points

- **Clients Service**: `services/client-service` is currently empty. The
  endpoint, payload shape and active flag are provisional. Adapt
  `search_profiles.py` only.
- **Properties Service**: field mapping (`city` → municipality, `zone` →
  region) and status mapping are assumptions. Adapt `properties.py` only.
- **Event field name**: Properties publishes `event`; the provisional contract
  says `event_type`. Both are accepted.
- **Identity**: no service-token endpoint, and HS256 vs RS256 mismatch as
  described above.
- **Consul/Traefik**: no Consul configuration exists in the repository; direct
  base URLs are used.
- **Retry queue**: retries reuse the same queue and exchange with a header
  counter; no dead-letter exchange is configured.
- **Publishing atomicity**: at-least-once with a documented duplicate window;
  no outbox table.
- **Ineligible properties**: the existing engine still persists inactive
  recommendation records for ineligible properties (Phase 1 behavior). They
  are not published as `recommendation.created`.
- **Agency-scoped service tokens**: a single static token may not be valid for
  every agency. The adapter interface accepts `agency_id` so Identity can
  issue per-agency tokens later.

## 10. Code map

| File | Responsibility |
| --- | --- |
| `matching/integration/contracts.py` | Incoming event validation |
| `matching/integration/auth.py` | Outgoing auth adapter |
| `matching/integration/http.py` | JSON HTTP client, errors, pagination |
| `matching/integration/properties.py` | Properties API adapter/normalizer |
| `matching/integration/search_profiles.py` | Clients API adapter/normalizer |
| `matching/integration/publisher.py` | `recommendation.created` publisher |
| `matching/integration/processor.py` | Idempotent workflow |
| `matching/integration/consumer.py` | RabbitMQ consumer, ack/retry |
| `matching/integration/factory.py` | Settings-driven composition |
| `matching/management/commands/consume_property_events.py` | CLI entry point |
