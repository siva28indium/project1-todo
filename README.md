# Full-stack Todo App

Basic Todo application with:

- React + Vite + TypeScript frontend
- Express + TypeScript backend
- SQLite database via Prisma
- CRUD operations (`create`, `read`, `update`, `delete`)
- Optional `eventType` field on each todo

## Project structure

- `client` - React app (UI + routing)
- `server` - Express API + Prisma

## Prerequisites

- Node.js 18+ (recommended)
- npm 9+

## Install dependencies

From project root:

```bash
npm install
```

Copy `server/.env.example` to `server/.env` (not committed) so the API can read `DATABASE_URL` and `PORT`.

## Database setup

The server uses SQLite and Prisma.

Run migration:

```bash
npm run prisma:migrate -w server -- --name init
```

This creates `server/prisma/dev.db` and applies schema/migrations.

## Run in development

From project root:

```bash
npm run dev
```

This starts:

- API server: `http://localhost:4000`
- Frontend: `http://localhost:5173`

The frontend proxies `/api/*` requests to the backend.

## Build

Build both workspaces:

```bash
npm run build
```

## API endpoints

Base path: `/api/todos`

- `GET /api/todos` - list todos
- `POST /api/todos` - create todo (`title`, optional `eventType`)
- `GET /api/todos/:id` - get one todo
- `PATCH /api/todos/:id` - update `title`, `completed`, or `eventType`
- `DELETE /api/todos/:id` - delete todo

## Notes

- CORS is configured for `http://localhost:5173`.
- Server port is configured via `server/.env` (`PORT=4000`).
