import app from './app.js'
import dotenv from 'dotenv'
import { connectDB } from './db/index.js'

dotenv.config()

const port = process.env.PORT || 5000

connectDB()
.then(
    app.listen(port, ()=>{
    console.log("Server is listening on the port :", port)
})
)
.catch((err)=>{
    console.log(`Can't connect to the database : ${err}`)
})

