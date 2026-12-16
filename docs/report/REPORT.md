# Public Procurement Risk Monitoring System — with Tender Awarding Mechanism

**Software Engineering and OOP — Project Report**
**Student:** Murad Zhumabekov · **Supervisor:** Prof. Salvatore Distefano
**University of Messina** · July 2026

---

## Table of contents
1. Introduction
2. Development process: Agile / Scrum
3. Requirements analysis
4. Architecture and design
5. Functionality categorization
6. Sprint 1 — Foundations
7. Sprint 2 — Procurement lifecycle & awarding engine
8. Sprint 3 — Risk layer
9. Sprint 4 — GUI, diagrams & security hardening
10. Complex functionalities in detail (C1, C2, C3)
11. OOP concepts used
12. Testing and validation
13. Security analysis
14. Limitations and future work
15. Conclusions
16. References
Appendix A — How to run · Appendix B — Deliverables

---

## 1. Introduction

Public procurement is where public money meets private suppliers — and where a large share of corruption risk concentrates. Procurement data is often technically public yet practically opaque: fragmented, unexplained, unreadable for citizens.

This project builds a web platform that does two things end-to-end:

1. **Runs** the procurement lifecycle: a department publishes a tender, companies submit sealed bids, and an **awarding engine** selects the winner algorithmically — screening out statistically implausible ("abnormally low") offers using a method inspired by Italian procurement law, then ranking the rest by weighted multi-criteria (MEAT) scoring.
2. **Monitors** the resulting contracts: five rule-based red-flag indicators, a machine-learning anomaly detector and awarding-phase evidence are **fused** into an explained 0–100 risk score per contract, browsable by anyone without login.

The system's design principle is **"no unexplained judgments"**: every automated decision — a bid's score, an exclusion, an anomaly flag, a risk band — persists a human-readable explanation of how it was computed. A transparency tool must itself be transparent.

The full stack is: **FastAPI** (Python 3.11) REST backend, **PostgreSQL 16**, **React 18 + TypeScript** SPA, orchestrated by **Docker Compose**; JWT authentication; scikit-learn for the ML component; Recharts for dashboards; PlantUML for design diagrams.

## 2. Development process: Agile / Scrum

### 2.1 Why agile
The requirements evolved mid-project: after supervisor feedback, the scope grew from a passive monitoring dashboard to a full lifecycle simulator with an awarding engine. A plan-driven (waterfall) process would have priced that change as a failure of the initial specification; an agile process absorbs it as the normal course of events. Working solo with a hard exam deadline, I needed: short feedback loops, a permanently runnable increment, and re-planning at fixed points — which is what Scrum's sprint cadence provides.

### 2.2 Scrum, adapted to one person
Scrum formally defines three roles (Product Owner, Scrum Master, Developers), three artifacts (Product Backlog, Sprint Backlog, Increment) and five events. As a solo developer I collapsed the roles (the supervisor's feedback acting as Product-Owner input) and kept the artifacts and the cadence:

- **Product backlog**: the categorized feature list from the approved proposal (D1–D7, T1–T5, C1–C4).
- **Sprints**: four, each with a goal, a sprint backlog with story-point estimates, and a Definition of Done (working code + passing tests + logged decision record).
- **Review/retrospective**: at each sprint boundary I verified the increment end-to-end (smoke tests via the API and UI) and recorded what to change in the next sprint — all captured in a dated decisions log kept throughout development.
- **Burndown charts**: story points remaining per working session, reported per sprint below.

### 2.3 Estimation
Backlog items were estimated in story points (1 ≈ half a working hour of focused solo work, including testing). Totals: Sprint 1 = 25, Sprint 2 = 22, Sprint 3 = 23, Sprint 4 = 26 (96 points overall).

## 3. Requirements analysis

The complete SRS with numbered functional and non-functional requirements and a traceability matrix is in `docs/SRS.md`. Summary:

**Actors:** public visitor (no login, read-only), contractor (bids), analyst, administrator (lifecycle + data management + audit).

**Core functional areas:** JWT authentication and role-based authorization · tender lifecycle with a state machine (draft → open → awarded/void) and immutability after publication · sealed bidding (one active bid per contractor per tender; bids hidden until closing) · awarding engine (C2 anomaly screening + C1 MEAT ranking + full decision trace) · risk monitoring (5 indicators + Isolation Forest + fusion with a dominance rule) · public dashboard aggregations · audit logging of all significant actions · synthetic data generation with planted ground truth.

**Key non-functional requirements:** one-command reproducibility (`docker compose up`, automatic migrations); no plaintext passwords; ORM-only data access; explainability of every automated judgment; pure, unit-tested decision algorithms; clean dependency audit.

![Use case diagram](../diagrams/use-case.png)

## 4. Architecture and design

The system is a classic **three-tier architecture**:

- **Presentation** — React SPA: pages (Dashboard, Contracts, Tenders, Admin), an auth context holding the JWT, an axios client that attaches the token to every request.
- **Application** — FastAPI: routers (HTTP concerns) → services (business logic) → models (persistence). Authorization is enforced by injectable dependencies (`require_admin`, `require_contractor`, `get_optional_user`).
- **Data** — PostgreSQL 16: nine tables, enum-constrained states, `NUMERIC(14,2)` for money, `JSONB` for explanation traces; schema versioned by Alembic migrations applied automatically at startup.

The single most important design decision: the two decision engines are **pure Python modules** — `services/awarding.py` (C1+C2) and `services/risk_engine.py` (D4+C3) use only the standard library, take plain data in and return plain data out. Their **database adapters** (`awarding_db.py`, `risk_engine_db.py`) do all the I/O. Consequences: the graded complex logic is unit-testable in isolation (17 tests, no database needed), independently explainable, and reusable.

![Component diagram](../diagrams/component.png)
![Deployment diagram](../diagrams/deployment.png)
![Class diagram](../diagrams/class.png)

## 5. Functionality categorization

As required, features are balanced across the three categories (fair self-assessment):

| Category | Features |
|---|---|
| **Data / DB-oriented** | CRUD for all entities (D1); filtered contract/tender queries (D2); the five rule indicators — threshold formulae (D4); contractor aggregations on the dashboard (D5); audit logging (D6); role-based access control (D7) |
| **Third-party services** | scikit-learn Isolation Forest anomaly detection (T1); python-jose/passlib JWT + bcrypt (T2); Recharts dashboards (T3); Docker Compose (T5) |
| **Complex — own algorithmic logic** | MEAT awarding engine (C1); abnormally-low offer detection per Italian law (C2); multi-source risk fusion with dominance rule (C3); collusion-pattern detection over the bidding history (C4) |

Not implemented (declared future work): CSV import pipeline (D3), PDF export (T4).

---

## 6. Sprint 1 — Foundations

**Goal:** a reproducible skeleton — three containers running, the full data model migrated, authentication working, first CRUD endpoints.

**User stories**
- *As a developer, I want the whole stack to start with one command, so that every increment is demonstrable on any machine.*
- *As a user, I want to log in and receive a token, so that the system knows my role.*
- *As an administrator, I want to manage departments and contractors, so that master data exists for tenders.*

**Sprint backlog (25 pts)**

| Item | Pts | Done |
|---|---|---|
| Docker Compose skeleton (Postgres + FastAPI + React, healthchecks) | 7 | ✅ |
| SQLAlchemy data model — 9 entities + 6 enums; initial Alembic migration; auto-migrate on startup | 8 | ✅ |
| JWT auth: bcrypt hashing, login, `/me`, role guards; seeded demo users | 5 | ✅ |
| Departments + Contractors CRUD (409 conflict handling) | 4 | ✅ |
| Git/GitHub setup | 1 | ✅ |

**Implementation highlights.** The `Tender ↔ Bid` circular foreign key (a tender records its winning bid; every bid references its tender) required `use_alter` so the migration creates both tables before adding the second constraint. Money fields use `NUMERIC(14,2)` — binary floats are unacceptable for currency. CORS needed both `localhost` and `127.0.0.1` origins (a browser treats them as different origins even on one machine).

**Testing.** Migration verified against the live database (`\dt`, `\d bids`); CRUD cycle exercised end-to-end (201/200/404/409/204); auth verified for the 401 (no token) / 403 (wrong role) / 201 (admin) triple.

**Review.** Increment: skeleton + schema + auth + 2 CRUD modules, all reachable via OpenAPI `/docs`.

**Retrospective.** *Went well:* the compose-first approach paid off immediately — every later feature was testable in a production-like environment. *To improve:* the calendar gap mid-sprint (other coursework) compressed later sprints; mitigated by strict prioritization of the complex features. *Lesson:* Docker anonymous volumes can shadow rebuilt images (`node_modules`) — documented for the team-of-one.

![Burndown Sprint 1](img/burndown-sprint1.png)
![Login sequence](../diagrams/sequence-login.png)

---

## 7. Sprint 2 — Procurement lifecycle & awarding engine

**Goal:** the beating heart — tenders, sealed bids, and the awarding engine (C1+C2) closing the loop from tender to contract.

**User stories**
- *As an administrator, I want to publish a tender with award-criteria weights, so that companies can compete under known rules.*
- *As a contractor, I want to submit a bid on an open tender, so that my offer participates in the award.*
- *As the system, I want to screen abnormally low offers and rank the rest by weighted criteria, so that the award is fair, lawful and explainable.*

**Sprint backlog (22 pts)**

| Item | Pts | Done |
|---|---|---|
| Tenders CRUD + `publish` state transition | 4 | ✅ |
| Bid submission / listing / withdrawal, bound to the authenticated contractor | 4 | ✅ |
| **C2** abnormally-low detection (*taglio delle ali*, threshold M + 2S) | 4 | ✅ |
| **C1** MEAT normalization + weighting + ranking + tie-breaks | 4 | ✅ |
| 7 unit tests on hand-crafted bid sets | 3 | ✅ |
| `close` endpoint: engine → bids updated → tender awarded/void → Contract created; `simulate-bids` demo helper | 3 | ✅ |

**Implementation highlights.** The engine is a pure module operating on `BidInput` dataclasses; the DB adapter converts rows in, persists results out (per-bid normalized scores, rank, exclusions, and the tender-level `award_trace` JSONB). A live demo produced a memorable validation: with weights 60/20/20 the *cheapest admitted bid did not win* — a slightly costlier bid with better delivery and quality outranked it. That is MEAT behaving exactly as designed, and the planted 40%-discount bid was excluded by C2 with the full statistical trace recorded.

**Testing.** `tests/test_awarding.py`: no bids → void; single bid → awarded + flagged; <5 bids → screening skipped; the abnormal bid is excluded and cannot win; price- and quality-dominant weights select the right winners; ties break on price. All 7 green.

**Review.** Increment: a complete auction runnable via API — create → publish → bid → close → Contract row in the database.

**Retrospective.** *Went well:* the pure-function design made the algorithm effortless to test — every edge case is one function call. *To improve:* bid visibility during the open phase was left public "for later"; this was correctly flagged and fixed as a security issue in Sprint 4 (sealed bids).

![Burndown Sprint 2](img/burndown-sprint2.png)
![Awarding sequence](../diagrams/sequence-awarding.png)
![Awarding activity](../diagrams/activity-awarding.png)

---

## 8. Sprint 3 — Risk layer

**Goal:** score every awarded contract for corruption risk — rules (D4), machine learning (T1) and fusion (C3) — over a realistic dataset with known ground truth.

**User stories**
- *As a citizen, I want each contract's risk explained signal-by-signal, so that I can judge the evidence myself.*
- *As an analyst, I want statistically anomalous contracts surfaced even when no single rule fires, so that novel patterns are not missed.*
- *As an administrator, I want to recompute all scores after data changes.*

**Sprint backlog (23 pts)**

| Item | Pts | Done |
|---|---|---|
| **D4**: five indicator formulae with explanations | 4 | ✅ |
| **C3**: fusion (rules + ML + award flags), dominance rule, banding | 4 | ✅ |
| 10 unit tests (indicator bands + fusion + dominance) | 2 | ✅ |
| DB adapter: context gathering (bid counts, department peers, 24-month wins), persistence of `Indicator` + `RiskScore` | 4 | ✅ |
| **T1**: Isolation Forest pipeline (feature engineering → StandardScaler → fit → [0,1] scores) | 3 | ✅ |
| Contracts API with risk filters + full breakdown; dashboard aggregation endpoint | 4 | ✅ |
| Synthetic generator: 63 contracts, 3 planted scandal archetypes, fixed seed | 2 | ✅ |

**Implementation highlights.** The fusion's **dominance rule** encodes the project's ethics: with zero rule evidence, ancillary signals (ML, award flags) can raise concern but can never push a contract into the "high" band on their own — an unexplainable model must not condemn a contract without corroborating, explainable evidence. Ground-truth validation worked: the planted single-bidder/overrun scandal and the price-outlier scandal surfaced as the only two "high" contracts (78 and 83 → 97 and 83 after ML), with every contributing signal explained; distribution 2 high / 13 medium / 48 low.

**Testing.** `tests/test_risk_engine.py`: every indicator band pinned by a hand-computed case; fusion sums and bands; *ML-alone-cannot-reach-high* asserted explicitly. 17 tests total now pass.

**Review.** Increment: `GET /contracts?min_risk=61` returns the planted scandals, each fully explained down to "+20 — awarded value is +17.8σ from the department average".

**Retrospective.** *Went well:* pre-gathering context into a plain dataclass kept the statistics pure and testable. *To improve:* per-contract queries during recompute are O(n²)-flavored — acceptable at 63 contracts, documented as a scale-up limit (batching + indexes).

![Burndown Sprint 3](img/burndown-sprint3.png)
![Risk scoring sequence](../diagrams/sequence-risk-scoring.png)
![Risk fusion activity](../diagrams/activity-risk-fusion.png)

---

## 9. Sprint 4 — GUI, diagrams & security hardening

**Goal:** make everything visible (React SPA), produce the design documentation, and harden the system based on a structured security review.

**User stories**
- *As a citizen, I want a color-coded contract browser and dashboard, so that risk is understandable at a glance.*
- *As an administrator, I want to run a complete auction from the browser, so that the awarding engine is demonstrable live.*
- *As the examiner, I want the design documented in standard UML.*
- *As the operator, I want known vulnerabilities identified and fixed.*

**Sprint backlog (26 pts)**

| Item | Pts | Done |
|---|---|---|
| Frontend foundation: axios client + JWT interceptor, AuthContext, routing, layout | 4 | ✅ |
| Pages: Login, Contracts (risk filter + badges), Contract detail (component-by-component breakdown) | 4 | ✅ |
| Dashboard (Recharts: risk donut, top contractors, awarded-vs-final) | 3 | ✅ |
| Tenders list/detail with live publish → simulate → close controls; Admin page | 4 | ✅ |
| 9 PlantUML diagrams (use-case, class, component, deployment, 3 sequence, 2 activity) | 4 | ✅ |
| Security review + Tier-1 fixes (below) + audit logging (D6) | 7 | ✅ |

**Security work (summary; full document: `docs/security-review.md`).** Dependency audits (`pip-audit`, `npm audit`) found vulnerable versions of python-jose, python-multipart and starlette — all upgraded; final backend audit: **"No known vulnerabilities found."** Code-level fixes: **sealed bids** enforced (until closing: admin sees all, a contractor only their own, the public none — after closing everything is public); **one active bid per contractor per tender** (duplicates could manipulate the C2 anomaly statistics); **tenders frozen after publication** (the rules of the game cannot be changed once bidding starts); input validation (price > 0, weights must sum to 100, …); startup refuses a default JWT secret; referenced deletes return 409 instead of a server error; and **audit logging** (D6) was implemented — login, tender lifecycle, bids, simulations and recomputes are recorded and admin-listable.

**Testing.** All 17 unit tests re-run green on the upgraded dependency stack; each fix verified by targeted API tests (422 on invalid weights, 409 on duplicate bid, empty list for anonymous bid queries on open tenders, populated audit trail).

**Review.** Increment: the complete demo — log in, create a tender, publish, simulate six bids, close, watch the anomalous bid get excluded and the contract appear with its explained risk score, all in the browser.

**Retrospective.** *Went well:* doing the security review before the report meant the paper documents the hardened system, not an apology. *To improve:* sealed-bid semantics should have been a requirement from Sprint 2, not a retrofit — recorded as the project's main process lesson.

![Burndown Sprint 4](img/burndown-sprint4.png)

---

## 10. Complex functionalities in detail

### 10.1 C2 — Abnormally low offer detection
Given bids on a tender with estimated value E: compute each bid's discount `d = (E − price)/E`; if fewer than 5 bids, skip (recorded). Otherwise sort discounts, remove the top and bottom `ceil(0.10·n)` (*taglio delle ali* — trimming prevents the outliers themselves from dragging the statistics), compute mean M and population standard deviation S of the trimmed set, set threshold `M + 2S`, and flag every bid with `d > threshold`. Flagged bids are excluded from ranking but remain visible with their reason. This mirrors the automatic-exclusion mechanism of D.Lgs. 36/2023 (art. 110, Allegato II.2), simplified with configurable parameters. Edge cases: ties at the trim boundary, identical discounts (S = 0 → nothing flagged), all-flagged (tender void).

### 10.2 C1 — MEAT awarding
For admitted bids: normalize each criterion to 0–100 — price and delivery time are lower-is-better (`best/value·100`), quality is a declared 0–100 score; combine with the tender's weights (`Σ(wᵢ·normᵢ)/Σw`); rank descending; break ties by lower price, then earlier submission. The winner's bid becomes the Contract (planned end = start + promised days). The complete trace — per-bid criterion scores, weights, ranking, exclusions — is persisted as `award_trace`.

### 10.3 C4 — Collusion-pattern detection
For every pair of contractors sharing ≥ 3 tenders, four cartel fingerprints are computed over their joint history: **co-bidding frequency** (how often they meet), **pair win share** (when they meet, one of them usually wins), **bid-rotation index** (the alternation rate of wins between the two — the classic "taking turns" cartel pattern) and **cover-bidding rate** (the losing member's bid within 4% above the winner — simulated competition). Each signal is dampened for small samples (an alternation over two wins is noise; over six it is a pattern; win share is scaled by the number of meetings). The weighted combination (15/25/35/25) yields a 0–100 suspicion score with bands low/notable/suspicious (thresholds 40/70, calibrated so that chance patterns in a ~10-company market stay below "suspicious"). Validation against ground truth: the synthetic dataset plants a two-company rotation cartel (6 meetings, alternating winners, +3% cover bids); the detector ranks exactly that pair first with score 100 — the only "suspicious" finding — while random pairs stay at "notable" or below. Five dedicated unit tests cover the rotation, domination, innocent-pair and small-sample cases.

### 10.4 C3 — Risk fusion
Inputs per contract: (a) the five D4 indicator scores; (b) the Isolation Forest anomaly score scaled to 0–20 points; (c) awarding-phase evidence (+10 if the contract was awarded in a tender where bids were excluded as abnormally low). Sum, then apply the **dominance rule**: if the rule evidence is zero, cap the total at 60 (medium) — ancillary signals alone cannot produce "high". Clip to 0–100; band low ≤ 30 < medium ≤ 60 < high. Output includes a component-by-component breakdown, each with its own explanation string.

## 11. OOP concepts used

| Concept | Where in this project |
|---|---|
| **Encapsulation / information hiding** | `hashed_password` exists only in the model layer — Pydantic response schemas cannot leak it. The engines expose two functions (`award`, `fuse`); their statistics helpers are module-private (`_discount`, `_normalize_lower_better`). |
| **Inheritance** | All 9 persistence models inherit `Base(DeclarativeBase)`; request/response schemas form hierarchies (`TenderCreate(TenderBase)`, `ContractDetail(ContractRead)`), inheriting fields and validators. |
| **Polymorphism** | Domain enums subclass both `str` and `Enum` — one object serializes as JSON text and type-checks as an enum. The five indicator functions share one signature returning `IndicatorResult`, so the fusion iterates them uniformly. FastAPI serializes any ORM object through the declared `response_model` (duck typing via `from_attributes`). |
| **Abstraction** | `get_db()` abstracts session lifecycle behind a dependency; `ml_anomaly.py` abstracts scikit-learn behind two functions (`build_feature_row`, `fit_and_score`) — the risk layer does not know what model runs. |
| **Composition** | `AwardOutcome` *contains* `BidResult`s; a `Contract` *has* its `RiskScore` and `Indicator`s (SQLAlchemy relationships); dataclasses aggregate context (`ContractRiskInput`). |
| **Exception handling** | `IntegrityError → rollback → HTTP 409` for uniqueness/reference conflicts; `JWTError → 401`; domain guards raise `HTTPException` with precise status codes; startup raises on unsafe configuration. |
| **Concurrency note** | FastAPI runs sync endpoints on a thread pool (Starlette); the stateless JWT design means requests share no session state, keeping concurrent access safe at the application level. |

## 12. Testing and validation

- **Unit tests (22, pytest)** target exactly the graded complex logic, possible only because the engines are pure: `test_awarding.py` (7) pins the C1/C2 edge cases; `test_risk_engine.py` (10) pins each D4 band, fusion sums, and the dominance rule; `test_collusion.py` (5) pins the C4 rotation/domination/innocent/small-sample cases — including a calibration bug the tests themselves caught (win share needed sample-size dampening).
- **Ground-truth validation:** the synthetic generator plants four scandal archetypes with a fixed seed; the risk layer must (and does) surface them — the two engineered "high" contracts are the planted ones, the planted 40%-discount bid is excluded by C2 during the live auction, and the planted rotation cartel is C4's unique "suspicious" finding at score 100.
- **API smoke tests:** scripted curl checks for every security control (401/403/409/422 paths, sealed-bid visibility matrix, audit-trail population).
- **Dependency audits:** `pip-audit` (clean at release) and `npm audit` (one dev-server-only finding, documented).

## 13. Security analysis

Summarized from `docs/security-review.md` (methodology: dependency audits + manual code review; all Tier-1 findings fixed and re-verified):

- **Protected by construction:** SQL injection (ORM-parametrized queries only), XSS baseline (React escaping), CSRF (token in the Authorization header, not cookies), password storage (bcrypt), user enumeration (uniform login error).
- **Found and fixed:** vulnerable dependency versions; public bid visibility during open tenders (sealed-bid rule); duplicate bids (anomaly-statistics manipulation vector); tender mutability after publication; missing input constraints; default-secret startup; unhandled FK-delete errors; missing audit trail.
- **Accepted for scope, documented:** JWT in localStorage (vs. httpOnly-cookie tradeoff), no token revocation before expiry, no login rate limiting, dev-only HTTP, published database port — each with its production remedy stated.

## 14. Limitations and future work
Real data ingestion (ANAC/TED; CSV import pipeline — D3), PDF report export (T4), pagination and batched scoring for large datasets, login rate limiting and token refresh, HTTPS deployment profile, i18n. None of these affect the demonstrated end-to-end behavior; they are the natural next increments.

## 15. Conclusions
The project delivers a complete, reproducible full-stack system in which the two "complex" algorithmic features are not decorative: the awarding engine demonstrably excludes a planted abnormal bid and selects a non-obvious winner (MEAT beating lowest-price), and the risk layer finds exactly the planted scandals while explaining every point of every score. The agile process absorbed a major mid-project scope change (the awarding mechanism) without derailing delivery; the security review turned a student prototype into a defensibly hardened one. The guiding principle held end-to-end: **no unexplained judgments**.

## 16. References
1. Directive 2014/24/EU on public procurement, art. 67, 69.
2. D.Lgs. 31 marzo 2023, n. 36 (Codice dei contratti pubblici), art. 110, Allegato II.2; D.Lgs. 50/2016 art. 97.
3. Fazekas, M., Kocsis, G. (2020). "Uncovering High-Level Corruption: Cross-National Objective Corruption Risk Indicators Using Public Procurement Data." *British Journal of Political Science* 50(1).
4. OECD (2016). *Preventing Corruption in Public Procurement*.
5. Liu, F.T., Ting, K.M., Zhou, Z.-H. (2008). "Isolation Forest." *IEEE ICDM*.
6. DIGIWHIST / opentender.eu — EU Horizon 2020 procurement transparency project.
7. Schwaber, K., Sutherland, J. *The Scrum Guide*.
8. Beck, K. et al. (2001). *Manifesto for Agile Software Development*.

---

## Appendix A — How to run
```bash
git clone https://github.com/jumabekov02/corruption-transparency-system
cd corruption-transparency-system
cp .env.example .env          # set JWT_SECRET_KEY (startup refuses the default)
docker compose up --build     # db + backend (auto-migrates) + frontend
docker compose exec backend python -m app.seed.seed_users          # demo accounts
docker compose exec backend python -m app.seed.generate_synthetic  # 63 contracts + scandals
# UI: http://localhost:5173 · API docs: http://localhost:8000/docs
# admin@demo.local/admin · analyst@demo.local/analyst · contractor@demo.local/contractor
```

## Appendix B — Deliverables
Source code (GitHub) · this report · `docs/SRS.md` · 9 UML diagrams (`docs/diagrams/`, PlantUML sources + renders) · `docs/security-review.md` · 17 automated tests · synthetic dataset generator with ground truth.
