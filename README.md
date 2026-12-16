# Corruption Transparency System

A procurement transparency platform: tenders, sealed bids, automated awarding, and a risk engine (rule-based checks plus Isolation Forest anomaly detection) that flags suspicious contracts.

## Stack

- **Backend:** FastAPI, SQLAlchemy, Alembic, PostgreSQL
- **Frontend:** React + TypeScript (Vite)
- **Infrastructure:** Docker Compose

## Running locally

```bash
cp .env.example .env
docker compose up --build
```

Frontend: http://localhost:5173 · API: http://localhost:8000 (docs at `/docs`).

Migrations are applied automatically when the backend starts.

## Docs

- [Security & architecture review](docs/security-review.md)
