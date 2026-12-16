# Software Requirements Specification (SRS)

**Project:** Public Procurement Risk Monitoring System — with Tender Awarding Mechanism
**Student:** Murad Zhumabekov · **Course:** Software Engineering and OOP — University of Messina
**Supervisor:** Prof. Salvatore Distefano
**Version:** 1.0 (describes the system as implemented) · **Date:** 2026-07-02

---

## 1. Introduction

### 1.1 Purpose
This document specifies the requirements of the Public Procurement Risk Monitoring System: a web platform that simulates the full public-procurement lifecycle (tender → bids → algorithmic award → contract execution) and continuously scores awarded contracts for corruption-risk indicators. It is written for the course examiner and for any developer continuing the project.

### 1.2 Scope
The system:
- lets a public **department** publish tenders with MEAT award-criteria weights;
- lets **contractors** submit sealed bids while a tender is open;
- **awards** contracts algorithmically: abnormally-low offers are screened out with a statistical method inspired by Italian procurement law, remaining bids are ranked by weighted multi-criteria (MEAT) scoring;
- **monitors risk**: five rule-based indicators, a machine-learning anomaly signal (Isolation Forest) and awarding-phase evidence are fused into an explained 0–100 risk score per contract;
- exposes everything through a public web UI (dashboard, tender/contract browsers) and a role-guarded admin interface.

The system does **not** accuse anyone of corruption; it flags patterns and explains every judgment it makes (design principle: *no unexplained judgments*).

### 1.3 Definitions and abbreviations
| Term | Meaning |
|---|---|
| Tender | A public call for offers, with estimated value and award-criteria weights |
| Bid | A contractor's sealed offer: price, delivery days, declared quality |
| MEAT | Most Economically Advantageous Tender — weighted multi-criteria awarding (Dir. 2014/24/EU art. 67) |
| Abnormally low offer | A bid whose discount vs. the estimate is statistically implausible (D.Lgs. 36/2023 art. 110) |
| *Taglio delle ali* | "Wing trimming": excluding the extreme top/bottom 10% of discounts before computing anomaly statistics |
| Indicator (D4) | One rule-based risk formula producing (score, explanation) |
| Risk fusion (C3) | Combination of indicators + ML + awarding flags into a 0–100 score with band low/medium/high |
| JWT | JSON Web Token — signed, stateless authentication token |
| SPA | Single-Page Application (React frontend) |

### 1.4 References
1. Directive 2014/24/EU, art. 67 (MEAT) and art. 69 (abnormally low tenders).
2. Italy, D.Lgs. 36/2023 (Codice dei contratti pubblici), art. 110 and Allegato II.2; predecessor D.Lgs. 50/2016 art. 97.
3. M. Fazekas et al., "Uncovering High-Level Corruption…", *British Journal of Political Science*, 2020.
4. OECD (2016), *Preventing Corruption in Public Procurement*.
5. F. T. Liu, K. M. Ting, Z.-H. Zhou, "Isolation Forest", IEEE ICDM 2008.
6. Project proposal v2 (approved scope) and `docs/security-review.md`.

---

## 2. Overall description

### 2.1 Product perspective
A self-contained three-tier web application: React SPA → FastAPI REST API → PostgreSQL, orchestrated by Docker Compose (one-command reproducible deployment). No external runtime dependencies; data is synthetic, generated with planted ground-truth anomalies for validation.

### 2.2 User classes
| Actor | Authentication | Capabilities |
|---|---|---|
| Public visitor (citizen) | none | browse tenders, contracts, dashboards, risk explanations (read-only) |
| Contractor (bidder) | JWT login | view open tenders; submit/withdraw own bid (one active bid per tender); see own bid while tender open |
| Analyst / Auditor | JWT login | citizen capabilities + collusion-analysis view (C4) |
| Administrator | JWT login | manage tenders/departments/contractors; publish/close tenders; simulate bids; recompute risk; view audit log |

### 2.3 Operating environment
Docker Engine ≥ 24 with Compose v2; any OS. Development verified on Windows 10 + Docker Desktop. Browser: any modern evergreen browser.

### 2.4 Constraints
- Stack fixed by the approved proposal: FastAPI (Python 3.11), React 18 + TypeScript, PostgreSQL 16, Docker, JWT, scikit-learn, Recharts.
- Feature set balanced across the three required categories (data/DB — third-party — complex own logic).
- Solo developer; agile process with four sprints.

### 2.5 Assumptions
- Synthetic data stands in for real ANAC/TED feeds (integration is future work).
- Money values fit `NUMERIC(14,2)`; all timestamps are UTC.

---

## 3. Specific requirements

### 3.1 Functional requirements (as implemented)

**Authentication & authorization**
- **FR-A1** The system shall authenticate users by email + password and issue a signed JWT containing user id, role and expiry (60 min).
- **FR-A2** Passwords shall be stored only as bcrypt hashes.
- **FR-A3** Every state-changing endpoint shall enforce role-based authorization server-side (admin/contractor guards); public data requires no login.
- **FR-A4** Login failures shall return an identical message for unknown user and wrong password (no user enumeration).
- **FR-A5** The system shall refuse to start if the JWT secret is the known development default.

**Tender lifecycle**
- **FR-T1** Admins shall create tenders with external id, department, title, estimated value (>0) and MEAT weights (each 0–100, summing to 100; default 60/20/20).
- **FR-T2** A tender shall follow the state machine `draft → open → awarded | void`; publishing sets `open` and stamps `published_at`.
- **FR-T3** A tender shall be editable and deletable **only in draft** state (fairness: rules are frozen once published).
- **FR-T4** Closing an open tender shall run the awarding engine and either award it (creating the Contract) or void it, persisting a complete `award_trace`.

**Bidding**
- **FR-B1** Only authenticated contractors shall submit bids, and only on open tenders; the bid is bound to the caller's company.
- **FR-B2** A contractor shall have at most one active bid per tender (duplicates rejected with 409 — protects the anomaly statistics from manipulation).
- **FR-B3** Bids shall be validated: price > 0, delivery days 1–3650, quality 0–100.
- **FR-B4 (sealed bids)** While a tender is draft/open, bids shall not be publicly visible: admins see all, a contractor sees only their own, everyone else sees none. After closing, all bids become public.
- **FR-B5** A contractor may withdraw their own bid only while the tender is open.

**Awarding engine (complex C1 + C2)**
- **FR-W1 (C2)** With ≥ 5 bids, the engine shall compute each bid's discount vs. the estimate, trim the top and bottom `ceil(10%·n)` discounts (*taglio delle ali*), compute mean M and standard deviation S of the trimmed set, and flag every bid with discount > M + 2S as abnormally low; flagged bids are excluded from ranking but remain visible with the reason. With < 5 bids screening is skipped and the skip is recorded.
- **FR-W2 (C1)** Admitted bids shall be scored per criterion normalized to 0–100 (price and time: best offer = 100, others proportional; quality: declared 0–100), combined by the tender's weights, and ranked; ties break by lower price, then earlier submission.
- **FR-W3** Edge cases: no bids or all-excluded → tender void; a single admitted bid may win but the fact is recorded as a risk signal.
- **FR-W4** The full decision trace (discounts, threshold, per-bid normalized scores, ranking, exclusions) shall be persisted and exposed via the API.

**Risk monitoring (D4 + T1 + complex C3)**
- **FR-R1 (D4)** Five rule indicators shall be computed per contract, each returning score + human-readable explanation: single bidder (25); repeated winner in the same department over 24 months (8/14/20); budget overrun ≥10/25/50% (10/15/20); delay ≥30/90/>180 days (5/10/15); price z-score vs ≥5 department peers (|z|≥2→10, >3→20).
- **FR-R2 (T1)** An Isolation Forest (scikit-learn) shall be fitted over all contracts' features (awarded value, overrun ratio, delay days, bidder count; standardized) and produce a per-contract anomaly score in [0,1].
- **FR-R3 (C3)** The fusion shall combine rule scores + ML points (score·20) + awarding-phase flags (awarded-after-exclusions +10), apply the dominance rule (zero rule evidence caps the total at 60 — ancillary signals alone cannot reach "high"), clip to 0–100 and band low ≤30 / medium ≤60 / high.
- **FR-R4** Each contract shall expose its full component breakdown (source, points, explanation) via API and UI.
- **FR-R5** Admins shall be able to recompute all scores on demand.

**Data & dashboard**
- **FR-D1** CRUD for departments and contractors (admin-writes, public reads), with unique-constraint conflicts and referenced-delete attempts reported as 409.
- **FR-D2** Contracts shall be listable with filters (min risk, band, department, contractor), ordered by risk descending.
- **FR-D3** A public dashboard endpoint shall aggregate: risk-band distribution, top contracts by risk, top contractors by awarded value, awarded-vs-final comparison.
- **FR-D4** A synthetic-data generator shall produce a reproducible dataset (fixed seed) with planted scandals as ground truth; an admin "simulate bids" action shall generate plausible bids (including one planted anomaly) on an open tender.

**Collusion analysis (complex C4)**
- **FR-C1** For every pair of contractors sharing ≥ 3 tenders, the system shall compute: co-bidding frequency, pair win share, bid-rotation index (alternation of wins) and cover-bidding rate (losing bid within 4% above the winner), each dampened for small samples.
- **FR-C2** The signals shall combine into a 0–100 suspicion score (weights 15/25/35/25) with bands low < 40 ≤ notable < 70 ≤ suspicious, each component carrying its own explanation.
- **FR-C3** The ranked findings shall be exposed to analysts and administrators only (API + UI view).

**Audit (D6)**
- **FR-L1** The system shall record an audit log entry (actor, action, target, timestamp, payload) for: login, tender create/publish/close, bid submit/withdraw, bid simulation, risk recompute.
- **FR-L2** Admins shall be able to list and filter the audit log.

### 3.2 Non-functional requirements
- **NFR-1 Reproducibility:** the entire system shall start with `docker compose up` on a clean machine; database schema is created automatically (Alembic migrations on startup).
- **NFR-2 Security:** no plaintext passwords; parametrized queries only (ORM); dependencies audited (`pip-audit` clean at release); JWT secret must be externally provided.
- **NFR-3 Explainability:** every automated judgment persists a human-readable explanation (JSONB traces).
- **NFR-4 Testability:** decision algorithms are pure functions (no I/O) covered by unit tests; 22 tests pass.
- **NFR-5 Performance:** interactive responses (<1 s) at demo scale (≈60 contracts); known limits (no pagination, per-contract queries at recompute) are documented for scale-up.
- **NFR-6 Usability:** public data visible with zero configuration or login; risk communicated by color-coded bands with drill-down explanations.

### 3.3 External interfaces
- **REST/JSON API** under `/api/v1` (self-documented via OpenAPI at `/docs`).
- **Web UI** (React SPA) at port 5173; API at 8000; PostgreSQL at 5432.

---

## 4. Main use cases (summary)

| UC | Actor | Flow |
|---|---|---|
| UC1 Browse & inspect risk | Citizen | list contracts → filter by band → open contract → read indicator-by-indicator explanation |
| UC2 Login | Any registered | credentials → JWT → role-dependent UI |
| UC3 Submit bid | Contractor | open tender → submit price/days/quality → bid bound to company (1 per tender) |
| UC4 Run auction | Admin | create tender → publish → (simulate) bids → close → engine screens (C2) + ranks (C1) → contract created, trace stored |
| UC5 Recompute risk | Admin | trigger → indicators + ML + fusion re-run over all contracts |
| UC6 Audit review | Admin | list/filter audit log |

Detailed diagrams: `docs/diagrams/` (use-case, class, component, deployment, 3 sequence, 2 activity).

---

## 5. Architecture summary
Three tiers: React SPA (presentation) → FastAPI (application: routers → services → models) → PostgreSQL (data). The two decision engines are **pure Python modules** (`services/awarding.py`, `services/risk_engine.py`) separated from their **DB adapters** (`awarding_db.py`, `risk_engine_db.py`) — this isolates the graded complex logic and makes it unit-testable. Deployment: three Docker containers with health-ordered startup and automatic migrations. See `docs/diagrams/component.png` and `deployment.png`.

---

## 6. Future work
Live ANAC/TED data ingestion (CSV import pipeline exists as design), PDF report export, pagination and query batching for scale, login rate limiting, token refresh, HTTPS deployment profile, i18n (IT/EN).

---

## Appendix A — Traceability matrix (requirement → implementation → verification)

| Requirement | Implemented in | Verified by |
|---|---|---|
| FR-A1..A5 | `core/security.py`, `core/config.py`, `api/deps.py`, `api/v1/auth.py` | manual API tests; login/401/403 checks |
| FR-T1..T4 | `api/v1/tenders.py`, `schemas/tender.py` | 422/409 smoke tests; live auction demo |
| FR-B1..B5 | `api/v1/bids.py`, `schemas/bid.py`, `api/deps.py::get_optional_user` | sealed/duplicate/withdraw smoke tests |
| FR-W1..W4 | `services/awarding.py`, `services/awarding_db.py` | `tests/test_awarding.py` (7 tests) |
| FR-R1..R5 | `services/risk_engine.py`, `ml_anomaly.py`, `risk_engine_db.py`, `api/v1/contracts.py` | `tests/test_risk_engine.py` (10 tests); planted-scandal ground truth |
| FR-D1..D4 | `api/v1/departments.py`, `contractors.py`, `contracts.py`, `dashboard.py`, `seed/generate_synthetic.py` | API smoke tests; dashboard demo |
| FR-C1..C3 | `services/collusion.py`, `collusion_db.py`, `api/v1/analysis.py` | `tests/test_collusion.py` (5 tests); planted rotation-cartel ground truth (score 100, unique "suspicious") |
| FR-L1..L2 | `services/audit.py`, `api/v1/admin.py` | audit-log smoke test |
| NFR-1 | `docker-compose.yml`, `alembic/` | clean-machine startup |
| NFR-2 | `pip-audit`/`npm audit` runs | "No known vulnerabilities found" (2026-07-02) |
