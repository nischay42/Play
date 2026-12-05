import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import "dotenv/config";

const pool = new pg.Pool({ connectionString: 'postgresql://neondb_owner:npg_5TQZxaVJmf2Y@ep-shy-hill-b3028she-pooler.c-4.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require' })
const db = new PrismaClient({
  adapter: new PrismaPg(pool),
})

export default db
