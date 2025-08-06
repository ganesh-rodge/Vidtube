import { asyncHandler } from "../utils/asyncHandler.js";
import {User} from "../models/user.models.js"
import { upload } from "../middlewares/multer.middlewares.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { uploadOnCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import { ApiError } from "../utils/ApiError.js";
import jwt from "jsonwebtoken"
import env from "dotenv"
import mongoose, { mongo } from "mongoose";
const {ObjectId} = mongoose.Types

const generateAccessAndRefreshToken = async(userId) =>{
    try {
        const user = await User.findById(userId)
    
        if(!user)
            throw new ApiError(404, "User not available !")

        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()
    
        user.refreshToken = refreshToken;
    
        await user.save({validateBeforeSave: false})
    
        return {accessToken, refreshToken}
    } catch (error) {
        throw new ApiError(500, error?.message, "Something went wrong while generating access and refresh token!")
    }
}

const registerUser = asyncHandler(async (req, res) =>{
    const {fullname, email, username, password} = req.body
    
    //Validation of fields
    if(
        [fullname, username, email, password].some((field)=>{
            !field || field.trim() === ""
        })
    ){
         throw new ApiError(400, "All Fields are required")
    }
    
    //Check for an existing user
    const userExist = await User.findOne({
        $or: [{email}, {username}]
    })

    if(userExist){
        throw new ApiError(409, "User Already Exist !")
    }

    console.warn(req.files)
    //Handling Images
    const avatarLocalPath = req.files?.avatar?.[0]?.path
    const converImageLocalPath = req.files?.coverImage?.[0]?.path

    if(!avatarLocalPath){
        throw new ApiError(400, "Avatar file is missing")
    }

    //uploading on cloudinary !
    // const avatar = await uploadOnCloudinary(avatarLocalPath)

    // let coverImage = ""
    // if(converImageLocalPath){
    //     coverImage = await uploadOnCloudinary(coverImageLocalPath)
    // }

    let avatar;
    try {
        avatar = await uploadOnCloudinary(avatarLocalPath)
        console.log("Uploaded avatar", avatar)
    } catch (error) {
        console.log("Error uploading avatar", error)
        throw new ApiError(500, "Failed to upload avatar !")
    }

    let coverImage
    try {
        coverImage = await uploadOnCloudinary(converImageLocalPath);
        console.log("Uploaded coverImage", coverImage)
    } catch (error) {
        console.log("Error uploading cover Image")
        throw new ApiError(500, "Failed to upload cover image")
    }

    //Creating a user
    try {
        const user = await User.create({
            fullname,
            username: username.toLowerCase(),
            avatar: avatar.url,
            coverImage: coverImage?.url || "",
            email,
            password
        })
    
        //Checking if user is created 
        const createdUser = await User.findById(user._id).select(
            "-password -refreshToken"
        )
    
        //throwing the error if user is not created 
        if(!createdUser){
            throw new ApiError(500, "Something went wrong")
        }
    
        //sending created User to ApiResponse
        return res
        .status(201)
        .json( new ApiResponse(201, createdUser, "User Registered successfully !"))
    
    } catch (error) {
        console.log("User Creation Failed !", error)
        
        if(avatar){
            await deleteFromCloudinary(avatar.public_id)
        }
        if(coverImage){
            await deleteFromCloudinary(coverImage.public_id)
        }

        throw new ApiError(500, "Something went wrong while creating the user and images were deleted !")
    }


})

const loginUser = asyncHandler( async (req, res)=>{
    const {email, username, password} = req.body

    if(!email){
        throw new ApiError(400, "Email is required !")
    }

    const user = await User.findOne({
        $or: [{email}, {username}]
    })

    if(!user)
        throw new ApiError(404, "User not found !")

    const isPasswordValid = await user.isPasswordCorrect(password)

    if(!isPasswordValid)
        throw new ApiError(400, "Invalid Credentials !")

    //generate tokens
    const {accessToken, refreshToken} = await generateAccessAndRefreshToken(user._id)

    const loggedInUser = await User.findById(user._id)
        .select("-password -refreshToken")

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "Lax"
     }

     console.log(accessToken)

     return res
     .status(200)
     .cookie("accessToken", accessToken, options)
     .cookie("refreshToken", refreshToken, options)
     .json(new ApiResponse(
        200,
        {user: loggedInUser, refreshToken},
        "Login Successful"
     ))
})

const refreshAccessToken = asyncHandler(async (req, res)=>{
    
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    console.log(incomingRefreshToken)
    if(!incomingRefreshToken)
        throw new ApiError(401, "Refresh Token is required!")

    
    
    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )

        const userId = decodedToken?._id

        if(!userId)
            throw new ApiError(402, "Invalid Refresh Token !")

        const user = await User.findById(userId)

        if(!user || user.refreshToken !== incomingRefreshToken){
            throw new ApiError("Invalid refresh token")
        }

        const options = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "Lax"
        }

        const {accessToken, refreshToken: newRefreshToken} = await generateAccessAndRefreshToken(user._id)

        return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", newRefreshToken, options)
        .json(
            new ApiResponse(
                200, 
                {accessToken, refeshToken: newRefreshToken},
                "Access Token Refreshed Successfully"
            )
        )


    } catch (error) {
        throw new ApiError(500, error?.message, "Something went wrong !")
    }
})

const logoutUser = asyncHandler(async (req, res)=>{
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{
                refreshToken : undefined
            }
        },
        {new: true}
    )

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV = "production"
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json( new ApiResponse(200, {}, "User Logged Out SuccessFully"))
})

const changeCurrentPassword = asyncHandler ( async (req, res)=>{
    const {oldPassword, newPassword} = req.body;

    const user = await User.findById(req.user?._id)

    const isPasswordValid = await user.isPasswordCorrect(oldPassword)

    if(!isPasswordValid) throw new ApiError(401, "Old Password is incorrect !")

    user.password = newPassword

    await user.save({validateBeforeSave: false})

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password Changed Successfully !"))
})

const getCurrentUser = asyncHandler(async (req, res)=>{
    return res
    .status(200)
    .json(new ApiResponse(200, req.user, "User information fetched succesfully"))
})

const updateAccountDetails = asyncHandler(async (req, res) => {
    try {
        console.log("REQ BODY:", req.body);
        const { fullname, email } = req.body;

        if (!fullname || !email) {
            throw new ApiError(400, "Fullname and Email required!");
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user?._id,
            { $set: { fullname, email } },
            { new: true }
        ).select("-password -refreshToken");

        return res
            .status(200)
            .json(new ApiResponse(200, updatedUser, "User Account Updated Successfully!"));
    } catch (error) {
        console.error("ERROR IN updateAccountDetails:", error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});


const updateUserAvatar = asyncHandler(async (req, res)=>{
    const avatarLocalPath = req.file?.path

    if(!avatarLocalPath) throw new ApiError(403, "File is missing")

    const avatar = await uploadOnCloudinary(avatarLocalPath)

    if(!avatar.url) throw new ApiError(401, "Avatar file is missing !")

    await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                avatar: avatar.url
            }
        },
        {new: true}
    ). select("-password -refreshToken")

    return res
    .status(200)
    .json(new ApiResponse(200,{}, "User Avatar updated succesfully !"))
})

const updateUserCoverImage = asyncHandler(async (req, res)=>{
    const coverImageLocalPath = req.file?.path
    
    if(!coverImageLocalPath) throw new ApiError(401, "Cover Image file is missing")

    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if(!coverImage.url) throw new ApiError(400, "coverImage file is missing")

    await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                coverImage: coverImage.url
            }
        },
        {new: true}
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Cover Image updated successfully !"))
})

const getUserChannelProfile = asyncHandler(async (req, res)=>{
    const {username} = req.params;

    if(!username) throw new ApiError(400, "Username is required !")

    const channel = await User.aggregate(
        [
            {
                $match:{
                    username: username?.toLowerCase()
                }
            },
            {
                $lookup:{
                    from: "subscription",
                    localField: "_id",
                    foreignField: "channel",
                    as: "subscribers"
                }
            },
            {
                $lookup:{
                    from: "subscription",
                    localField: "_id",
                    foreignField: "subscriber",
                    as: "subscribedTo"
                }
            },
            {
                $addFields: {
                    subscribersCount : {
                        $size: "$subscribers"
                    },
                    channelsSubscribedToCount: {
                        $size: "$subscribedTo"
                    },
                    isSubscribed: {
                        $cond: [
                            { $in: [req.user?._id, "$subscribers.subscriber"] },
                            true,
                            false
                        ]
                    }
}

            },
            {
                $project:{
                    fullname: 1,
                    username: 1,
                    avatar: 1,
                    subscribersCount: 1,
                    channelsSubscribedToCount: 1,
                    isSubscribed: 1,
                    coverImage: 1,
                    email: 1
                }
            }
        ]
    )

    if(!channel?.length) throw new ApiError(404, "Channel not found")

    return res.status(200).json(new ApiResponse(
        200, 
        channel[0],
        "Channel profile fetched successfully"
    ))
})

const getWatchHistory = asyncHandler(async (req, res) => {
    const user = await User.aggregate([
        {
            $match: {
                _id: new ObjectId(req.user?._id)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "watchHistory",
                foreignField: "_id",
                as: "watchHistory",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        fullname: 1,
                                        username: 1,
                                        avatar: 1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $addFields: {
                            owner: {
                                $first: "$owner"
                            }
                        }
                    }
                ]
            }
        }
    ])

    if (!user || !user.length) {
        throw new ApiError(400, "Something went wrong")
    }

    return res
        .status(200)
        .json(new ApiResponse(200, user[0]?.watchHistory, "Watch History fetched successfully"))
})


export {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getWatchHistory
}