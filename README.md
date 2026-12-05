# Kairos Admin Panel

The internal web app for the Kairos team (SUPER_ADMIN only). Next.js 16 (App Router). It talks only to the Kairos Edge Backend; the API reference is in the backend repo at `docs/api/reference.md`, and every call has examples in `docs/api/Kairos.apidog.json`.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

Settings (`.env.local`):

| Variable | What |
|---|---|
| `NEXT_PUBLIC_BACKEND_URL` | Base URL of the backend, for example `http://localhost:8080` |
| `NEXT_PUBLIC_AUTH_BASE_PATH` | Auth path on the backend (`/api/auth`) |
| `API_TIMING_LOG` | `all` logs every backend call with its timing (slow calls are always logged) |

## Screens (`app/dashboard`)

Overview, Activity (events and review), Analytics, Devices, Device models, Customers, Vendors, Plans, Subscriptions, Tickets, Users, Team, Account. Sign-in is `app/login` (email or phone OTP).

## How it is built

- Pages are server components that load data and pass it to `*-client.tsx` components. Server actions live in `lib/actions/*.actions.ts` and call the backend through `lib/backend-fetch.ts` (logs timing). Session handling is in `lib/session.ts` and `proxy.ts`.
- Rendering and caching rules for new pages: [docs/performance-architecture.md](docs/performance-architecture.md).
- The backend authorizes every call; the panel only hides what an admin should not see.
- When a backend call changes, update the matching action in `lib/actions` and the types in `lib/types.ts`.
