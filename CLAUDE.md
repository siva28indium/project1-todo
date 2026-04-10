# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Root (runs both client and server)
```bash
npm run dev      # Start both client and server concurrently
npm run build    # Build both client and server
```

### Client (`cd client`)
```bash
npm run dev      # Vite dev server on port 5173
npm run build    # TypeScript compile + Vite bundle → dist/
npm run lint     # ESLint on TypeScript files
npm run preview  # Preview production build
```

### Server (`cd server`)
```bash
npm run dev              # tsx watch (hot reload) on port 4000
npm run build            # TypeScript compile → dist/
npm run start            # Run compiled server
npm run prisma:generate  # Regenerate Prisma client after schema changes
npm run prisma:migrate   # Run migrations (interactive, creates dev.db)
```

## Architecture

**Monorepo** with `client/` (React SPA) and `server/` (Express REST API), connected via Vite proxy.

### Client (`client/src/`)
- **Entry:** `main.tsx` sets up `BrowserRouter`; `App.tsx` contains routing and all todo logic
- **Routes:** `/` (list view) and `/todos/:id` (detail view), both defined in `App.tsx`
- **API calls:** A custom `api()` helper in `App.tsx` handles fetch, JSON parsing, and 204 No Content responses. All client→server calls go through `/api/*`, which Vite proxies to `http://localhost:4000`
- **Styling:** Tailwind CSS 4 via `@tailwindcss/vite` plugin (no `tailwind.config.js` needed)

### Server (`server/src/`)
- **`index.ts`:** Express app setup — CORS (origin: `http://localhost:5173`), JSON body parser, mounts `/api/todos` router, global error handler
- **`routes/todos.ts`:** All CRUD endpoints; uses Zod for request body validation
- **`db.ts`:** Single Prisma client instance, imported by routes

### Data Model
```prisma
model Todo {
  id        String   @id @default(cuid())
  title     String
  eventType String?
  completed Boolean  @default(false)
  createdAt DateTime @default(now())
}
```
Schema lives at `server/prisma/schema.prisma`; SQLite database at `server/prisma/dev.db`.

### API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/todos` | List all todos |
| POST | `/api/todos` | Create todo |
| GET | `/api/todos/:id` | Get single todo |
| PATCH | `/api/todos/:id` | Update todo |
| DELETE | `/api/todos/:id` | Delete todo |

## Key Config
- Server port: `4000` (set via `server/.env` `PORT` variable)
- Client dev port: `5173` (Vite default)
- After any `schema.prisma` changes, run `prisma:migrate` then `prisma:generate`
