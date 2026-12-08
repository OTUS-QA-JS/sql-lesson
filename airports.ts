import { createClient } from './client.ts'

interface Airport {
    airport_code: string
    airport_name: string
    city: string
}

async function main(): Promise<void> {
    const city = process.argv[2] ?? 'Moscow'
    const suffix = process.argv[3] ?? 'burg'
    const client = createClient()

    try {
        await client.connect()
        // The 2017 dataset provides both English and Russian names through views.
        // This setting applies only to this connection.
        await client.query("SET bookings.lang = 'en'")

        const byCity = await client.query<Airport>({
            text: `
                SELECT airport_code, airport_name, city
                FROM bookings.airports
                WHERE city = $1
                ORDER BY airport_code
            `,
            values: [city],
        })
        console.log(`Airports in ${city}: ${byCity.rows.length}`)
        console.table(byCity.rows)

        const bySuffix = await client.query<Airport>(
            `SELECT airport_code, airport_name, city
             FROM bookings.airports
             WHERE city LIKE $1
             ORDER BY city, airport_code`,
            [`%${suffix}`],
        )
        console.log(`Airports in cities ending with ${suffix}: ${bySuffix.rows.length}`)
        console.table(bySuffix.rows)
    } finally {
        await client.end()
    }
}

main().catch((error: unknown) => {
    console.error('Airport lesson failed:', error instanceof Error ? error.message : String(error))
    console.error('Check .env and complete the aviation dataset import in STUDENT_GUIDE.md.')
    process.exitCode = 1
})
