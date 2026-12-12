import {ApiError} from "../utils/apiError.js"
import {ApiResponse} from "../utils/apiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import db from "../db/db.js";

const createTweet = asyncHandler(async (req, res) => {
    
    const { content } = req.body
    const ownerId = req.user.id

    if (!content) {
        throw new ApiError(400, "content not found")
    }

    if (!ownerId) {
        throw new ApiError(400, "Owner Id is missing")
    }

    await db.tweet.create({
        data: { content, ownerId }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Tweet created successfully")
        )
})

const  getUserTweets = asyncHandler(async (req, res) => {
    
    const { channelId } = req.params

    if (!channelId) {
        throw new ApiError(400, "Channel Id is missing")
    }

    const tweets = await db.tweet.findMany({
        where: { ownerId: channelId },
        select: { 
            id: true,
            content: true,
            createdAt: true,
            owner: {
                select: {
                    fullname: true,
                    username: true,
                    avatar: true,
                }
            }
        }
    })
    
    return res
        .status(200)
        .json(
            new ApiResponse(200, {count: tweets.length, tweets}, "User tweets fetched successfully")
        )
})

const updateTweet = asyncHandler(async (req, res) => {
    const { tweetId } = req.params
    const { content } = req.body
    const userId = req.user.id

    if (!tweetId) {
        throw new ApiError(400, "Invalid tweet ID")
    }

    if (!content || !content.trim()) {
        throw new ApiError(400, "Tweet content is required")
    }

    const trimmedContent = content.trim()

    if (trimmedContent.length > 280) {
        throw new ApiError(400, "Tweet cannot exceed 280 characters")
    }

    const updatedTweet = await db.tweet.update({
        where: { id: tweetId },
        data: { content: trimmedContent }
    })

    if (!updatedTweet) {
        throw new ApiError(404, "Tweet not found or you don't have permission to update it")
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, updatedTweet, "Tweet updated successfully")
        )
})

const deleteTweet = asyncHandler(async (req, res) => {
    const userId = req.user._id
    const { tweetId } = req.params

    if (!tweetId) {
        throw new ApiError(400, "Tweet Id is missing")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const tweet = await db.tweet.findFirst({ where: { id: tweetId }, select: { ownerId: true }})
    
    if (!tweet) {
        throw new ApiError(404, "Tweet not found")
    }

    if (tweet.ownerId.toString() !== userId.toString()) {
        throw new ApiError(403, "You are not allowed to delete this tweet")
    }
    await db.$transaction([
        db.reaction.deleteMany({ where: { tweetId } }),
        db.tweet.delete({ where: { id: tweetId } }),
    ])

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Tweet deleted successfully")
        )
})

export {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
}