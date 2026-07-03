# Security & Architecture Review

Date: 2026-07-02 · Method: dependency audits (`pip-audit`, `npm audit`) + manual code review.
Severity is judged **for this project's context** (academic demo, not production).

> **STATUS UPDATE (same day): all Tier 1 items FIXED and verified.**
> - Dependencies upgraded (fastapi 0.139 / starlette 1.3.1 / python-jose 3.5.0 / python-multipart 0.0.32 / pytest 9.0.3, pip+wheel upgraded in image) → **`pip-audit`: “No known vulnerabilities found.”**
> - Sealed bids enforced (anon/analyst see nothing while open; contractor sees own; admin sees all) — verified.
> - Duplicate bids blocked (409) — verified.
> - Tenders frozen after publish (PATCH/DELETE → 409) — verified.
> - Input validation added (price>0, days 1–3650, quality 0–100, estimated_value>0, weights sum=100) — verified 422s.
> - JWT fail-fast on default secret at startup.
> - Audit logging (D6) implemented: login, tender create/publish/close, bid submit/withdraw, simulate, recompute + `GET /admin/logs` — verified.
> - FK deletes now return clean 409 — verified.
> The findings below are preserved as the *original* review for the report's security-analysis section.

## 1. Dependency vulnerabilities (measured, not guessed)

### Backend (`pip-audit` inside the container)
| Package | Installed | Finding | Impact here | Action |
|---|---|---|---|---|
| python-jose | 3.3.0 | PYSEC-2024-232/233 (algorithm-confusion, JWT-bomb DoS) | We use HS256 shared-secret so exposure is limited, but the fix is trivial | **Upgrade to ≥ 3.4.0** |
| python-multipart | 0.0.12 | multiple DoS CVEs in multipart parsing | Used only by the login form | **Upgrade to latest** |
| starlette (via FastAPI) | 0.38.6 | several CVEs incl. multipart DoS (CVE-2024-47874) | Web framework core | **Upgrade FastAPI** (pulls patched starlette) |
| pip / wheel / pytest | — | tooling CVEs | Build/dev tooling, not request path | Note only |

### Frontend (`npm audit`)
| Package | Finding | Impact here | Action |
|---|---|---|---|
| esbuild ≤ 0.24.2 (via vite 5) | GHSA-67mh-4wv8-2f99 — dev server can be queried by any website | **Dev-server only**; not in a production build | Defer (vite major upgrade is breaking); document |

## 2. Code-level findings (file → issue → fix)

### Should fix before the defense
1. **Sealed bids are not sealed** — `api/v1/bids.py::list_bids` is public even while a tender is OPEN. A bidder can see competitors' prices and undercut. Contradicts the proposal ("sealed bids") and skews the auction. *Fix: while status=open return only bid count (or own bid); full data after closing.*
2. **Duplicate bids allowed** — `submit_bid` doesn't check for an existing bid by the same contractor on the same tender. One company could submit many bids and **manipulate the C2 anomaly threshold** (its statistics assume independent bidders). *Fix: 409 if an active bid exists.*
3. **Tender mutable after publish** — `update_tender` has no status check: estimated_value/weights can be changed after bids exist or even after award, silently invalidating the recorded decision. *Fix: allow PATCH only in `draft`.*
4. **Missing input validation** — `BidCreate` accepts price ≤ 0, delivery_days ≤ 0, quality outside 0–100; `TenderBase` accepts estimated_value ≤ 0 and unconstrained weights (negative, or not summing to 100). *Fix: Pydantic `Field(gt=0…)` + a weights-sum validator.*
5. **Default JWT secret fallback** — `core/config.py` falls back to a known string if the env var is missing; anyone could forge tokens in that state. *Fix: raise at startup when the default is detected.*
6. **FK deletes return 500** — deleting a department/contractor that is referenced raises an uncaught `IntegrityError`. *Fix: catch → 409, like the create paths already do.*
7. **Audit log (D6) promised but unused** — the `logs` table exists; nothing writes to it. For a *transparency* platform this is the most thematic gap. *Fix: write Log rows on login, publish, close/award, recompute, admin CRUD.*

### Acceptable for scope — but be ready to DISCUSS
- **JWT in localStorage** — readable by JS if an XSS existed (React's escaping is the mitigation). Alternative: httpOnly cookie, which trades XSS exposure for CSRF handling. Know the tradeoff.
- **No token revocation / refresh** — stateless JWT means a stolen token works until expiry (60 min). Tradeoff of statelessness.
- **No login rate limiting** — bcrypt slows brute force but attempts are unlimited. Future: slowapi/lockout.
- **Postgres port 5432 published** with weak dev credentials — convenient for inspection; in production remove the mapping (containers use the internal network) and use strong secrets.
- **/docs public, no HTTPS** — dev conveniences; disable/protect and use TLS in production.

### What is already done RIGHT (say this in the defense)
- **SQL injection: protected** — all queries via SQLAlchemy (parametrized); zero raw SQL.
- **Passwords**: bcrypt (salted, slow); hash never leaves the API (schema separation); uniform login error avoids user enumeration.
- **AuthZ enforced server-side** via FastAPI dependencies (`require_admin`…); the React `RequireAdmin` is UX only — correct design.
- **401 vs 403** used correctly (authentication vs authorization).
- **CSRF**: largely not applicable — token travels in the `Authorization` header, not cookies.
- **Secrets** in `.env`, gitignored; random JWT secret generated.
- **Money as `Numeric`**, unique constraints + 409 conflict handling, enum-constrained states.

## 3. Architecture assessment

### Strengths
- **Layered**: routers → services → models → DB; UI can't reach the DB except through the API contract.
- **Pure algorithm core** (`awarding.py`, `risk_engine.py` — stdlib only) separated from **DB glue** (`*_db.py`): unit-testable, and the graded "complex" logic is isolated and explainable.
- **Schema/model separation** (Pydantic vs SQLAlchemy): API contract ≠ storage; prevents leaking fields.
- **Reproducibility**: one-command compose, auto-migrations, healthcheck-ordered startup, seeded ground truth.
- **Explainability carried through the stack** (JSONB traces → API → UI): the design principle is real, not a slogan.

### Weaknesses (ranked)
1. **No pagination** on list endpoints — returns all rows; fine at 63, breaks at 10k. (Add `limit/offset`, or document as known limit.)
2. **Risk recompute does per-contract queries** (N+1 pattern) and per-contract peer scans — O(n²)-ish. Fine at demo scale; fixable with batched queries + indexes (`tenders.department_id`, `risk_scores.total_score`).
3. **No API-level tests** — 17 unit tests cover the engines, but no `TestClient` integration tests of routes/auth. 2–3 happy-path tests would round it out.
4. **Contractor can't bid via the GUI** — bid submission exists only via API/docs; the proposal's actor table promises it in the UI.
5. **Transaction boundaries scattered** — commits happen in routers and services inconsistently.
6. **No centralized error handler / logging config**; repeated CRUD code across routers.

## 4. Prioritized action plan
**Tier 1 — do before defense (≈ half a day):** dependency bumps + rebuild + tests; input validation; duplicate-bid block; tender freeze after publish; sealed-bid restriction; JWT fail-fast; audit logging; IntegrityError on deletes.
**Tier 2 — if time:** contractor bid form in UI; pagination; 2–3 API integration tests; login rate limiting.
**Tier 3 — document as future work:** HTTPS + deployment hardening, token refresh/revocation, vite major upgrade, CSV import (D3), PDF export (T4), collusion detection (C4).

> These findings are report material: a "Security analysis" subsection (audits run, findings, fixes) reads very well in a retrospective.
