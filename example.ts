import type { Client } from 'pg'
import { createClient } from './client.ts'

interface User {
    id: number
    name: string
    email: string
}

interface ConnectionInfo {
    database: string
    time: Date
}

async function showConnectionInfo(client: Client): Promise<void> {
    const connection = await client.query<ConnectionInfo>(
        'SELECT current_database() AS database, NOW() AS time',
    )
    console.log('Connected to PostgreSQL:')
    console.table(connection.rows)
}

async function createTemporaryUsersTable(client: Client): Promise<void> {
    // A temporary table belongs to this connection and disappears on disconnect.
    // Every run starts fresh, without changing any existing application tables.
    await client.query(`
        CREATE TEMP TABLE demo_users (
            id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE
        )
    `)
}

async function createUser(client: Client): Promise<User> {
    // CREATE: pass values separately using $1, $2, etc.
    // Never concatenate user input into SQL strings.
    const inserted = await client.query<User>(
        'INSERT INTO pg_temp.demo_users (name, email) VALUES ($1, $2) RETURNING *',
        ['Alice', 'alice@example.com'],
    )
    const user = inserted.rows[0]
    if (!user) {
        throw new Error('INSERT did not return a user.')
    }
    console.log('Created:')
    console.table(inserted.rows)
    return user
}

async function readUser(client: Client, userId: number): Promise<void> {
    // READ: rows contains the records returned by SELECT.
    const selected = await client.query<User>(
        'SELECT id, name, email FROM pg_temp.demo_users WHERE id = $1',
        [userId],
    )
    console.log('Selected:')
    console.table(selected.rows)
}

async function updateUser(client: Client, userId: number): Promise<void> {
    // UPDATE: RETURNING gives us the updated record.
    const updated = await client.query<User>(
        'UPDATE pg_temp.demo_users SET name = $1 WHERE id = $2 RETURNING *',
        ['Alice Smith', userId],
    )
    console.log('Updated:')
    console.table(updated.rows)
}

async function deleteUser(client: Client, userId: number): Promise<void> {
    // DELETE: rowCount tells us how many records were affected.
    const deleted = await client.query<User>(
        'DELETE FROM pg_temp.demo_users WHERE id = $1 RETURNING *',
        [userId],
    )
    console.log(`Deleted ${deleted.rowCount} user(s):`)
    console.table(deleted.rows)
}

async function runCrudTransaction(client: Client): Promise<void> {
    // Keep every statement in a transaction on the same client.
    await client.query('BEGIN')
    try {
        const user = await createUser(client)
        await readUser(client, user.id)
        await updateUser(client, user.id)
        await deleteUser(client, user.id)

        await client.query('COMMIT')
        console.log('Transaction committed. Example completed.')
    } catch (error) {
        await client.query('ROLLBACK')
        throw error
    }
}

async function main(): Promise<void> {
    const client = createClient()

    try {
        await client.connect()
        await showConnectionInfo(client)
        await createTemporaryUsersTable(client)
        await runCrudTransaction(client)
    } finally {
        // Close the connection even when a query fails.
        await client.end()
    }
}

main().catch((error: unknown) => {
    console.error('PostgreSQL example failed:', error instanceof Error ? error.message : String(error))
    console.error('Check .env and make sure PostgreSQL is running (npm run db:up).')
    process.exitCode = 1
})
