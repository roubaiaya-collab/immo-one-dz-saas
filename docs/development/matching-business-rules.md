# Matching Service — Business Rules

## 1. Document Information

| Field         | Value            |
| ------------- | ---------------- |
| Project       | IMMO ONE DZ      |
| Service       | Matching Service |
| Document Type | Business Rules   |
| Version       | 1.0              |
| Status        | Draft            |

## 2. Purpose

This document defines the business rules that govern the behavior of the Matching Service.

It specifies the conditions for property eligibility, compatibility evaluation, recommendation creation, recommendation lifecycle, and user actions.

These rules serve as the functional reference for implementing and testing the Matching Service.

The rules defined here must be respected regardless of the technical implementation.

## 3. Property Eligibility Rules

### 3.1. Eligibility Conditions

A property can participate in the matching process only if it satisfies both conditions:

| Condition           | Required Value |
| ------------------- | -------------- |
| Publication Status  | `published`    |
| Availability Status | `available`    |

Both conditions are mandatory.

### 3.2. Eligibility Rule

A property is eligible only when it is published and available.

```text
Eligible = Published AND Available
```

If either condition is not satisfied, the property is considered ineligible.

### 3.3. Consequences of Ineligibility

- An ineligible property cannot receive a new active recommendation.
- If an existing recommendation becomes ineligible, it must be deactivated without deleting its history.
- The reason for deactivation must be recorded.
- If the property becomes published and available again, its recommendation may be reactivated automatically if all other eligibility conditions are satisfied.
- A recommendation marked as `converted` must never be automatically reactivated.

## 4. Matching Criteria Rules

### 4.1. Criteria Categories

Each client search criterion must have one of the following importance levels:

- `required`: a mandatory condition that a property must satisfy.
- `preferred`: a preference that contributes to the compatibility score but does not determine eligibility on its own.

The Clients Service owns and manages these criteria and their importance levels.

The Matching Service retrieves and applies them during the matching process.

### 4.2. Required Criteria

A property must satisfy all required criteria defined in the client's search profile.

If at least one required criterion is not satisfied, the property must be excluded from matching for that client.

A property that fails a required criterion cannot receive an active recommendation, regardless of its potential compatibility with other criteria.

### 4.3. Preferred Criteria

Preferred criteria represent the client's preferences.

If a property does not satisfy a preferred criterion:

- It must not be automatically excluded for this reason.
- Its compatibility score may be reduced according to the scoring rules.

### 4.4. General Matching Rule

The matching process must apply the following logic:

1. Check property eligibility.
2. Evaluate all required criteria.
3. Exclude the property if at least one required criterion is not satisfied.
4. Evaluate preferred criteria for properties that pass the required criteria.
5. Calculate the compatibility score according to the scoring rules.

# 5. Compatibility Score Rules

## 5.1. General Scoring Principles

The Matching Service calculates a compatibility score between a client search profile and an eligible property.

The score:

- Is expressed on a scale from 0 to 100.
- Uses six predefined matching categories.
- Uses configurable system weights.
- Is calculated using progressive or binary satisfaction rules depending on the category.
- Is calculated only after all required criteria have been verified.

Required criteria and preferred criteria are both considered in the final score, but they have different roles:

- **Required criteria:** must be satisfied. A property that fails at least one required criterion is excluded before scoring.
- **Preferred criteria:** influence the compatibility score but do not independently exclude a property.

When a required criterion is satisfied, its category can also contribute to the final score.

## 5.2. Scoring Categories and Initial Weights

The V1 scoring system uses the following six categories:

| Category              | Initial Weight |
| --------------------- | -------------: |
| Budget                |            25% |
| Location              |            25% |
| Property Type         |            15% |
| Surface Area          |            15% |
| Number of Bedrooms    |            10% |
| Other Characteristics |            10% |
| **Total**             |       **100%** |

These weights are the initial system configuration.

The same configuration applies to all agencies and clients. Individual agents and agency managers cannot customize scoring weights.

## 5.3. Satisfaction Calculation Rules

Each category has its own satisfaction calculation method.

### 5.3.1. Budget

The client search profile defines:

- Minimum budget.
- Ideal budget.
- Maximum budget.

The ideal budget receives a satisfaction score of 100%.

The score decreases linearly as the property price moves away from the ideal budget toward either limit.

The minimum and maximum budget boundaries receive 0%.

A property priced outside the budget range also receives 0%.

For a property price P:

- If P is at or below the minimum, satisfaction is 0%.
- If P is between the minimum and the ideal, satisfaction increases linearly.
- If P equals the ideal, satisfaction is 100%.
- If P is between the ideal and the maximum, satisfaction decreases linearly.
- If P is at or above the maximum, satisfaction is 0%.

If budget is required, a property outside the defined budget range is excluded.

### 5.3.2. Location

Location satisfaction is evaluated using geographical levels.

| Geographical Match            | Satisfaction |
| ----------------------------- | -----------: |
| Desired municipality          |         100% |
| Neighboring municipality      |          75% |
| Same region, but farther away |          50% |
| Outside the desired region    |           0% |

The system uses a predefined geographical hierarchy to determine the relationship between the desired location and the property's location.

### 5.3.3. Property Type

Property type satisfaction is evaluated according to the degree of correspondence.

| Match                             | Satisfaction |
| --------------------------------- | -----------: |
| Exact property type               |         100% |
| Close or equivalent property type |          50% |
| Different property type           |           0% |

Close or equivalent property types are defined through a predefined system-managed list.

### 5.3.4. Surface Area

The client search profile defines:

- Minimum surface area.
- Ideal surface area.
- Maximum surface area.

The ideal surface area receives 100%.

Satisfaction decreases linearly as the property's surface moves away from the ideal toward either boundary.

The minimum and maximum boundaries receive 0%.

A surface outside the defined range also receives 0%.

If surface area is required, a property outside the defined range is excluded.

### 5.3.5. Number of Bedrooms

The client search profile defines:

- Minimum number of bedrooms.
- Ideal number of bedrooms.
- Maximum number of bedrooms.

The ideal number receives 100%.

The minimum and maximum values receive 50%.

Values outside the defined range receive 0%.

For example:

| Number of Bedrooms | Satisfaction |
| ------------------ | -----------: |
| Below minimum      |           0% |
| Minimum            |          50% |
| Ideal              |         100% |
| Maximum            |          50% |
| Above maximum      |           0% |

If the number of bedrooms is required, a property outside the defined range is excluded.

### 5.3.6. Other Characteristics

This category includes characteristics such as:

- Parking.
- Balcony.
- Garden.
- Elevator.
- Other supported property features.

Each characteristic receives:

- 100% if the property has the requested characteristic.
- 0% if the property does not have the requested characteristic.

When several characteristics are specified, the category score is calculated using a simple arithmetic mean.

All characteristics have equal importance within this category.

An unknown characteristic is ignored in the category calculation. If the characteristic is required, an unknown value excludes the property.

## 5.4. Missing Information and Final Score Calculation

### 5.4.1. Required Criteria

A required criterion must be verified and satisfied.

A property is excluded if:

- A required criterion is known and not satisfied.
- Information necessary to verify a required criterion is missing or unknown.

### 5.4.2. Preferred Criteria

When information about a preferred criterion is missing or unknown:

- The criterion is ignored for that property.
- It does not automatically receive 0%.
- Its category weight is excluded from the calculation.
- The remaining category weights are proportionally redistributed.

An explicitly known absence is different from an unknown value. For example, a property explicitly recorded as having no parking receives 0% for a preferred parking characteristic.

### 5.4.3. Final Compatibility Score

The final score is calculated using a weighted average over the evaluable categories.

Formula:

S_final = Σ(W_i × S_i) / Σ(W_i)

Where:

- S_final is the final compatibility score.
- W_i is the initial weight of category i.
- S_i is the satisfaction score of category i.
- Only evaluable categories are included in the calculation.

The denominator automatically normalizes the remaining weights.

Example: if the Number of Bedrooms category cannot be evaluated because the information is unknown and the criterion is preferred, its initial weight of 10% is excluded. The other category weights are proportionally normalized.

The final score remains between 0 and 100.

### 5.4.4. Minimum Compatibility Threshold

The minimum compatibility threshold is 50/100.

A recommendation can be active only if:

- The property is published and available.
- All required criteria are satisfied.
- The final compatibility score is at least 50/100.
- The client-property pair is not actively excluded.
- The recommendation has not been marked as converted.

A recommendation whose score falls below 50/100 is deactivated while preserving its history.

## 5.5. Scoring Configuration

### 5.5.1. Configuration Authority

Scoring configuration is managed centrally by the IMMO ONE DZ Platform Administrator.

Only the Platform Administrator can modify scoring weights.

Agency managers and agents cannot modify the scoring weights.

The same active scoring configuration applies to every agency and client.

Configuration changes do not require source-code modifications.

### 5.5.2. Configuration Versioning

Every scoring configuration modification creates a new configuration version.

The system must:

- Assign a unique version to each configuration.
- Preserve previous versions without overwriting them.
- Record the Platform Administrator responsible for the change.
- Record the modification date.
- Associate each recalculated recommendation with the configuration version used for its latest calculation.

This ensures that the system can identify which scoring configuration produced a recommendation's current score.

### 5.5.3. No Evaluable Scoring Categories

If no scoring category can be evaluated, meaning that the total weight of evaluable categories is zero:

- The system must not calculate a compatibility score.
- The system must not create an active recommendation.
- The system must retain the possibility of recalculating the client-property pair when relevant information becomes available.

## 5.6. Scoring Configuration Updates and Global Recalculation

Whenever the Platform Administrator modifies the scoring configuration:

1. The system creates and activates a new configuration version.
2. A global recalculation process is triggered.
3. All existing recommendations across all agencies are recalculated using the new configuration.
4. Each recalculated recommendation stores the new configuration version reference.
5. Recommendations that no longer satisfy the eligibility rules are deactivated.
6. Recommendations that satisfy the eligibility rules may be reactivated according to the recommendation lifecycle rules.
7. Existing recommendation history and commercial status are preserved, except where an explicitly defined business rule provides otherwise.

Global recalculation runs as a background process so that configuration updates do not require the entire recalculation to be completed synchronously.

The recalculation process must respect all existing business rules, including property eligibility, required criteria, exclusions, conversion status, and the minimum compatibility threshold.

## 6. Recommendation Lifecycle Rules

### 6.1. Recommendation Definition

A recommendation represents a relationship between one client and one property.

It contains the compatibility score, compatibility state, commercial status, and relevant history.

The system must distinguish between:

- **Compatibility state:** indicates whether the recommendation is currently active or inactive.
- **Commercial status:** indicates the progress of the agent's follow-up with the client.

Changing the compatibility state must not automatically erase the commercial status.

### 6.2. Recommendation Creation Conditions

A recommendation can be created as active only when all the following conditions are satisfied:

- The property is published and available.
- All required client criteria are satisfied.
- The compatibility score is greater than or equal to 50/100.
- No active exclusion exists for the client-property pair.
- The recommendation has not been marked as converted.

### 6.3. Recommendation Recalculation

Existing recommendations must be recalculated when relevant information changes or when an authorized user requests recalculation.

Recalculation updates:

- The compatibility score.
- The compatibility information.

Recalculation must preserve the existing commercial status unless a specific business rule defines an exception.

### 6.4. Automatic Recalculation Events

The Matching Service must respond to the following events:

| Event                    | Expected Action                                 |
| ------------------------ | ----------------------------------------------- |
| `property.created`       | Calculate recommendations for the new property. |
| `property.updated`       | Recalculate affected recommendations.           |
| `search_profile.created` | Calculate recommendations for the client.       |
| `search_profile.updated` | Recalculate recommendations for the client.     |

These events are published by the services responsible for the corresponding data.

The Matching Service retrieves the latest client or property information before performing the matching process.
