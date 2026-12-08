import { Client } from 'pg'

// npm start loads .env using Node.js's built-in --env-file option.
export const createClient = (): Client => {
    for (const name of ['POSTGRES_DATABASE', 'POSTGRES_USER', 'POSTGRES_PASSWORD']) {
        if (!process.env[name]) {
            throw new Error(`Set ${name} in .env (see .env.example).`)
        }
    }

    const port = Number(process.env.POSTGRES_PORT ?? 5432)
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('POSTGRES_PORT must be an integer between 1 and 65535.')
    }

    return new Client({
        host: process.env.POSTGRES_HOST ?? '127.0.0.1',
        port,
        database: process.env.POSTGRES_DATABASE,
        user: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
        connectionTimeoutMillis: 5000,
    })
}
