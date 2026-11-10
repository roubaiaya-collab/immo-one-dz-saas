# IMMO ONE DZ

Intelligent B2B SaaS platform designed to manage and optimize real estate agencies in Algeria.

## Project Overview

IMMO ONE DZ provides real estate agencies with an integrated solution for managing their daily operations, clients, properties, visits, transactions, and intelligent matching.

## Technology Stack

### Frontend

- Next.js 15
- TypeScript 5
- Tailwind CSS 4
- shadcn/ui

### Backend

- Python 3.12
- Django REST Framework 3.15

### Database & Storage

- PostgreSQL 17
- Dedicated data ownership per service
- File storage for property images and documents

## Architecture

IMMO ONE DZ follows a microservices architecture organized within a single Git repository (Monorepo).

Each backend service is independently developed and owns its business data.

## Repository Structure

- `apps/` - Frontend applications
- `services/` - Backend microservices
- `infrastructure/` - Infrastructure and deployment configuration
- `docs/` - Technical and development documentation

## Development

See the `docs/development/` directory for development guidelines.
