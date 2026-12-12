# Insights Service — Dashboard statistics

The Insights service (`services/matching-service`) exposes the MVP dashboard
counters required by the frontend. Local counters come from the existing
Insights database. Properties, clients, search profile and visit counters come
from the respective services through HTTP APIs.

> Status: the endpoint and its local statistics are implemented and tested with
> mocked external HTTP calls. It has **not** been validated against live
> Properties, Clients or Activities services, because the Clients and
> Activities services do not exist in this repository yet.

## 1. Endpoint

```
GET /api/v1/dashboard/
```

- Authentication: `Authorization: Bearer <access token>` (RS256, issued by the
  Identity Service).
- The token must contain `user_id`, `role` and an `agency_id`. A token without
  an agency is rejected with `403`.
- The agency is taken **exclusively** from the validated token. There is no
  `agency_id` query parameter, body field or header that can override it.
- Every authenticated role (`agent`, `manager`, `admin`, `super_admin`) that
  carries an agency can read the dashboard; this follows the service default
  permission, which requires authentication only.
- No caching is implemented by the service.

### Status codes

| Code | Meaning |
| --- | --- |
| `200` | Dashboard returned. Individual external counters may be `null`. |
| `401` | Missing, invalid, expired or wrongly signed token. |
| `403` | Valid token without an agency context. |
| `503` | Local Insights statistics could not be computed (database failure). |

## 2. Response contract

```json
{
  "data": {
    "properties_count": 12,
    "clients_count": null,
    "search_profiles_count": null,
    "visits_count": null,
    "recommendations_count": 4,
    "active_recommendations_count": 3,
    "converted_recommendations_count": 1,
    "recommendations_by_compatibility_state": {
      "active": 3,
      "inactive": 1
    },
    "recommendations_by_commercial_status": {
      "new": 2,
      "contacted": 1,
      "interested": 0,
      "visit_scheduled": 1,
      "negotiation": 0
    }
  },
  "availability": {
    "properties": "available",
    "clients": "unavailable",
    "activities": "unavailable"
  },
  "errors": {
    "clients": "Clients service is unavailable.",
    "activities": "Activities service is unavailable."
  }
}
```

Rules:

- `0` means the source was queried successfully and has no records.
- `null` means the counter could not be retrieved. Only the four external
  counters can be `null`; the recommendation counters are always integers.
- `availability` is always present and always contains `properties`, `clients`
  and `activities`, each `available` or `unavailable`.
- `errors` only contains entries for unavailable services. It is `{}` when
  every source answered.
- A partial result is still HTTP `200`: the dashboard degrades per service
  instead of failing completely. The only total failure is a database failure
  while computing the local counters, which returns `503`.
- All field names are `snake_case`.

## 3. Counter meanings and sources

### Local counters (Insights database)

| Counter | Meaning | Source |
| --- | --- | --- |
| `recommendations_count` | Every recommendation of the agency. | `Recommendation` |
| `active_recommendations_count` | Recommendations with `compatibility_state = "active"`. | `Recommendation` |
| `converted_recommendations_count` | Recommendations with `is_converted = true`. | `Recommendation` |
| `recommendations_by_compatibility_state` | Count per compatibility state (`active`, `inactive`). | `Recommendation` |
| `recommendations_by_commercial_status` | Count per commercial status (`new`, `contacted`, `interested`, `visit_scheduled`, `negotiation`). | `Recommendation` |

Notes:

- Compatibility state and commercial status are counted exactly as the model
  defines them. No scoring or lifecycle rule is recomputed here.
- A converted recommendation is always `inactive` (database constraint), so it
  is never counted as active and remains separately visible through
  `converted_recommendations_count`.
- The model has no dedicated "awaiting agent action" field. Every
  `active` recommendation still requires agent follow-up, so
  `active_recommendations_count` is the counter the dashboard shows for that
  indicator. The commercial-status breakdown provides the finer detail.
- Breakdown objects always contain every status choice, with `0` for statuses
  that are unused. The keys are derived from the model choices.

### External counters

| Counter | Service | Endpoint (default) | Evidence |
| --- | --- | --- | --- |
| `properties_count` | Properties | `GET /api/v1/properties/` | Router in `services/property-service/properties/urls.py`; the list is agency-scoped by the JWT and is currently unpaginated. |
| `clients_count` | Clients | `GET /api/v1/clients/` | **Provisional.** `services/client-service` is an empty scaffold. |
| `search_profiles_count` | Clients | `GET /api/v1/search-profiles/` | **Provisional.** Path already used by the Phase 4 consumer; the Clients service is not implemented. |
| `visits_count` | Activities | `GET /api/v1/visits/` | **Provisional.** `services/visit-service` is an empty scaffold. |

All paths are configurable (see §5) so they can be corrected without changing
code. The Properties count uses the JSON array length; if the Properties API
adds DRF pagination, the `count` field is used automatically.

Clients and Activities are grouped for `availability`:

- `clients` is `available` only when both the clients and the search profile
  calls succeed. If either fails, both `clients_count` and
  `search_profiles_count` are `null`.
- `activities` covers `visits_count`.

Requests reuse the Phase 4 HTTP transport (3-second default timeout, DRF
pagination handling, response validation, error classification) and the Phase 4
Bearer authentication adapter. The authenticated agency is passed to the
adapter so a future per-agency Identity token can be issued.

## 4. Authentication of outgoing calls

Outgoing calls send `Authorization: Bearer <token>` from the Phase 4 adapter
(`matching/integration/auth.py`):

- `INSIGHTS_SERVICE_AUTH_TOKEN` — a pre-issued token, or
- an injected callable provider (tests, future Identity client credentials).

There is no unauthenticated fallback. If no credential is configured, each
external counter is reported as unavailable; the local counters are still
returned.

**Known limitation (unchanged from Phase 4):** the Identity Service does not
provide a service-to-service token endpoint, and it signs tokens with HS256
while the Matching Service verifies RS256. The Properties Service validates
HS256 tokens with `token_type == "access"`. Until Identity and the service
owners agree, the injected token must be a valid Identity access token for the
agency being queried. A single static token can only represent one agency, so
per-agency token issuance is required before the dashboard is used for
multiple agencies in production.

## 5. Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PROPERTIES_SERVICE_URL` | `http://localhost:8002` | Properties API base URL |
| `CLIENTS_SERVICE_URL` | `http://localhost:8003` | Clients API base URL |
| `ACTIVITIES_SERVICE_URL` | `http://localhost:8005` | Activities/visits API base URL |
| `SERVICE_HTTP_TIMEOUT` | `3` | HTTP timeout in seconds |
| `INSIGHTS_SERVICE_AUTH_TOKEN` | empty | Bearer token for outgoing calls |
| `PROPERTIES_COUNT_PATH` | `/api/v1/properties/` | Properties list/count path |
| `CLIENTS_COUNT_PATH` | `/api/v1/clients/` | Clients list/count path (provisional) |
| `CLIENTS_SEARCH_PROFILES_COUNT_PATH` | `/api/v1/search-profiles/` | Search profile list/count path (provisional) |
| `ACTIVITIES_VISITS_COUNT_PATH` | `/api/v1/visits/` | Visits list/count path (provisional) |

No Consul integration is implemented. Service discovery is not available in
this repository, so the base URLs remain environment configuration.

## 6. How the frontend should consume the response

1. Read `availability` first.
2. Show a counter only when the related entry is `available`; treat `null` as
   "not available right now", never as `0`.
3. When `availability.<service>` is `unavailable`, show the message from
   `errors.<service>` (or a generic fallback) next to the affected cards and
   keep the rest of the dashboard visible.
4. `data` recommendation counters are always safe to display.
5. Do not retry aggressively on `503`; it indicates a local database problem.

## 7. Limitations

- No date ranges, historical charts or trends: this is an MVP counter endpoint.
- The Properties list is unpaginated today, so counting transfers the whole
  agency property list. A dedicated count endpoint would be preferable later.
- Clients and Activities counts are provisional and will be `unavailable` until
  those services and their endpoints exist.
- Counts are point-in-time and not transactional across services.
- No Redis, Celery, caching or additional infrastructure is used.

## 8. Code map

| File | Responsibility |
| --- | --- |
| `matching/integration/dashboard_clients.py` | External count adapters and count extraction |
| `matching/services/dashboard_service.py` | Local statistics and per-service degradation |
| `matching/serializers/dashboard.py` | Response serializers |
| `matching/views.py` (`DashboardView`) | Authenticated, agency-scoped endpoint |
| `matching/urls.py` | `dashboard/` route |
| `matching/integration/factory.py` (`build_dashboard_service`) | Settings-driven composition |
| `matching/tests_dashboard_service.py` | Counter and degradation tests |
| `matching/tests_dashboard_api.py` | Authentication, isolation and API contract tests |

## 9. Tests

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py test matching --noinput
```

External HTTP calls are mocked. RabbitMQ and the other services are not
required.
