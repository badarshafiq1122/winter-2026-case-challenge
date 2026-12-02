# Homage Smart Matching & Assignment API

A simplified version of Homage's care professional matching and assignment system.  
Built with Node.js 26, TypeScript, Express 5, and MongoDB.

---

## Getting started

**With Docker (recommended):**

```sh
cp .env.example .env                                    # configure env vars
docker compose -f ops/docker-compose.yml up -d mongo   # start MongoDB
npm install
npm run seed    # load sample data into MongoDB
npm start       # server on http://localhost:3000
```

**Without Docker** (requires a local MongoDB instance):

```sh
cp .env.example .env   # then edit MONGO_URL / PORT if needed
npm install
npm run seed
npm start
```

**Type-check only:**

```sh
npm run typecheck
```

Once the server is running, open **http://localhost:3000** in your browser to access the frontend UI.

---

## API

### Match — find eligible care professionals for a visit

```
POST /visits/:visitId/match
```

Returns a ranked list of care professionals who:
- Offer all services required by the care recipient
- Are available on the visit's day of week
- Have no conflicting assigned visits at that time

Ranked by:
1. Number of previous visits to this care recipient (familiarity)
2. Proximity to the care recipient's address (closer = higher)

**Example:**
```sh
curl -X POST http://localhost:3000/visits/003/match
```

---

### Assign — assign a care professional to a visit

```
POST /visits/:visitId/assign
Content-Type: application/json

{ "cpId": "<care_professional_id>" }
```

Assigns the CP to the visit and notifies them via email using `notify.ts`.  
The assignment is persisted regardless of notification outcome.

**Example:**
```sh
curl -X POST http://localhost:3000/visits/003/assign \
  -H "Content-Type: application/json" \
  -d '{"cpId": "<id from match response>"}'
```

---

## Project structure

```
src/
├── index.ts              # Express entry point, route registration
├── seed.ts               # Loads sample data from docs/ into MongoDB
├── notify.ts             # Third-party notification service (do not modify)
├── models/
│   ├── CareProfessional.ts
│   ├── CareRecipient.ts
│   └── Visit.ts
└── routes/
    ├── match.ts          # POST /visits/:visitId/match
    └── assign.ts         # POST /visits/:visitId/assign
docs/
├── cp profile.MD         # Care professional sample data
├── cr profile.MD         # Care recipient sample data
└── visit.MD              # Visit sample data (SGT times)
ops/
└── docker-compose.yml    # App + MongoDB
```

---

## Assumptions

1. **Postal code → coordinates**: No live geocoding API is used. Coordinates are approximated from Singapore's postal district map (first 2 digits of postal code). Accuracy is sufficient for proximity ranking across Singapore's districts; it would not be accurate enough for block-level ranking.

2. **Visit duration**: Derived from each care recipient's scheduled timeslot (e.g. 08:00–09:00 = 60 minutes). The visit document does not carry a separate duration field in the sample data.

3. **Conflict detection**: A CP is considered unavailable if they have an existing assigned visit whose time window `[start, start + duration)` overlaps with the new visit's window. Visits with the same start time or any overlap are excluded.

4. **Service matching**: The CR's required services must all be present in the CP's service list (`$all` query). A CP who can do more than what is required is still eligible.

5. **Day of week**: Derived from the visit's datetime in Singapore time (SGT, UTC+8). CP availability is stored as 3-letter abbreviations (`Mon`, `Tue`, …) matching the docs.

6. **Pre-assigned visits**: Visits 001 (Xavier Tan) and 002 (Nurul Huda) are seeded as `assigned` as per the sample data. All other visits are seeded as `unassigned`.

7. **notify.ts reliability**: `NetworkError` is treated as transient and retried up to 3 times with linear backoff. `InvalidInboxError` is permanent and not retried. In both failure cases the assignment still succeeds — the notification outcome is reported separately in the response.

8. **Datetime storage**: All datetimes are stored in UTC. The sample visit data is in SGT (UTC+8) and is converted during seeding.

---

## LLM / GenAI disclosure

This solution was built with the assistance of **Claude Code** (Anthropic), using the model **`claude-sonnet-4-6`** running inside the Claude Code CLI and VS Code extension.

The AI was used for:
- Generating boilerplate (Mongoose schemas, Express route handlers)
- Writing the Haversine distance function
- Fixing TypeScript strict-mode import errors (`verbatimModuleSyntax`)

All logic — matching algorithm, conflict detection, ranking criteria, notify.ts retry strategy — was designed and reviewed by the author. The author can explain and walk through every part of the code independently.

---

## What would break at scale, and how to fix it

### 1. Conflict detection is O(n) per candidate CP

The current implementation queries MongoDB once per candidate CP to check for conflicting visits. With thousands of CPs this becomes many sequential queries.

**Fix**: Use a single aggregation pipeline or indexed query to find all CPs who have a conflicting visit, then subtract them from the candidate pool in one round trip.

### 2. Proximity ranking uses approximate postal-district coordinates

The current coordinates are district-level approximations. At scale, real geocoding (e.g. Singapore's OneMap API) would be needed for block-level accuracy.

**Fix**: Geocode addresses at CP/CR creation time and store precise coordinates. Use MongoDB's `$geoNear` aggregation stage to push proximity filtering and sorting into the database, eliminating the in-process Haversine loop.

### 3. notify.ts has a 20% failure rate with no queue

Retrying synchronously in the request handler means slow responses when the notification service is degraded. If the server restarts mid-retry, the notification is lost.

**Fix**: Publish notification jobs to a durable queue (e.g. BullMQ + Redis). A separate worker process consumes the queue, retries with exponential backoff, and dead-letters permanently failed jobs for ops review. The API responds immediately after assigning.

### 4. No tenant isolation

All data is in a single MongoDB database with no tenant boundary. Adding a second organisation immediately leaks data between tenants.

**Fix**: Add a `tenantId` field to every document and enforce it at the middleware layer — extract `tenantId` from a JWT or API key, then inject it into every query automatically via a Mongoose plugin or service layer wrapper. For stronger isolation, separate MongoDB databases per tenant can be used at the cost of connection pool overhead.
