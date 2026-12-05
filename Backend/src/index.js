import dotenv from 'dotenv'
import db from "./db/db.js";
import { app } from './app.js';

dotenv.config({
    path: './.env'
})

const PORT = process.env.PORT || 8000

const startServer = async () => {
    try {
        await db.$connect()
        console.log("Postgres connected")

        const server = app.listen(PORT, () => {
            console.log(`Server is running at port : ${PORT}`)
        })

        server.on("error", (error) => {
            console.log('Server error: ', error)
            process.exit(1)
        })
    } catch (error) {
        console.log("Postgres connection failed !!! ", error)
        process.exit(1)
    }
}

startServer()