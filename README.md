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

## How a request flows

1. The controller declares a Zod schema for each parameter.
2. The global validation pipe parses the input, or responds with 400.
3. The service builds and runs the query.
4. If Postgres rejects it, `DatabaseExceptionFilter` maps the error to 409 or 400.
