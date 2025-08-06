import { Tweet } from "../models/tweets.models.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const createTweet = asyncHandler(async(req, res)=>{
    const {content} = req.body

    if(!content) throw new ApiError(400, "Please share a tweet")

    try {
        const tweet = await Tweet.create(
            {
                content,
                owner: req.user?._id
            }
        )

        return res
        .status(201)
        .json(new ApiResponse(201, tweet, "Tweet successful"))
    
    } catch (error) {
        throw new ApiError(500, error?.message, "Failed to tweet")
    }

})

const deleteTweet = asyncHandler(async(req, res)=>{
    const {tweetId} = req.params

    if(!tweetId) throw new ApiError(400, "Provide tweetId")

    const tweet = await Tweet.findById(tweetId)

    if(!tweet) throw new ApiError(404, "Tweet not found !")

    if(!tweet.owner.equals(req.user?._id))
        throw new ApiError(401, "Something went wrong !")

    await Tweet.findByIdAndDelete(tweetId)

    return res
    .status(200)
    .json(new ApiResponse(200, tweet, "Tweet deleted Successfully !"))
})

const updateTweet = asyncHandler(async (req, res)=>{
    const {tweetId} = req.params
    const {content} = req.body

    if(!content) throw new ApiError(400, "Share the content !")

    const tweet = await Tweet.findById(tweetId)

    if(!tweet) throw new ApiError(404, "Tweet not found !")

    if(!tweet.owner.equals(req.user?._id))
        throw new ApiError(401, "You are not authorized to update tweet !")

    tweet.content = content

    await tweet.save()

    return res
    .status(200)
    .json(new ApiResponse(200, "Tweet updated successfully !"))
})

const getUserTweets = asyncHandler(async (req, res)=>{
    const {username} = req.body

    if(!username) throw new ApiError(400, "Please provide username")

    

    const tweets = await Tweet.aggregate([
        {
            $lookup:{
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "userinfo"
            }
        },
        {
            $unwind: "$userinfo"
        },
        {
            $match:{
                "userinfo.username":{ $regex: new RegExp(username, "i")}
            }
        },
        {
            $project:{
                content: 1,
                createdAt: 1,
                username: 1
            }
        }
    ])
    return res
    .status(200)
    .json(new ApiResponse(200, tweets, "User tweets fetched successfully"));
})

export {createTweet, deleteTweet, updateTweet, getUserTweets}