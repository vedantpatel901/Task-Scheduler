# Task Scheduler


A full-stack web app where users create tasks scheduled for a future time. A background worker runs each task automatically when its time arrives, and the UI shows the live status.

Stack choice (please read)

The assignment lists Django, Celery and DRF.1 I built the backend with Node.js + Express instead, and kept the same architecture:

Assignment asked for	What I used	Same role
Django + DRF	Node.js + Express 5	REST API
Celery + Redis	BullMQ + Redis	Delayed jobs, retries, background worker
Django ORM	Sequelize 6 + migrations	Database access
DRF serializers	Zod	Input validation
drf-spectacular / Swagger	swagger-ui-express	API docs at /api/docs/
PostgreSQL	PostgreSQL 16 (Docker)	Database
React 18.3.1+	React (Vite, JavaScript)	Frontend
Features
Create a scheduled task (title, optional description, future date and time)
List tasks, with an optional filter by status
Mark a task as completed
A background worker executes tasks at the scheduled time
Retry with exponential backoff (3 attempts) for failed tasks
UI polls the API every 5 seconds, so status changes appear without a refresh
Swagger API docs at /api/docs/
Task statuses
Status	Meaning	Set by
PENDING	Waiting for its scheduled time (also used while a retry is waiting)	API, worker
PROCESSING	Worker is running it right now	Worker
EXECUTED	Worker finished the task	Worker
FAILED	All 3 attempts failed	Worker
COMPLETED	User marked it as done	User
API

Base URL: http://localhost:3000/api. Interactive docs: http://localhost:3000/api/docs/

Method	Path	Purpose	Success	Errors
POST	/tasks	Create a scheduled task	201	400
GET	/tasks?status=PENDING	List tasks (status is optional)	200	400
PATCH	/tasks/:id/complete	Mark a task completed	200	400, 404, 409
GET	/health	Server check	200	

Example request:

json
POST /api/tasks
{
  "title": "Call dentist",
  "description": "About the appointment",
  "scheduledAt": "2026-10-10T18:30:00+05:30"
}

Error responses always have the same shape:

json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "field": "title", "message": "..." }]
}
System design
 React (Vite)                          Always-running services
 ┌──────────────┐   HTTP/JSON    ┌───────────────────────────────────┐
 │  Dashboard   │ ─────────────► │  Express API                      │
 │  polls every │ ◄───────────── │  route → validate → controller    │
 │  5 seconds   │                │  → service → repository           │
 └──────────────┘                └────────┬───────────────┬──────────┘
                                          │ save task     │ add delayed job
                                          ▼               ▼
                                   ┌────────────┐   ┌──────────┐
                                   │ PostgreSQL │   │  Redis   │
                                   │ (source of │   │ (BullMQ  │
                                   │   truth)   │   │  queue)  │
                                   └─────▲──────┘   └────┬─────┘
                                         │ update status │ job becomes due
                                         │          ┌────▼─────┐
                                         └───────── │  Worker  │
                                                    └──────────┘

Flow of one task

The user submits the form. The API validates the input with Zod.
The service saves the task in PostgreSQL with status PENDING.
The service adds a delayed job to the BullMQ queue (delay = scheduledAt - now).
When the time arrives, the worker picks up the job and runs it.
The worker sets EXECUTED (or retries, then FAILED) in PostgreSQL.
The UI picks up the new status on its next poll.

Backend layers. Each layer has one job and only talks to the next one.

Layer	Job
Routes	Map a URL and method to a controller, and attach validation
validate middleware	Check input with Zod, trim and convert values, throw 400 on bad input
Controllers	Read the request, call the service, send the response
Services	Business rules (404, 409, scheduling the job)
Repositories	The only code that touches Sequelize
errorHandler	Turns any thrown AppError into one consistent JSON response

Design decisions

PostgreSQL is the source of truth, Redis only triggers execution. If Redis is wiped, task data is still safe.
The queue survives restarts. Unlike setTimeout, delayed jobs live in Redis, so a restart doesn't lose them.
The worker claims a task atomically. It runs UPDATE ... WHERE id = ? AND status = 'PENDING'. Only one worker can win, so a task never runs twice, and a task the user already completed is skipped.
Executed and completed are different. EXECUTED means the system ran it. COMPLETED means the user acknowledged it.
Retries use BullMQ (attempts: 3, exponential backoff starting at 5 seconds). The task goes back to PENDING between attempts and ends as FAILED after the last one.
Polling instead of WebSockets. It is simple and enough for this scale.
Project structure
Scheduler/
├── docker-compose.yml        PostgreSQL and Redis
├── Backend/
│   ├── .env.example
│   ├── .sequelizerc
│   └── src/
│       ├── config/           env values and database connection
│       ├── migrations/       Tasks table
│       ├── models/           Sequelize model
│       ├── enums/            task status values
│       ├── validators/       Zod schemas
│       ├── middlewares/      validate, notFound, errorHandler
│       ├── repositories/     database queries
│       ├── services/         business logic
│       ├── controllers/      request and response handling
│       ├── routes/           URL to controller mapping
│       ├── queue/            BullMQ queue and Redis connection
│       ├── workers/          job processor and worker entry point
│       ├── docs/             Swagger (OpenAPI) document
│       ├── utils/            AppError
│       ├── app.js            Express app
│       └── index.js          server entry point
└── Frontend/
    ├── .env.example
    └── src/
        ├── api/              fetch calls to the backend
        ├── App.jsx           dashboard (form, filters, task list, polling)
        └── App.css
Setup

Requirements: Node.js 20+, Docker Desktop, Git.

1. Start PostgreSQL and Redis

From the project root:

bash
docker compose up -d
docker compose ps

PostgreSQL is exposed on port 5433 (not 5432), so it doesn't clash with a PostgreSQL already installed on the host machine.

2. Backend
bash
cd Backend
cp .env.example .env
npm install
npx sequelize-cli db:migrate
npm run dev

In a second terminal, start the worker:

bash
cd Backend
npm run worker

Backend/.env values (match docker-compose.yml):

PORT=3000
DB_USER=scheduler
DB_PASSWORD=scheduler
DB_NAME=scheduler
DB_HOST=127.0.0.1
DB_PORT=5433
REDIS_URL=redis://localhost:6379
3. Frontend
bash
cd Frontend
cp .env.example .env
npm install
npm run dev

Frontend/.env:

VITE_API_URL=http://localhost:3000/api

Open http://localhost:5173.

All four things must be running: Docker (PostgreSQL and Redis), the API, the worker and the frontend. The browser does not need to stay open for a task to execute. The worker runs it regardless.

How to try it
Open the UI and click In 1 min, type a title and click Add task. It shows as PENDING.
Wait a minute. The worker terminal prints Reminder fired: <title> and the badge becomes EXECUTED by itself.
Click Mark completed. It becomes COMPLETED.
To see retries, create a task whose title contains the word fail. The worker deliberately throws an error for those titles (a demo hook), retries after about 5 and 10 seconds, and the task ends as FAILED with the error shown.
Complete a PENDING task before its time. The worker skips it later and it stays COMPLETED.