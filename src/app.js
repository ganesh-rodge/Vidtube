import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'


const app = express()

app.use(express.json({limit: "16kb"}))
app.use(express.urlencoded({extended: true, limit:"16kb"}))
app.use(express.static("public"))

app.use(cookieParser())
app.use(
    cors({
        origin: process.env.CORS_ORIGIN,
        credentials: true
    })
)



//Handling Healthcheck
import healthCheckRouter from "./routes/healthcheck.routes.js"
import userRouter from "./routes/user.routes.js"
import { errorHandler } from './middlewares/error.middlewares.js'
import videoRouter from "./routes/video.routes.js"
import tweetRouter from './routes/tweet.routes.js'

app.use("/api/v1/healthcheck", healthCheckRouter)
app.use("/api/v1/user", userRouter)
app.use("/api/v1/video", videoRouter)
app.use("/api/v1/tweet", tweetRouter)


// app.use(errorHandler)
export default app