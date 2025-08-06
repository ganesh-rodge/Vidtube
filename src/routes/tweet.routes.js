import { Router } from "express";
import { createTweet, deleteTweet, getUserTweets, updateTweet } from "../controllers/tweet.controllers.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";

const router = Router();


router.post("/create-tweet", verifyJWT, createTweet)
router.post("/delete-tweet/:tweetId", verifyJWT, deleteTweet)
router.patch("/update-tweet/:tweetId", verifyJWT, updateTweet)
router.get("/search", getUserTweets)

export default router