# Matching Service — Functional Specification

## 1. Document Information

| Field         | Value                    |
| ------------- | ------------------------ |
| Project       | IMMO ONE DZ              |
| Service       | Matching Service         |
| Document Type | Functional Specification |
| Version       | 1.0                      |
| Status        | Draft                    |

## 2. Purpose of This Document

This document defines the functional requirements and business rules of the Matching Service.

It describes what the service must do, how it should behave in different situations, and how users interact with its functionalities.

It serves as a common reference for the development team during the design, implementation, and testing phases.

## 3. Scope

This specification covers the functional behavior of the Matching Service, including:

- Matching clients with eligible properties.
- Calculating compatibility scores.
- Managing recommendations and their lifecycle.
- Handling recommendation rejection and conversion.
- Managing recommendation visibility and user permissions.
- Triggering automatic and manual recalculations.

Technical implementation details, database structures, and API contracts are documented separately.

## 4. Service Overview

### 4.1. Role of the Service

The Matching Service is responsible for connecting real-estate agency clients with properties that match their search requirements.

It analyzes client search criteria and property characteristics to identify relevant matches and calculate compatibility scores.

The service helps agents save time when searching for suitable properties for their clients.

### 4.2. Main Responsibilities

The Matching Service is responsible for:

1. **Identify compatible properties:** find properties that satisfy the client's mandatory search criteria.
2. **Calculate compatibility scores:** evaluate how well each eligible property matches the client's preferences.
3. **Generate recommendations:** create and maintain recommendations for compatible client-property pairs.
4. **Manage recommendation lifecycle:** update, deactivate, and reactivate recommendations according to changes in client profiles, property information, or business rules.
5. **Handle agent feedback:** allow authorized users to reject recommendations or mark them as converted.
6. **Maintain recommendation history:** preserve the history of recommendations and the actions performed on them.

### 4.3. What the Service Does Not Do

The Matching Service does not:

- Create or manage client profiles.
- Create or manage property records.
- Manage agents or agency accounts.
- Modify the original client or property information.
- Replace the agent's role in communicating with clients and managing real-estate transactions.

These responsibilities belong to other services in IMMO ONE DZ.

## 5. System Actors

### 5.1. Agent (Responsible Agent)

The responsible agent is the user who manages assigned clients and their recommendations.

The agent can:

- View recommendations belonging to assigned clients.
- View compatibility scores and matching details.
- Trigger recalculation for an assigned client.
- Trigger recalculation for a property, limited to the agent's assigned clients.
- Reject a recommendation by selecting a predefined reason.
- Cancel an existing exclusion.
- Mark a recommendation as converted.

An agent cannot access recommendations belonging to clients assigned to another agent.

### 5.2. Agency Manager

The agency manager supervises the agency's activities and has global visibility over its recommendations.

The manager can:

- View recommendations belonging to all clients within the agency.
- Perform all actions available to an agent.
- Trigger recalculation for any client or property within the agency.
- Correct an incorrectly recorded conversion by providing a reason.

### 5.3. Access Control Rules

- Agents can only access recommendations belonging to their currently assigned clients.
- Managers can access recommendations belonging to all clients within their agency.
- These visibility rules apply to both active and inactive recommendations, including their history.
- Access must always remain restricted to the user's agency.

## 6. Data Requirements

### 6.1. Client Search Profile

The Matching Service requires the client's search profile to identify suitable properties.

The search profile may contain criteria such as:

- Maximum budget.
- Preferred or required location.
- Property type.
- Minimum surface area.
- Number of bedrooms.
- Other property-related requirements.

Each criterion has an importance level:

- `required`: a mandatory condition that a property must satisfy.
- `preferred`: a preference that contributes to the compatibility score.

The Clients Service owns and manages client search profiles, including their criteria and importance levels.

The Matching Service only retrieves and uses this information.

### 6.2. Property Information

The Matching Service requires property information to evaluate compatibility with client search profiles.

Relevant information includes:

- Price.
- Location.
- Property type.
- Surface area.
- Number of bedrooms.
- Publication status.
- Availability status.

The Properties Service owns and manages property information.

### 6.3. Data Ownership

Each service remains responsible for its own data:

| Service            | Data Ownership                                                         |
| ------------------ | ---------------------------------------------------------------------- |
| Clients Service    | Clients and their search profiles                                      |
| Properties Service | Real-estate properties                                                 |
| Matching Service   | Compatibility scores, recommendations, exclusions and matching history |

The Matching Service retrieves client and property information through the REST APIs of the corresponding services.

It must never directly access the databases owned by the Clients Service or Properties Service.

### 6.4. Property Eligibility

Only properties that are both published and available can be considered for matching.

A property that does not satisfy these conditions is not eligible for an active recommendation.

## 7. Related Documents

The detailed functional rules and usage scenarios of the Matching Service are documented separately:

- [Matching Business Rules](./matching-business-rules.md)
- [Matching Use Cases](./matching-use-cases.md)

These documents complement this specification and provide further details about the service's expected behavior.
