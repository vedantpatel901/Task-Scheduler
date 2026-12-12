# Task Scheduler

A full-stack web app where users create tasks scheduled for a future time. A background worker runs each task automatically when its time arrives, and the UI shows the live status.

**Quick links:** [Live app](#live-deployment) | [Setup](#setup) | [API](#api) | [System design](#system-design)

---

## Live deployment

| Part | URL |
|---|---|
| Frontend | https://task-scheduler-three-silk.vercel.app/ |
| Backend API | https://task-scheduler-swt6.onrender.com/api |
| Interactive API docs | https://task-scheduler-swt6.onrender.com/api/docs/ |
| Health check | https://task-scheduler-swt6.onrender.com/api/health |

---

## Tech stack

| Technology | Role |
|---|---|
| JavaScript, Node.js, Express 5 | Backend REST API |
| React 19, Vite | Frontend |
| PostgreSQL 16, Sequelize 6 | Database and ORM |
| Redis 7, BullMQ | Delayed jobs, retries, and background worker |
| Zod | Input validation |
| Swagger UI Express | API documentation |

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

**Deployed:** `https://task-scheduler-swt6.onrender.com/api`

**Local:** `http://localhost:3000/api`

**Interactive docs:** [https://task-scheduler-swt6.onrender.com/api/docs/](https://task-scheduler-swt6.onrender.com/api/docs/)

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

