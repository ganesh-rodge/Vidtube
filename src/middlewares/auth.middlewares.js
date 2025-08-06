import jwt from "jsonwebtoken"
import { asyncHandler } from "../utils/asyncHandler.js"
import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { User } from "../models/user.models.js"

export const verifyJWT = asyncHandler(async (req, _, next)=>{
    const token = req.cookies.accessToken || req.header("Authorization")?.replace("Bearer ", "")

    if(!token) throw new ApiError(401, "Unauthorized ")

    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)

        const user = await User.findById(decodedToken?._id)

        if(!user) throw new ApiError(401, {}, "Unauthorized")

        req.user = {
    ...user.toObject(),
    _id: user._id.toString()
};


        next();
    } catch (error) {
        throw new ApiError(500, error?.message || "Invalid")
    }
})