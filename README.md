# TypeScript + Node.js + PostgreSQL example

**Студентам: [краткая инструкция на русском — 15 шагов](STUDENT_GUIDE.md).**
Docker Compose, загрузка демобазы, SQL-запросы и запуск TypeScript.

A small TypeScript project using the `pg` driver. It connects to PostgreSQL,
creates a temporary table, and runs INSERT, SELECT, UPDATE, and DELETE queries
inside a transaction.

The temporary `demo_users` table in `example.ts` is a standalone CRUD exercise.
The aviation lesson in `airports.ts` and `STUDENT_GUIDE.md` uses the **2017-08-15**
demo dataset (`demo-small.zip`), documented in the
[2017 schema reference](https://postgrespro.ru/docs/postgrespro/13/demodb-schema-objects).
The main [download page](https://postgrespro.ru/education/demodb) now describes
the **2025-09-01** dataset, whose schema uses `airplanes` and `segments` and
changes how flights join routes. Its older PDF link describes **2016-10-13**.
Use the 2017 download and reference for the current student guide.

## Requirements

- Node.js 22 or newer and npm.
- Docker Desktop running with Linux containers, or an existing PostgreSQL server.

## Run with Docker

`docker-compose.yml` starts PostgreSQL 16 with `restart: unless-stopped`.
With the example `.env`, the host address is **127.0.0.1:65432**, mapped to port
`5432` inside the container. The local database and username are `demo`; the
development password is `secret`.
Docker Compose and the Node.js scripts read the same settings from `.env`.
Compose uses `${POSTGRES_PORT}` for the host port and passes the shared user,
password, and database values to PostgreSQL through `environment`.
The image expects `POSTGRES_DB`, mapped from `${POSTGRES_DATABASE}`; `client.ts`
reads `process.env.POSTGRES_DATABASE` directly.

1. Install the dependencies:

   ```sh
   npm install
   ```

2. A local `.env` is included in this workspace. On a fresh checkout, copy
   `.env.example` to `.env`. In PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS/Linux, use `cp .env.example .env`. The example credentials are for
   local development. `.env` is excluded from Git.

3. Start PostgreSQL and check its startup logs:

   ```sh
   npm run db:up
   npm run db:logs
   ```

   Wait for `database system is ready to accept connections`, then press Ctrl+C
   to leave the logs.

4. Run the example:

   ```sh
   npm run example
   ```

The output shows the connection, Alice's inserted and selected record, the name
changed to Alice Smith, one deleted record, and a successful commit.
The temporary table is removed when the client disconnects, so you can run the
example repeatedly. It is only visible to this connection, not to another SQL
console.

Stop the database with `npm run db:down`. The Docker volume retains the database
between starts. View database logs with `npm run db:logs`.

The `postgres` volume stores PostgreSQL 16 data at `/var/lib/postgresql/data`.
It is separate from the previous PostgreSQL 18 `postgres_data` volume.
The local `backup/postgres` folder is mounted at `/var/lib/postgresql/dump` for
dump files; the mount does not create backups automatically. The relative path
`./backup/postgres` is resolved from the Compose file's directory. Dump files
are excluded from Git.

Other containers on this Compose network can connect to `db:5432`. Tools running
on your computer should use `127.0.0.1:65432`.

## Run TypeScript scripts

| Command | Purpose |
| --- | --- |
| `npm run example` | Run the PostgreSQL example in `example.ts`. |
| `npm run lesson:airports` | Query the aviation dataset after importing it using the student guide. |
| `npm start` | Run the same example. |
| `npm run script -- example.ts` | Run any TypeScript file, loading `.env`. |
| `npm run typecheck` | Check all project TypeScript files without running them. |
| `npm run check` | Alias for the type check. |

For your own script, create a `.ts` file and pass its path after `--`:

```sh
npm run script -- scripts/my-query.ts
```

Replace the path with a file you have created. Additional arguments after the
filename are passed to that script through `process.argv`.
Use explicit `.ts` extensions for local imports, such as
`import { createClient } from '../client.ts'` from inside `scripts/`.

The runner uses [tsx](https://github.com/privatenumber/tsx) to execute TypeScript
without a separate build step. Run `npm run typecheck` separately to check types;
execution does not perform type checking. `tsconfig.json` enables strict checks
and NodeNext module resolution. Node.js and PostgreSQL type definitions are
included as development dependencies.

## Use an existing PostgreSQL server

Skip `npm run db:up` and set these values in `.env` for an existing database:

```dotenv
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=65432
POSTGRES_DATABASE=demo
POSTGRES_USER=demo
POSTGRES_PASSWORD=secret
```

The database and user must already exist, and the user needs permission to
connect and create temporary tables. Run `npm start` after updating the values.

## How the code works

- `package.json` enables ES modules (`import` / `export`). `npm start` uses
  Node.js's built-in [`--env-file`](https://nodejs.org/api/cli.html#--env-filefile)
  option to load `.env`; a separate `dotenv` dependency is unnecessary.
- `client.ts` exports `createClient()`, which validates the connection settings
  and creates a `pg.Client` with a five-second connection timeout.
- `example.ts` uses separate functions for connection information, temporary
  table setup, and each CRUD operation. `runCrudTransaction()` groups the
  operations in one transaction; `main()` coordinates the steps and closes the
  client in `finally`. Query result types describe the returned rows; they do
  not validate database values at runtime.
- Values are passed separately from SQL with `$1`, `$2`, etc. See the
  [parameterized query documentation](https://node-postgres.com/features/queries).
- `result.rows` contains returned records; `result.rowCount` reports how many
  records were affected.
- `BEGIN` / `COMMIT` group the changes; a failed query triggers `ROLLBACK`.
  [Transactions must use the same client](https://node-postgres.com/features/transactions).

Run `npm run check` to check TypeScript types without connecting to a database.
Run `npm run example` for the live database demonstration.

## Troubleshooting

- **Connection refused:** start Docker Desktop and run `npm run db:up`, or check
  the host and port for your existing server.
- **Port 65432 is already in use:** change `POSTGRES_PORT` in `.env`
  (for example to `65433`), then run `npm run db:up` again. Both Compose and the
  Node.js scripts use the updated value.
- **Authentication failed after changing `.env`:** Docker's PostgreSQL image
  applies its initial database/user/password settings only to an empty data
  directory. Changing `.env` does not update credentials in an existing volume.
  Restore the original values or update the database credentials with SQL.
  See the [official image documentation](https://hub.docker.com/_/postgres).
