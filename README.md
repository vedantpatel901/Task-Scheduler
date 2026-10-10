# Task Scheduler

A full-stack web app where users create tasks scheduled for a future time. A background worker runs each task automatically when its time arrives, and the UI shows the live status.

**Quick links:** [Setup](#setup) | [API](#api) | [System design](#system-design) | [Improvements](#improvements-with-more-time) | [AI usage](./AI_USAGE.md)

---

## Stack choice

The assignment lists Django, Celery and DRF. I built the backend with **Node.js and Express** instead, and kept the same architecture.

| Assignment asked for | What I used | Role |
|---|---|---|
| Django + DRF | Node.js + Express 5 | REST API |
| Celery + Redis | BullMQ + Redis | Delayed jobs, retries, background worker |
| Django ORM | Sequelize 6 + migrations | Database access |
| DRF serializers | Zod | Input validation |
| API docs | swagger-ui-express | Docs at `/api/docs/` |
| PostgreSQL | PostgreSQL 16 (Docker) | Database |
| React 18.3.1+ | React with Vite (JavaScript) | Frontend |

---

## Features

- Create a scheduled task (title, optional description, future date and time)
- List tasks, with an optional filter by status
- Mark a task as completed
- A background worker executes tasks at the scheduled time
- Retry with exponential backoff (3 attempts) for failed tasks
- The UI polls the API every 5 seconds, so status changes appear without a refresh
- Swagger API docs at `/api/docs/`

---

## System design

### Architecture

```mermaid
flowchart LR
    UI["React dashboard<br/>polls every 5 seconds"] -->|HTTP JSON| API["Express API<br/>route, validate, controller,<br/>service, repository"]
    API -->|"1. save task as PENDING"| DB[("PostgreSQL<br/>source of truth")]
    API -->|"2. add delayed job"| Q[("Redis<br/>BullMQ queue")]
    Q -->|"3. job becomes due"| W["Worker"]
    W -->|"4. set EXECUTED or FAILED"| DB
```

### Life of one task

```mermaid
sequenceDiagram
    participant U as React UI
    participant A as Express API
    participant D as PostgreSQL
    participant Q as Redis BullMQ
    participant W as Worker

    U->>A: POST /api/tasks
    A->>A: validate input with Zod
    A->>D: INSERT task as PENDING
    A->>Q: add delayed job
    A-->>U: 201 Created
    Note over Q,W: time passes until scheduledAt
    Q->>W: job is due
    W->>D: claim task, PENDING to PROCESSING
    W->>D: set EXECUTED
    U->>A: GET /api/tasks (poll every 5s)
    A->>D: read tasks
    A-->>U: task is now EXECUTED
```

### Task statuses

```mermaid
stateDiagram-v2
    [*] --> PENDING: task created
    PENDING --> PROCESSING: worker claims it
    PROCESSING --> EXECUTED: success
    PROCESSING --> PENDING: failed, retry left
    PROCESSING --> FAILED: last attempt failed
    PENDING --> COMPLETED: user completes
    EXECUTED --> COMPLETED: user completes
    COMPLETED --> [*]
    FAILED --> [*]
```

| Status | Meaning | Set by |
|---|---|---|
| `PENDING` | Waiting for its scheduled time (also while a retry is waiting) | API, worker |
| `PROCESSING` | The worker is running it right now | Worker |
| `EXECUTED` | The worker finished the task | Worker |
| `FAILED` | All 3 attempts failed | Worker |
| `COMPLETED` | The user marked it as done | User |

### Backend layers

Each layer has one job and only talks to the next one.

```mermaid
flowchart LR
    R[Route] --> V[validate middleware] --> C[Controller] --> S[Service] --> Repo[Repository] --> DB[(PostgreSQL)]
    V -. bad input .-> E[errorHandler]
    S -. business rule broken .-> E
```

| Layer | Job |
|---|---|
| Route | Maps a URL and method to a controller, and attaches validation |
| `validate` middleware | Checks input with Zod, trims and converts values, throws 400 on bad input |
| Controller | Reads the request, calls the service, sends the response |
| Service | Business rules (404, 409) and scheduling the job |
| Repository | The only code that touches Sequelize |
| `errorHandler` | Turns any thrown `AppError` into one consistent JSON response |

### Design decisions

- **PostgreSQL is the source of truth. Redis only triggers execution.** If Redis is wiped, the task data is still safe.
- **The queue survives restarts.** Unlike `setTimeout`, delayed jobs live in Redis, so a server restart doesn't lose them.
- **The worker claims a task atomically.** It runs `UPDATE ... WHERE id = ? AND status = 'PENDING'`. Only one worker can win, so a task never runs twice, and a task the user already completed is skipped.
- **Executed and completed are different.** `EXECUTED` means the system ran it. `COMPLETED` means the user acknowledged it.
- **Retries use BullMQ** (`attempts: 3`, exponential backoff starting at 5 seconds). The task returns to `PENDING` between attempts and ends as `FAILED` after the last one.
- **Polling instead of WebSockets.** It is simple and enough for this scale.

---

## API

Base URL: `http://localhost:3000/api`

Interactive docs: `http://localhost:3000/api/docs/`

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| POST | `/tasks` | Create a scheduled task | 201 | 400 |
| GET | `/tasks` | List tasks. Optional `?status=PENDING` | 200 | 400 |
| PATCH | `/tasks/:id/complete` | Mark a task completed | 200 | 400, 404, 409 |
| GET | `/health` | Server check | 200 | |

**Create a task**

```json
POST /api/tasks
{
  "title": "Call dentist",
  "description": "About the appointment",
  "scheduledAt": "2026-10-10T18:30:00+05:30"
}
```

**Error responses always have the same shape**

```json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "field": "title", "message": "..." }]
}
```

---

## Project structure

```
Scheduler/
├── docker-compose.yml          PostgreSQL and Redis
├── Backend/
│   ├── .env.example
│   ├── .sequelizerc
│   └── src/
│       ├── config/             env values and database connection
│       ├── migrations/         Tasks table
│       ├── models/             Sequelize model
│       ├── enums/              task status values
│       ├── validators/         Zod schemas
│       ├── middlewares/        validate, notFound, errorHandler
│       ├── repositories/       database queries
│       ├── services/           business logic
│       ├── controllers/        request and response handling
│       ├── routes/             URL to controller mapping
│       ├── queue/              BullMQ queue and Redis connection
│       ├── workers/            job processor and worker entry point
│       ├── docs/               Swagger (OpenAPI) document
│       ├── utils/              AppError
│       ├── app.js              Express app
│       └── index.js            server entry point
└── Frontend/
    ├── .env.example
    └── src/
        ├── api/                fetch calls to the backend
        ├── App.jsx             dashboard: form, filters, task list, polling
        └── App.css
```

---

## Setup

**Requirements:** Node.js 20 or newer, Docker Desktop, Git.

### 1. Start PostgreSQL and Redis

From the project root:

```bash
docker compose up -d
docker compose ps
```

PostgreSQL is exposed on **port 5433** (not 5432), so it doesn't clash with a PostgreSQL already installed on the host machine.

### 2. Start the backend

```bash
cd Backend
cp .env.example .env
npm install
npx sequelize-cli db:migrate
npm run dev
```

### 3. Start the worker (second terminal)

```bash
cd Backend
npm run worker
```

### 4. Start the frontend (third terminal)

```bash
cd Frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173

### Environment variables

`Backend/.env` (the values match `docker-compose.yml`):

```
PORT=3000
DB_USER=scheduler
DB_PASSWORD=scheduler
DB_NAME=scheduler
DB_HOST=127.0.0.1
DB_PORT=5433
REDIS_URL=redis://localhost:6379
```

`Frontend/.env`:

```
VITE_API_URL=http://localhost:3000/api
```

### What must be running

| Part | Needed for |
|---|---|
| Docker (PostgreSQL and Redis) | Storing tasks and holding the queue |
| Backend API | The UI and Postman |
| Worker | Executing tasks at the scheduled time |
| Frontend | Viewing tasks. The browser does **not** need to stay open for tasks to execute |

---

## How to try it

1. Open the UI, click **In 1 min**, type a title and click **Add task**. It shows as `PENDING`.
2. Wait a minute. The worker terminal prints `Reminder fired: <title>` and the badge becomes `EXECUTED` by itself.
3. Click **Mark completed**. It becomes `COMPLETED`.
4. **To see retries,** create a task whose title contains the word `fail`. The worker deliberately throws an error for these titles (a demo hook). It retries after about 5 and 10 seconds, and the task ends as `FAILED` with the error shown.
5. **To see the race protection,** complete a `PENDING` task before its time. The worker skips it later and it stays `COMPLETED`.

---

## Tests

Automated tests are **not implemented yet**. I checked the three APIs, the worker, retries and the race case manually with Postman and the UI. Tests are the first item under improvements.

---

## Implementation notes

- Task times are stored as UTC timestamps. The browser shows them in local time.
- The worker's "execution" is currently a log line plus the status change. The place to add a real action such as email or push is marked in the worker's processor file.
- `.env` files are ignored by Git. Use the `.env.example` files as templates.

## Known limitations

- No automated tests yet
- No authentication or per-user tasks
- No rate limiting
- The API and worker have no Dockerfile. Only PostgreSQL and Redis run in Docker
- If the worker crashes in the middle of a task, that task stays in `PROCESSING`
- If Redis loses its data, queued jobs are lost (the tasks themselves remain in PostgreSQL)
- The list endpoint returns all tasks, with no pagination

---

## Improvements with more time

1. **Tests:** Jest and Supertest for the API (repository mocked), worker tests for success, retry and failure, and coverage reports
2. **Docker:** Dockerfiles for the API, worker and frontend, and one `docker compose up` for the whole stack
3. **Authentication:** JWT login so each user sees only their own tasks
4. **Rate limiting** with `express-rate-limit`, backed by Redis
5. **Crash recovery:** a sweeper that resets tasks stuck in `PROCESSING`, and a startup job that re-queues `PENDING` tasks missing from Redis
6. **Real notifications:** email or push from the worker, with provider failures handled by the retry logic
7. **Live updates** with Server-Sent Events or WebSockets instead of polling
8. **Pagination** on the list endpoint
9. **Recurring tasks** with BullMQ repeatable jobs, plus cancel and reschedule
10. **Observability:** structured logging with pino, metrics, and Bull Board to inspect the queue
11. **Optimistic UI updates** for the complete button, and TypeScript across the project

---

## What I learned

> Edit this section so every line is true for you before submitting.

- How a delayed job queue works: the task is stored in the database, and the queue only triggers its execution at the right time, even after a restart
- Why the worker must be a separate always-on process, and why the browser does not need to stay open
- Making the worker safe with an atomic status update, so a task cannot run twice or overwrite what the user did
- Retries with exponential backoff, and how `attemptsMade` decides between a retry and a final failure
- A layered backend (route, middleware, controller, service, repository) where each layer has one job
- Validating input with Zod, and centralizing errors with a custom `AppError` and one error handler
- Sequelize migrations, and using the Sequelize CLI in a CommonJS project
- Running PostgreSQL and Redis with Docker Compose, and fixing a port clash with a local PostgreSQL
- React state and effects: loading data with `useEffect`, polling with `setInterval`, and cleaning up the timer
- Documenting an API with OpenAPI and Swagger UI

---

## AI tool usage

See [AI_USAGE.md](./AI_USAGE.md).
