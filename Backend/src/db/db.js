import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import "dotenv/config";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL })
const db = new PrismaClient({
  adapter: new PrismaPg(pool),
})

export default db
