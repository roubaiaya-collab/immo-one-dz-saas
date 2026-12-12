# Matching Service — Database Design

## 1. Document Information

| Field         | Value                      |
| ------------- | -------------------------- |
| Project       | IMMO ONE DZ                |
| Service       | Matching Service           |
| Document Type | Technical Database Design  |
| Database      | PostgreSQL                 |
| Version       | 1.0                        |
| Status        | Draft for Technical Review |

## 2. Purpose

This document defines the database structure required by the Matching Service.

It describes:

- The tables owned by the Matching Service.
- Their main fields and data types.
- Relationships between tables.
- Primary constraints and indexes.
- Data ownership boundaries.

The objective is to provide a clear database design that can be implemented during V1 development.

## 3. Database Design Principles

### 3.1. Data Ownership

The Matching Service owns:

- Recommendations.
- Recommendation history.
- Property exclusions.
- Rejection reasons managed by the platform or agencies.
- Scoring configurations and their versions.
- Event processing records.

The Matching Service does not own client or property information.

Client information belongs to the Clients Service, while property information belongs to the Properties Service.

### 3.2. External References

The Matching database stores the identifiers of clients and properties:

- `client_id`
- `property_id`
- `agency_id`

These identifiers are references to data owned by other services.

The Matching Service must retrieve the necessary client and property information through their REST APIs.

It must not create foreign keys to tables belonging to other microservices.

### 3.3. Multi-Tenancy

Every agency-specific record must contain an `agency_id`.

All database queries involving agency data must be scoped to the agency identified by the authenticated user's JWT.

The platform-level scoring configuration is global and is not associated with an individual agency.

### 3.4. Identifiers

Use UUID identifiers for records managed by the Matching Service.

External identifiers must use the same identifier format as the corresponding source services.

---

## 4. Database Tables

### 4.1. Recommendation

**Purpose:** Stores the matching result between one client and one property.

| Field                    | Type         | Constraints             | Description                                     |
| ------------------------ | ------------ | ----------------------- | ----------------------------------------------- |
| id                       | UUID         | Primary Key             | Recommendation identifier                       |
| agency_id                | UUID         | NOT NULL, indexed       | Owning agency                                   |
| client_id                | UUID         | NOT NULL                | Client identifier from Clients Service          |
| property_id              | UUID         | NOT NULL                | Property identifier from Properties Service     |
| score                    | DECIMAL(5,2) | NULL, 0–100             | Compatibility score                             |
| compatibility_state      | VARCHAR(20)  | NOT NULL                | `active` or `inactive`                          |
| commercial_status        | VARCHAR(30)  | NOT NULL, default `new` | Commercial follow-up status                     |
| scoring_configuration_id | UUID         | Foreign Key, nullable   | Configuration version used for calculation      |
| inactive_reason          | VARCHAR(50)  | NULL                    | Reason why the recommendation is inactive       |
| is_converted             | BOOLEAN      | NOT NULL, default false | Indicates whether the pair was converted        |
| converted_at             | TIMESTAMPZ   | NULL                    | Conversion date                                 |
| converted_by_user_id     | UUID         | NULL                    | User who marked the recommendation as converted |
| last_calculated_at       | TIMESTAMPZ   | NULL                    | Last calculation date                           |
| created_at               | TIMESTAMPZ   | NOT NULL                | Creation date                                   |
| updated_at               | TIMESTAMPZ   | NOT NULL                | Last update date                                |

**Allowed commercial statuses:**

- `new`
- `contacted`
- `interested`
- `visit_scheduled`
- `negotiation`

`converted` is not a commercial status. It is managed separately through `is_converted`.

- These values must be validated at both the application level (Django model and API serializers) and the database level (database constraint).

**Allowed inactive reasons:**

- `property_ineligible`: The property is no longer published or available.
- `score_below_threshold`: The compatibility score is below 50.
- `required_criteria_failed`: A required criterion is no longer satisfied.
- `client_inactive`: The client has been deactivated.
- `client_deleted`: The client has been permanently deleted.
- `property_rejected`: The property has been rejected for this client.
- `converted`: The recommendation has been converted.
- `insufficient_data`: No scoring category can be evaluated.

**Important rules:**

- Every new recommendation starts with `commercial_status = new`.
- Recalculating a score does not change the commercial status.
- Deactivating a recommendation does not automatically reset its commercial status.
- Cancelling an exclusion resets the commercial status to `new`.
- A converted recommendation cannot be automatically reactivated.
- A recommendation with no evaluable scoring category must not be active and must have a NULL score.

**Constraints:**

- Unique combination of `(agency_id, client_id, property_id)`.
- Score must be NULL or between 0 and 100.
- `compatibility_state` must be `active` or `inactive`.
- `commercial_status` must belong to the five allowed values.
- An active recommendation must have a valid score of at least 50.
- A converted recommendation must be inactive.

### 4.2. RecommendationHistory

**Purpose:** Preserves the history of important actions and changes made to a recommendation.

| Field                        | Type        | Constraints           | Description                          |
| ---------------------------- | ----------- | --------------------- | ------------------------------------ |
| id                           | UUID        | Primary Key           | History record identifier            |
| recommendation_id            | UUID        | Foreign Key, NOT NULL | Related recommendation               |
| event_type                   | VARCHAR(50) | NOT NULL              | Type of action                       |
| previous_compatibility_state | VARCHAR(20) | NULL                  | Previous compatibility state         |
| new_compatibility_state      | VARCHAR(20) | NULL                  | New compatibility state              |
| previous_commercial_status   | VARCHAR(30) | NULL                  | Previous commercial status           |
| new_commercial_status        | VARCHAR(30) | NULL                  | New commercial status                |
| actor_type                   | VARCHAR(20) | NOT NULL              | `user`, `platform_admin` or `system` |
| actor_id                     | UUID        | NULL                  | Identifier of the actor              |
| reason_code                  | VARCHAR(50) | NULL                  | Reason associated with the action    |
| comment                      | TEXT        | NULL                  | Optional explanation                 |
| metadata                     | JSONB       | NULL                  | Additional relevant information      |
| created_at                   | TIMESTAMPZ  | NOT NULL              | Action date                          |

Examples of recorded actions:

- Recommendation created.
- Recommendation activated or deactivated.
- Commercial status changed.
- Recommendation converted.
- Conversion corrected.
- Exclusion cancelled.
- Recommendation recalculated.

**Rules:**

- History records must not be overwritten.
- History must be preserved even when a recommendation becomes inactive.
- Actor identifiers refer to users managed by the Identity Service. No cross-service foreign key is created.

### 4.3. PropertyExclusion

**Purpose:** Stores the rejection of a property for a specific client.

An exclusion prevents the same client-property pair from being recommended again until the exclusion is cancelled.

| Field                 | Type         | Constraints           | Description                      |
| --------------------- | ------------ | --------------------- | -------------------------------- |
| id                    | UUID         | Primary Key           | Exclusion identifier             |
| agency_id             | UUID         | NOT NULL, indexed     | Owning agency                    |
| client_id             | UUID         | NOT NULL              | Client identifier                |
| property_id           | UUID         | NOT NULL              | Property identifier              |
| reason_id             | UUID         | Foreign Key, NOT NULL | Selected rejection reason        |
| reason_label_snapshot | VARCHAR(255) | NOT NULL              | Reason label at rejection time   |
| comment               | TEXT         | NULL                  | Optional agent comment           |
| excluded_by_user_id   | UUID         | NOT NULL              | User who created the exclusion   |
| excluded_at           | TIMESTAMPZ   | NOT NULL              | Exclusion date                   |
| status                | VARCHAR(20)  | NOT NULL              | `active` or `cancelled`          |
| cancelled_by_user_id  | UUID         | NULL                  | User who cancelled the exclusion |
| cancelled_at          | TIMESTAMPZ   | NULL                  | Cancellation date                |

**Rules:**

- An active exclusion blocks recommendation activation for the corresponding pair.
- The same pair may have several historical exclusions.
- Only one active exclusion may exist for the same agency, client and property.
- Cancelling an exclusion must preserve its historical record.
- The responsible agent or agency manager may cancel an exclusion.
- Cancelling an exclusion triggers recalculation.

The `reason_label_snapshot` preserves the original reason even if the corresponding rejection reason is later renamed or deactivated.

### 4.4. RejectionReason

**Purpose:** Stores the available reasons agents can select when rejecting a property.

| Field              | Type         | Constraints             | Description                         |
| ------------------ | ------------ | ----------------------- | ----------------------------------- |
| id                 | UUID         | Primary Key             | Reason identifier                   |
| agency_id          | UUID         | NULL for system reasons | Owning agency for custom reasons    |
| code               | VARCHAR(50)  | NOT NULL                | Unique reason code within its scope |
| label              | VARCHAR(255) | NOT NULL                | Displayed reason                    |
| is_active          | BOOLEAN      | NOT NULL, default true  | Whether the reason can be selected  |
| created_by_user_id | UUID         | NULL                    | Creator of a custom reason          |
| created_at         | TIMESTAMPZ   | NOT NULL                | Creation date                       |

**Rules:**

- System reasons have `agency_id = NULL`.
- Custom reasons belong to one agency.
- Agencies cannot delete system reasons.
- Agencies cannot use another agency's custom reasons.
- Reasons referenced by historical exclusions must not be physically deleted.
- Deactivated reasons remain available for historical consultation but cannot be selected for new exclusions.

### 4.5. ScoringConfiguration

**Purpose:** Stores each version of the global scoring configuration.

| Field               | Type       | Constraints             | Description                            |
| ------------------- | ---------- | ----------------------- | -------------------------------------- |
| id                  | UUID       | Primary Key             | Configuration identifier               |
| version             | INTEGER    | NOT NULL, UNIQUE        | Configuration version                  |
| is_active           | BOOLEAN    | NOT NULL, default false | Indicates the currently active version |
| created_by_admin_id | UUID       | NOT NULL                | Platform administrator who created it  |
| created_at          | TIMESTAMPZ | NOT NULL                | Creation date                          |

**Rules:**

- Only the Platform Administrator can create a new configuration.
- Configurations are global and shared by all agencies.
- Previous versions must be preserved.
- Existing configurations must not be overwritten.
- Only one configuration may be active at a time.
- Creating and activating a new version triggers a global recalculation.

### 4.6. ScoringConfigurationWeight

**Purpose:** Stores the weight assigned to each scoring category for a configuration version.

| Field                    | Type         | Constraints           | Description              |
| ------------------------ | ------------ | --------------------- | ------------------------ |
| id                       | UUID         | Primary Key           | Weight record identifier |
| scoring_configuration_id | UUID         | Foreign Key, NOT NULL | Related configuration    |
| category                 | VARCHAR(30)  | NOT NULL              | Scoring category         |
| weight                   | DECIMAL(5,2) | NOT NULL              | Category weight          |

**Allowed categories and initial V1 weights:**

| Category              | Initial Weight |
| --------------------- | -------------: |
| Budget                |             25 |
| Location              |             25 |
| Property Type         |             15 |
| Surface               |             15 |
| Bedrooms              |             10 |
| Other Characteristics |             10 |
| **Total**             |        **100** |

**Constraints:**

- A configuration must contain exactly one weight for each of the six categories.
- A category must not appear twice in the same configuration.
- Each weight must be between 0 and 100.
- The sum of all six weights must equal 100.
- Weights cannot be modified after their configuration version has been created.

The total weight must be validated by the application when creating a configuration.

### 4.7. ProcessedEvent

**Purpose:** Prevents the Matching Service from processing the same incoming event more than once.

| Field         | Type         | Constraints      | Description                             |
| ------------- | ------------ | ---------------- | --------------------------------------- |
| id            | UUID         | Primary Key      | Record identifier                       |
| event_id      | UUID         | NOT NULL, UNIQUE | Unique identifier of the received event |
| event_type    | VARCHAR(100) | NOT NULL         | Event name                              |
| status        | VARCHAR(20)  | NOT NULL         | `processing`, `succeeded` or `failed`   |
| received_at   | TIMESTAMPZ   | NOT NULL         | Event reception date                    |
| processed_at  | TIMESTAMPZ   | NULL             | Successful processing date              |
| error_message | TEXT         | NULL             | Error details if event processing fails |

**Rules:**

- Each incoming event must have a unique `event_id`.
- An event already successfully processed must not be processed again.
- Failed events may be retried.
- The event consumer must update the processing status according to the result.

- When event processing fails, the error details must be stored in `error_message`.
- When an event is successfully processed, `error_message` must be NULL.

---

## 5. Relationships Between Tables

The main internal relationships are:

| Relationship                                      | Type        |
| ------------------------------------------------- | ----------- |
| Recommendation → RecommendationHistory            | One-to-Many |
| ScoringConfiguration → Recommendation             | One-to-Many |
| ScoringConfiguration → ScoringConfigurationWeight | One-to-Many |
| RejectionReason → PropertyExclusion               | One-to-Many |

The following references are external and do not create database foreign keys:

- `Recommendation.client_id` → Clients Service
- `Recommendation.property_id` → Properties Service
- `agency_id` → Agency information managed outside Matching Service
- `actor_id` and user identifiers → Identity Service

## 6. Database Constraints and Indexes

The following constraints and indexes are required for V1.

| Table                      | Constraint or Index                                                                   | Purpose                                       |
| -------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------- |
| Recommendation             | Unique `(agency_id, client_id, property_id)`                                          | One persistent recommendation record per pair |
| Recommendation             | Index `(agency_id, client_id)`                                                        | Retrieve recommendations for a client         |
| Recommendation             | Index `(agency_id, property_id)`                                                      | Retrieve recommendations for a property       |
| Recommendation             | Index `(agency_id, compatibility_state)`                                              | Filter active and inactive recommendations    |
| RecommendationHistory      | Index `(recommendation_id, created_at)`                                               | Retrieve recommendation history               |
| PropertyExclusion          | Partial unique index on `(agency_id, client_id, property_id)` where status = `active` | Prevent duplicate active exclusions           |
| PropertyExclusion          | Index `(agency_id, client_id)`                                                        | Retrieve exclusions for a client              |
| ProcessedEvent             | Unique `event_id`                                                                     | Prevent duplicate event processing            |
| ScoringConfiguration       | Unique `version`                                                                      | Preserve unique configuration versions        |
| ScoringConfiguration       | Partial unique index for `is_active = true`                                           | Ensure one active configuration               |
| ScoringConfigurationWeight | Unique `(scoring_configuration_id, category)`                                         | One weight per category and version           |

All agency-specific queries must apply tenant filtering, independently of these indexes.

## 7. Important Data Handling Rules

### 7.1. Missing Scoring Information

If a scoring category cannot be evaluated, its weight is excluded from the denominator and the remaining weights are normalized.

If no category can be evaluated:

- No compatibility score is calculated.
- No active recommendation is created.
- An existing recommendation must remain inactive.
- The pair can be evaluated again when relevant information becomes available.

### 7.2. Recommendation History

Recommendation records are retained to preserve the history of the client-property relationship.

Deactivating a recommendation must not delete it.

### 7.3. Converted Recommendations

When a recommendation is converted:

- `is_converted` becomes `true`.
- The conversion date and actor are stored.
- The recommendation becomes inactive.
- The action is recorded in RecommendationHistory.

If a manager corrects an erroneous conversion:

- `is_converted` becomes `false`.
- The current conversion fields are cleared.
- The correction is recorded in RecommendationHistory.
- The original conversion remains available in history.

### 7.4. Personal Data

The Matching Service must not duplicate unnecessary personal information from the Clients Service.

Client and property information must be retrieved from their respective owning services.

Business history is retained according to the platform's retention rules and applicable legal requirements.

---

## 8. Initial Database Implementation Scope

The V1 database implementation includes:

1. Recommendation
2. RecommendationHistory
3. PropertyExclusion
4. RejectionReason
5. ScoringConfiguration
6. ScoringConfigurationWeight
7. ProcessedEvent

The design intentionally avoids storing full client or property records, duplicating data from other services, or introducing unnecessary database structures.

## 9. Related Documents

- `docs/developement/matching-service-specification.md`
- `docs/developement/matching-business-rules.md`
- `docs/developement/matching-use-cases.md`
