import mongoose from "mongoose";
import { Video } from "../models/video.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { deleteFromCloudinary, uploadOnCloudinary } from "../utils/cloudinary.js";

const publishVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;

    // Validate required fields
    if ([title, description].some((field) => !field || !field.trim())) {
        throw new ApiError(400, "All fields are required!");
    }

    const videoLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;


    if (!videoLocalPath) {
        throw new ApiError(400, "Video file is missing");
    }

    if (!thumbnailLocalPath) {
        throw new ApiError(400, "Thumbnail file is missing");
    }

    let videoFile, thumbnail;

    try {
        videoFile = await uploadOnCloudinary(videoLocalPath);
    } catch (error) {
        throw new ApiError(500, error?.message || "Error uploading video to cloud");
    }

    try {
        thumbnail = await uploadOnCloudinary(thumbnailLocalPath);
    } catch (error) {
        throw new ApiError(500, error?.message || "Error uploading thumbnail to cloud");
    }

    let video;
    try {
        video = await Video.create({
            title,
            description,
            videoFile: videoFile.url,
            thumbnail: thumbnail.url,
            owner: req.user?._id
        });

        return res
            .status(201)
            .json(new ApiResponse(201, video, "Video uploaded successfully!"));
    } catch (error) {
        throw new ApiError(500, error?.message || "Error saving video to database");
    }
});

const toggleIsPublished = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!videoId) throw new ApiError(400, "Video Id is required!");

    const video = await Video.findById(videoId);

    if (!video) throw new ApiError(404, "Video not found!");

    if(!video.owner.equals(req.user?._id)) throw new ApiError(401, "You're not valid user to toggle Publish")

    video.isPublished = !video.isPublished;

    await video.save();

    res.status(200).json(
        new ApiResponse(200, video, "Video publish status updated successfully")
    );
});

const getVideoById = asyncHandler(async (req, res)=>{
    const {title} = req.body

    if(!title)
        throw new ApiError(400, "Something went wrong !")

    const video = await Video.aggregate([
        {
            $match: {
                title: {
                    $regex : new RegExp("Hello there")
                }
            }
        }
    ])

    if(!video.length) 
        throw new ApiError(400, "Something went wrong fetching the video !")

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Video fetched successfully !"))
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;

    if (!videoId) throw new ApiError(400, "Video ID is required");
    if (!title || !description) throw new ApiError(400, "Title and description are required");

    // Get video by ID
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video not found");

    if(!video.owner.equals(req.user?._id)) throw new ApiError(401, "You cannot update the video")

    // Upload new thumbnail if provided
    if (thumbnailLocalPath) {
        try {
            const uploadedThumbnail = await uploadOnCloudinary(thumbnailLocalPath);
            video.thumbnail = uploadedThumbnail.url;
        } catch (error) {
            throw new ApiError(400, error?.message || "Error uploading thumbnail");
        }
    }

    

    // Update title and description
    video.title = title;
    video.description = description;

    await video.save();

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Video details updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res)=>{
    const {videoId} = req.params

    if(!videoId) throw new ApiError("Video Id is required !")

    const video = await Video.findById(videoId)

    if(!video) throw new ApiError(404, "Video not found !")

    if(!video.owner.equals(req.user?._id)) throw new ApiError(401, "You cannot delete the video")

    const result = await Video.aggregate([
        {
            $match:{
                _id: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            $project:{
                thumbnail: true,
                videoFile: true
            }
        }
    ])

    if(!result.length) throw new ApiError(404, "Video not found")

    const {thumbnail, videoFile} = result[0]

    const extractPublicId = (url) =>{
        const parts = url.split("/")
        const fileName = parts[parts.length - 1]

        const publicId = fileName.split(".")[0]

        const folder = parts.slice(parts.indexOf("upload") + 1, parts.length - 1).join("/")

        return `$folder/$(publicId)`

    }
    
        try {
            if(videoFile){
                const videoPublicId = extractPublicId(videoFile)
                await deleteFromCloudinary(videoPublicId, "video")
            }

            if(thumbnail){
                const thumbnailPublicId = extractPublicId(thumbnail)
                await deleteFromCloudinary(thumbnailPublicId, "image")
            }
        } catch (error) {
            throw new ApiError(500, "Failed to delete video from cloudinary !")
        }

        await Video.findByIdAndDelete(videoId)

        return res
        .status(200)
        .json(200, null, "deleted video successfully")
})

const getAllVideos = asyncHandler(async (req, res)=>{
    const {
        page =1,
        limit = 100,
        query = "",
        sortBy = "createdAt",
        sortType = "desc",
        userId
    } = req.query

    const matchStage = {}

    if (query.trim()) {
        matchStage.$or = [
            { title: { $regex: query, $options: "i" } },
            { description: { $regex: query, $options: "i" } }
        ];
    }

    if (userId) {
        matchStage.owner = new mongoose.Types.ObjectId(userId);
    }

    const sortStage = {
        [sortBy]: sortType === "asc" ? 1 : -1
    };

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const videos = await Video.aggregate([
        { $match: matchStage },
        { $sort: sortStage },
        { $skip: skip },
        { $limit: parseInt(limit) },
        {
            $project: {
                title: 1,
                description: 1,
                thumbnail: 1,
                views: 1,
                createdAt: 1,
                owner: 1
            }
        }
    ]);

    const totalVideos = await Video.countDocuments(matchStage);

    return res.status(200).json(
        new ApiResponse(200, {
            videos,
            pagination: {
                total: totalVideos,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(totalVideos / limit)
            }
        }, "Videos fetched successfully")
    );
})


export { 
    publishVideo,
    toggleIsPublished,
    getVideoById,
    updateVideo,
    deleteVideo,
    getAllVideos
 };
