# CRUD API

Members and projects API with search, filtering, sorting and pagination.
NestJS 12, Postgres, Drizzle and Zod.

## Run it

Needs Node and Docker.

```sh
npm install
cp .env.example .env
npm run db:up        # Postgres on port 5433
npm run db:migrate
npm run db:seed
npm run start:dev    # http://localhost:3000
```

Tests: `npm test` (unit) and `npm run test:e2e` (real Postgres, separate database).

After changing `src/database/schema.ts`, run `npm run db:generate`, then `npm run db:migrate`.

## Endpoints

`/members` and `/projects` both support `POST /`, `GET /`, `GET /:id`, `PATCH /:id` and `DELETE /:id`.

| List parameter | Members | Projects |
|---|---|---|
| `q` | name, email, role | name, client |
| Filters | `department` (any of), `skills` (all of), `status`, `minCapacity` | `status` (any of), `activeFrom`, `activeTo` |
| `sort` (`-` for descending) | `name`, `createdAt`, `weeklyCapacityHours` | `name`, `startDate`, `createdAt` |
| `page`, `limit` | default 1 and 20, max limit 100 | same |

```sh
curl 'localhost:3000/members?q=engineer&skills=revit,steel&sort=name'
curl 'localhost:3000/projects?status=active,planned&activeFrom=2027-01-01'
curl -X POST localhost:3000/members -H 'content-type: application/json' \
  -d '{"name":"Gia Lee","email":"gia@example.com","role":"Engineer","department":"Engineering"}'
```

Errors: 400 invalid input, 404 not found, 409 duplicate email.

## Order webhooks

`POST /webhooks/orders` accepts upstream order notifications. Set `WEBHOOK_SECRET` in `.env` (see `.env.example`).

Storage is **Postgres** (same database as the CRUD API): events are inserted into `webhook_events` before the HTTP response, so a crash after ack still leaves a durable record. A unique index on `event_id` deduplicates retries. Processing is **asynchronous** via an in-process worker (`OrderEventsProcessor`) that logs each event and inserts into `processed_events`; on startup it drains any `pending` rows so deliveries hours late are still handled.

Sign the **raw JSON body** with HMAC-SHA256 and send it in the `X-Signature` header (hex, or `sha256=<hex>`).

```sh
BODY='{"event_id":"evt-1","type":"order.updated","order_id":"ord-42"}'
SIG=$(node -e 'const {createHmac}=require("crypto"); const b=process.argv[1]; const s=process.env.WEBHOOK_SECRET; console.log(createHmac("sha256",s).update(b).digest("hex"))' "$BODY")
export WEBHOOK_SECRET=dev-webhook-secret-for-local-testing

curl -s -X POST localhost:3000/webhooks/orders \
  -H 'content-type: application/json' -H "X-Signature: $SIG" -d "$BODY"
# → {"status":"accepted","eventId":"evt-1"}

# Same body again → {"status":"duplicate","eventId":"evt-1"}
```

`npm run test:e2e` covers accept, deduplication, bad signatures, and invalid payloads.

## How a request flows

1. The controller declares a Zod schema for each parameter.
2. The global validation pipe parses the input, or responds with 400.
3. The service builds and runs the query.
4. If Postgres rejects it, `DatabaseExceptionFilter` maps the error to 409 or 400.
