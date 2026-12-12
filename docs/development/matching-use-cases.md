# Matching Service — Use Cases

## 1. Document Information

| Field    | Value              |
| -------- | ------------------ |
| Project  | IMMO ONE DZ        |
| Service  | Matching Service   |
| Document | Matching Use Cases |
| Version  | 1.0                |
| Status   | Draft for Review   |

## 2. Purpose of This Document

This document describes how users and system components interact with the Matching Service.

It defines the main use cases, their actors, preconditions, normal flows, alternative flows, and expected results.

This document complements:

- `matching-service-specification.md`
- `matching-business-rules.md`

The business rules document remains the authoritative reference for eligibility, scoring, permissions, and recommendation lifecycle rules.

## 3. Actors

### 3.1. Responsible Agent

The agent currently assigned to a client.

The responsible agent can:

- View recommendations belonging to their assigned clients.
- Reject a property for one of their clients.
- Cancel an exclusion previously created for one of their clients.
- Trigger a manual recalculation for one of their clients.
- Mark an eligible recommendation as converted.

### 3.2. Agency Manager

The manager of an agency.

The agency manager can:

- View all recommendations belonging to their agency.
- Reject a property for any client in their agency.
- Cancel an exclusion for any client in their agency.
- Trigger manual recalculation for any client or property within their agency.
- Mark an eligible recommendation as converted.
- Correct an erroneous conversion.

### 3.3. Platform Administrator

The central IMMO ONE DZ administrator.

The Platform Administrator can:

- Configure and modify the centralized scoring weights.
- Trigger the global recalculation process through scoring configuration updates.

The Platform Administrator does not automatically receive access to agency business recommendations through the use cases defined in this document.

### 3.4. System

The Matching Service and its background processing components.

The System is responsible for:

- Processing events received from other services.
- Retrieving the latest client and property information.
- Calculating compatibility scores.
- Creating, updating, deactivating, and reactivating recommendations according to business rules.
- Executing background recalculation processes.
- Preserving recommendation history.

## 4. Use Case Overview

| ID    | Use Case                                                              | Primary Actor                      |
| ----- | --------------------------------------------------------------------- | ---------------------------------- |
| UC-01 | View Client Recommendations                                           | Responsible Agent / Agency Manager |
| UC-02 | Manually Recalculate Recommendations for a Client                     | Responsible Agent / Agency Manager |
| UC-03 | Manually Recalculate Recommendations for a Property                   | Responsible Agent / Agency Manager |
| UC-04 | Reject a Property for a Client                                        | Responsible Agent / Agency Manager |
| UC-05 | Cancel a Property Exclusion                                           | Responsible Agent / Agency Manager |
| UC-06 | Mark a Recommendation as Converted                                    | Responsible Agent / Agency Manager |
| UC-07 | Correct an Erroneous Conversion                                       | Agency Manager                     |
| UC-08 | Automatically Calculate Recommendations for a New Property            | System                             |
| UC-09 | Recalculate Recommendations after a Property Update                   | System                             |
| UC-10 | Automatically Calculate Recommendations for a New Search Profile      | System                             |
| UC-11 | Recalculate Recommendations after a Search Profile Update             | System                             |
| UC-12 | Update Scoring Configuration and Recalculate Recommendations Globally | Platform Administrator / System    |

## 5. Detailed Use Cases

### UC-01 — View Client Recommendations

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** View the compatibility recommendations associated with a client.

**Preconditions:**

- The user is authenticated.
- The user belongs to the agency owning the client.
- The user has permission to access the client.

**Main Flow:**

1. The user opens a client's recommendations.
2. The Matching Service verifies the user's authorization.
3. The service retrieves recommendations associated with the client.
4. The service returns active recommendations ordered by compatibility score.
5. The first page displays up to 10 recommendations by default.
6. The user can navigate through additional pages.

**Alternative Flows:**

- If the user is the responsible agent, only recommendations belonging to their assigned clients are accessible.
- If the user is the agency manager, recommendations belonging to all clients in the agency are accessible.
- If the client has no active recommendations, the service returns an empty result.
- If the requested client belongs to another agency or is inaccessible to the user, access is denied according to the service's authorization policy.

**Postconditions:**

- No recommendation data is modified.
- The user receives only the recommendations they are authorized to view.

### UC-02 — Manually Recalculate Recommendations for a Client

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** Recalculate recommendations associated with one client.

**Preconditions:**

- The user is authenticated.
- The client belongs to the user's agency.
- The user has permission to access the client.
- The client is not permanently deleted.

**Main Flow:**

1. The user requests a manual recalculation for a client.
2. The Matching Service verifies the user's permissions.
3. The service retrieves the latest client search profile from the Clients Service.
4. The service retrieves the relevant property information from the Properties Service.
5. The service evaluates property eligibility and required criteria.
6. The service calculates compatibility scores using the active scoring configuration.
7. The service updates existing recommendations or creates new eligible recommendations.
8. Recommendations that no longer satisfy eligibility conditions are deactivated.
9. The service preserves recommendation history and commercial status, except where an explicitly defined business rule applies.

**Alternative Flows:**

- If the client is deactivated, recommendations remain inactive.
- If the client is permanently deleted, recommendations remain inactive and cannot be reactivated.
- If no scoring category is evaluable, the service does not calculate a compatibility score or create an active recommendation.
- Excluded property-client pairs remain excluded.
- Converted recommendations cannot be automatically reactivated.
- If the user does not have permission, the request is rejected.

**Postconditions:**

- Recommendations for the specified client are updated according to the latest available information.
- Existing history is preserved.
- Commercial statuses are preserved except for explicitly defined exceptions.

### UC-03 — Manually Recalculate Recommendations for a Property

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** Recalculate recommendations associated with one property.

**Preconditions:**

- The user is authenticated.
- The property belongs to the user's agency.
- The user has permission to access the property.

**Main Flow:**

1. The user requests a manual recalculation for a property.
2. The Matching Service verifies the user's permissions.
3. The service retrieves the latest property information from the Properties Service.
4. The service identifies relevant clients within the agency.
5. The service evaluates the property against each relevant client's search profile.
6. The service calculates compatibility scores.
7. The service creates or updates recommendations according to the business rules.
8. Ineligible recommendations are deactivated while preserving their history.

**Alternative Flows:**

- A responsible agent can only recalculate recommendations for clients assigned to them.
- An agency manager can recalculate recommendations for all relevant clients in the agency.
- Clients without a responsible agent are accessible for this operation only to the agency manager.
- Excluded and converted client-property pairs remain subject to their respective lifecycle rules.
- If the property is not eligible, no active recommendation can be created for it.

**Postconditions:**

- Only recommendations within the user's authorized scope are recalculated.
- Existing recommendation history and commercial statuses are preserved, except for explicitly defined exceptions.

### UC-04 — Reject a Property for a Client

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** Exclude a property from future recommendations for a specific client.

**Preconditions:**

- The user is authenticated.
- The client belongs to the user's agency.
- The user has permission to manage the client's recommendations.
- A predefined rejection reason is selected.

**Main Flow:**

1. The user selects a property from the client's recommendations.
2. The user chooses the rejection action.
3. The system displays the available rejection reasons.
4. The user selects a predefined reason.
5. The user may provide an additional comment.
6. The Matching Service verifies the user's permissions.
7. The service creates an exclusion for the client-property pair.
8. The service records the exclusion reason, responsible user, and exclusion date.
9. The corresponding recommendation becomes inactive if it exists.
10. The exclusion is retained for future matching operations.

**Alternative Flows:**

- If the user does not select a rejection reason, the operation is not completed.
- If the selected reason is an agency-specific reason, it must belong to the client's agency.
- If the client-property pair is already excluded, the service must not create a duplicate active exclusion.
- If the property has already been converted for this client, the converted status takes priority and cannot be removed through a normal rejection operation.

**Postconditions:**

- The client-property pair is excluded from future recommendations.
- The exclusion history is preserved.
- The exclusion applies only to the specified client-property pair.

### UC-05 — Cancel a Property Exclusion

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** Remove a previously created exclusion so that the property can be evaluated again for the client.

**Preconditions:**

- The user is authenticated.
- An active exclusion exists for the client-property pair.
- The user has permission to cancel that exclusion.

**Main Flow:**

1. The user opens the client's excluded properties.
2. The user selects an excluded property.
3. The user requests cancellation of the exclusion.
4. The Matching Service verifies the user's permissions.
5. The service records the cancellation in the exclusion history.
6. The service immediately recalculates compatibility for the client-property pair.
7. If all eligibility conditions are satisfied, the recommendation is created or reactivated.
8. The commercial status of the reactivated recommendation is set to `new`.
9. The previous rejection and exclusion history are preserved.

**Alternative Flows:**

- If the pair is no longer eligible, no active recommendation is created.
- If the property is unavailable or unpublished, the recommendation remains inactive.
- If the recommendation was already converted, cancelling the exclusion does not reactivate it.
- If the user is not authorized, the operation is rejected.

**Postconditions:**

- The exclusion is cancelled.
- The previous rejection history remains available.
- A new active recommendation is possible only if all eligibility conditions are satisfied.

### UC-06 — Mark a Recommendation as Converted

**Primary Actors:** Responsible Agent, Agency Manager

**Goal:** Record that the client has completed a successful transaction involving the recommended property.

**Preconditions:**

- The user is authenticated.
- The user has permission to manage the recommendation.
- The recommendation belongs to the user's agency.

**Main Flow:**

1. The user selects a recommendation.
2. The user chooses the conversion action.
3. The Matching Service verifies the user's permissions.
4. The service marks the recommendation as converted.
5. The service records the user responsible for the action and the conversion timestamp.
6. The recommendation becomes inactive.
7. The conversion history is preserved.

**Alternative Flows:**

- A responsible agent can convert recommendations belonging to their assigned clients.
- An agency manager can convert recommendations belonging to any client in their agency.
- If the recommendation is already converted, the service must not create a duplicate conversion.
- A converted recommendation cannot be automatically reactivated through normal recalculation or exclusion cancellation.

**Postconditions:**

- The recommendation is marked as converted.
- Its history is preserved.
- The converted state prevents automatic reactivation.

### UC-07 — Correct an Erroneous Conversion

**Primary Actor:** Agency Manager

**Goal:** Correct a conversion that was recorded by mistake.

**Preconditions:**

- The user is authenticated.
- The user is an agency manager.
- The recommendation is currently marked as converted.
- A correction reason is provided.

**Main Flow:**

1. The agency manager opens the converted recommendation.
2. The manager requests correction of the conversion.
3. The manager provides a reason for the correction.
4. The Matching Service verifies the manager's permissions.
5. The service records the correction, including the responsible manager, timestamp, and reason.
6. The service preserves the original conversion record.
7. The converted status is corrected.
8. The service evaluates the recommendation again under normal eligibility rules.
9. If the recommendation is eligible, it may become active again.

**Alternative Flows:**

- If the user is an agent, the operation is rejected.
- If no correction reason is provided, the operation is not completed.
- If an active exclusion exists, the recommendation remains excluded.
- If the property is unavailable, the client is deactivated, or another eligibility condition fails, the recommendation remains inactive.

**Postconditions:**

- The conversion correction is recorded.
- The original conversion history remains preserved.
- Normal eligibility rules apply after the converted status is corrected.

### UC-08 — Automatically Calculate Recommendations for a New Property

**Primary Actor:** System

**Trigger:** The Properties Service publishes a `property.created` event.

**Goal:** Identify clients who may be compatible with a newly created property.

**Preconditions:**

- The property event is received.
- The property belongs to an agency.
- The event contains the property identifier and agency identifier.

**Main Flow:**

1. The Matching Service receives the event.
2. The service validates and processes the event.
3. The service retrieves the latest property information from the Properties Service.
4. The service identifies relevant client search profiles within the same agency.
5. The service evaluates each client-property pair.
6. The service checks property eligibility and required criteria.
7. The service calculates compatibility scores using the active configuration.
8. The service creates recommendations that satisfy all eligibility conditions.
9. The service preserves existing exclusions and converted states.

**Alternative Flows:**

- If the property is unpublished or unavailable, no active recommendation is created.
- If a required criterion fails, the pair is excluded.
- If no scoring category is evaluable, no active recommendation is created.
- If the event has already been processed, the service must avoid duplicate processing.
- If the source property cannot be retrieved, the service must not calculate using incomplete or outdated property data.

**Postconditions:**

- Eligible client-property pairs may receive active recommendations.
- Ineligible pairs do not receive active recommendations.
- Event processing is idempotent.

### UC-09 — Recalculate Recommendations after a Property Update

**Primary Actor:** System

**Trigger:** The Properties Service publishes a `property.updated` event.

**Goal:** Update recommendations affected by changes to a property.

**Main Flow:**

1. The Matching Service receives the event.
2. The service retrieves the latest property information.
3. The service identifies existing recommendations and relevant client profiles for the property.
4. The service reevaluates property eligibility.
5. The service checks required criteria.
6. The service recalculates compatibility scores using the active scoring configuration.
7. The service updates recommendation compatibility information.
8. Recommendations that no longer satisfy eligibility conditions are deactivated.
9. Recommendations that become eligible again may be reactivated according to lifecycle rules.
10. Existing commercial statuses and history are preserved, except for explicitly defined exceptions.

**Alternative Flows:**

- If the property becomes unavailable or unpublished, affected recommendations are deactivated.
- If the property becomes available and published again, eligible recommendations may be reactivated.
- Excluded pairs remain excluded.
- Converted pairs remain inactive.
- If the event is duplicated, the service avoids duplicate processing.

**Postconditions:**

- Recommendations affected by the property update reflect the latest property information.
- History and commercial statuses are preserved according to lifecycle rules.

### UC-10 — Automatically Calculate Recommendations for a New Search Profile

**Primary Actor:** System

**Trigger:** The Clients Service publishes a `search_profile.created` event.

**Goal:** Find suitable properties for a newly created client search profile.

**Preconditions:**

- The event contains the client identifier and agency identifier.
- The client and search profile exist in the Clients Service.

**Main Flow:**

1. The Matching Service receives the event.
2. The service retrieves the latest client and search profile information from the Clients Service.
3. The service identifies relevant properties within the same agency.
4. The service retrieves property information from the Properties Service.
5. The service evaluates property eligibility.
6. The service checks all required criteria.
7. The service calculates compatibility scores using the active configuration.
8. The service creates recommendations that satisfy all eligibility conditions.

**Alternative Flows:**

- If the client is deactivated, no active recommendations are created.
- If no scoring category is evaluable, no active recommendation is created.
- If required information is missing, the corresponding required criterion cannot be satisfied.
- If a property is excluded or already converted for the client, the service respects its existing state.
- Duplicate events must not produce duplicate recommendations.

**Postconditions:**

- Eligible properties may be recommended to the client.
- Recommendations belong to the client's agency and follow the visibility rules.

### UC-11 — Recalculate Recommendations after a Search Profile Update

**Primary Actor:** System

**Trigger:** The Clients Service publishes a `search_profile.updated` event.

**Goal:** Recalculate recommendations when a client's search preferences change.

**Main Flow:**

1. The Matching Service receives the event.
2. The service retrieves the latest client search profile.
3. The service identifies existing recommendations associated with the client.
4. The service retrieves the relevant property information.
5. The service reevaluates required criteria.
6. The service recalculates compatibility scores using the active scoring configuration.
7. The service updates existing recommendations.
8. Recommendations that no longer satisfy eligibility conditions are deactivated.
9. Recommendations that become eligible again may be reactivated according to lifecycle rules.
10. The service preserves commercial statuses and recommendation history, except for explicitly defined exceptions.

**Alternative Flows:**

- If the client becomes deactivated, all associated recommendations become inactive.
- If the client is permanently deleted, recommendations remain inactive and cannot be reactivated.
- If the updated profile makes a required criterion impossible to satisfy, the corresponding recommendation is deactivated.
- Excluded pairs remain excluded.
- Converted pairs remain inactive.
- Duplicate events must not cause duplicate processing.

**Postconditions:**

- Recommendations reflect the latest client preferences.
- Existing recommendation history is preserved.

### UC-12 — Update Scoring Configuration and Recalculate Recommendations Globally

**Primary Actor:** Platform Administrator

**Supporting Actor:** System

**Goal:** Modify the centralized scoring weights and apply the new configuration to all existing recommendations.

**Preconditions:**

- The user is authenticated as a Platform Administrator.
- The user is authorized to modify the centralized scoring configuration.
- The new configuration contains valid scoring weights.

**Main Flow:**

1. The Platform Administrator opens the scoring configuration.
2. The administrator modifies one or more category weights.
3. The system validates that the weights are valid and total 100%.
4. The system creates a new configuration version.
5. The system records the administrator responsible and the modification date.
6. The new configuration becomes active.
7. The system starts a global background recalculation process.
8. Existing recommendations across all agencies are recalculated using the new configuration.
9. Each recalculated recommendation records the scoring configuration version used.
10. Recommendations that no longer satisfy eligibility conditions are deactivated.
11. Recommendations that become eligible again may be reactivated according to lifecycle rules.
12. Recommendation history and commercial statuses are preserved, except for explicitly defined exceptions.

**Alternative Flows:**

- Agency managers and agents cannot modify the centralized scoring weights.
- If the configuration is invalid, it must not become active.
- If recalculation fails for some recommendations, the system must allow the affected work to be retried without creating duplicate records or losing history.
- Excluded recommendations remain excluded.
- Converted recommendations remain inactive.
- Deactivated clients and ineligible properties remain subject to their respective lifecycle rules.

**Postconditions:**

- The new scoring configuration is active.
- A new configuration version is preserved.
- Global recalculation is initiated and processed in the background.
- Recommendations are updated according to the new configuration and existing business rules.

## 6. Cross-Cutting Business Rules

The following rules apply to multiple use cases.

### 6.1. Multi-Tenant Isolation

- Every operation must be scoped to the user's agency.
- The agency identifier must be obtained from the authenticated JWT context.
- The system must never trust an agency identifier supplied by the request body or URL.
- Users cannot access data belonging to another agency.

### 6.2. Recommendation Visibility

- Responsible agents can access recommendations for their assigned clients only.
- Agency managers can access recommendations for all clients within their agency.
- Inactive recommendations follow the same visibility rules as active recommendations.
- When a client is reassigned, recommendation visibility follows the new responsible agent.
- When a client has no responsible agent, only the agency manager can access its recommendations.

### 6.3. Recommendation Lifecycle

- Recommendations must not be permanently deleted as a result of normal eligibility changes.
- Compatibility state and commercial status must remain separate.
- Deactivation must preserve recommendation history.
- Automatic recalculation must not reactivate converted or excluded pairs.
- Only an agency manager can correct an erroneous conversion.
- Cancelling an exclusion is the specific exception that resets the commercial status to `new` when a recommendation becomes eligible again.

### 6.4. Data Ownership and Communication

- The Clients Service owns client and search profile data.
- The Properties Service owns property data.
- The Matching Service owns matching calculations and recommendation records.
- The Matching Service must retrieve client and property information through their respective REST APIs.
- The Matching Service must not access the databases of the Clients Service or Properties Service directly.
- Events contain identifiers and metadata rather than complete client or property objects.
- The Matching Service must retrieve the latest source information before calculating recommendations.

### 6.5. Event Processing

- Event processing must be idempotent.
- Duplicate events must not create duplicate recommendations or duplicate business actions.
- Background processing must preserve recommendation history.
- Failed processing must be recoverable without corrupting existing recommendation data.

## 7. Related Documents

- `matching-service-specification.md`
- `matching-business-rules.md`

These documents must be read together when implementing or testing the Matching Service.
