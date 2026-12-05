import { ApiError } from '../utils/apiError.js'
import { ApiResponse } from '../utils/apiResponse.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import db from "../db/db.js";

const toggleVideoLike = asyncHandler(async (req, res) => {
    const { videoId, type } = req.params
    const userId = req.user?.id
    
    if (!videoId || !type) {
        throw new ApiError(400, "video Id or type is missing")
    }

    if (!["like", "dislike"].includes(type)) {
        throw new ApiError(400, "type must be 'like' or 'dislike'")
    }

    const existingReaction = await db.reaction.findFirst({ 
        where: { videoId, ownerId: userId },
    });
    
    if (existingReaction) {
        // If same reaction clicked again → remove it (unlike/undislike)
        if (existingReaction.reactionType === type) {
            await db.reaction.delete({ where: { id: existingReaction.id } })      
            return res
                .status(200)
                .json(new ApiResponse(200, {}, `${type} removed`))
        }
        // switching from like→dislike or dislike→like
        await db.reaction.update({
            where: { id: existingReaction.id },
            data: { reactionType: type },
        })
        return res
            .status(200)
            .json(new ApiResponse(200, {}, `Switched to ${type}`))
    }

    await db.reaction.create({
        data: { videoId, ownerId: userId, reactionType: type },
    })
    
    return res
        .status(200)
        .json(new ApiResponse(200, {}, `${type} added`))
})

const toggleCommentsLike = asyncHandler(async (req, res) => {
    const { commentId, type } = req.params
    const userId = req.user?.id

    if (!commentId || !type) {
        throw new ApiError(400, "comment Id or type is missing")
    }

    if (!["like", "dislike"].includes(type)) {
        throw new ApiError(400, "type must be 'like' or 'dislike'")
    }

    const existingReaction = await db.reaction.findFirst({ where: { commentId, ownerId: userId } })

    if (existingReaction) {
        if (existingReaction.reactionType === type) {
             // If same reaction clicked again → remove it (unlike/undislike)
            await db.reaction.delete({ where: { id: existingReaction.id } })
            return res
                .status(200)
                .json(
                    new ApiResponse(200, {}, `${type} removed`)
                )
        } else {
            // If switching from like→dislike or dislike→like
            await db.reaction.update({
                where: { id: existingReaction.id },
                data: { reactionType: type }
            })
            return res
               .status(200)
               .json(
                   new ApiResponse(200, {}, `Switched to ${type}`)
               )
        }
    }

    await db.reaction.create({
       data: { commentId, ownerId: userId, reactionType: type }
    })
    
    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, `${type} added`)
        )
    
})

const toggleTweenLike = asyncHandler(async (req, res) => {
    const { tweetId, type } = req.params
    const userId = req.user?.id

    if (!userId || !type) {
        throw new ApiError(400, "User Id is missing for tweet")
    }

    if (!["like", "dislike"].includes(type)) {
        throw new ApiError(400, "type must be 'like' or 'dislike'")
    }

    const existingReaction = await db.reaction.findFirst({ where: { tweetId, ownerId: userId}})

    if (existingReaction) {
        if (existingReaction.reactionType === type) {
             // If same reaction clicked again → remove it (unlike/undislike)
            await db.reaction.delete({ where: { id: existingReaction.id } })
            return res
                .status(200)
                .json(
                    new ApiResponse(200, {}, `${type} removed`)
                )
        } else {
            // If switching from like→dislike or dislike→like
            await db.reaction.update({
                where: { id: existingReaction.id },
                data: { reactionType: type }
            })
            return res
               .status(200)
               .json(
                   new ApiResponse(200, {}, `Switched to ${type}`)
               )
        }
    }

    await db.reaction.create({
        data: { tweetId, ownerId: userId, reactionType: type }
    })
    
    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, `${type} added`)
        )
    
    
})

const getLikedVideos = asyncHandler(async (req, res) => {
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const reactions = await db.reaction.findMany({
        where: {
            ownerId: userId,
            reactionType: "like",
            videoId: { not: null }
        },
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            createdAt: true,
            video: {
                select: {
                    id: true,
                    title: true,
                    thumbnail: true,
                    videoFile: true,
                    duration: true,
                    viewCount: true,
                    createdAt: true,
                    owner: {
                        select: { id: true, fullname: true, username: true, avatar: true },
                    },
                },
            },
        }
    })
    
    const likedVideos = reactions
    .map((reac) => reac.video)
    .filter((video) => video !== null)
    .map(({ viewCount, owner, ...video }) => ({
        ...video,
        views: viewCount,
        owner: {
            fullname: owner.fullname,
            avatar: owner.avatar,
            username: owner.username,
            channelId: owner.id,
        },
    }))
    
    const dislikedVideos = await db.reaction.count({
        where: {
            ownerId: userId, 
            reactionType: "dislike", 
            videoId: { not: null }
        }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, { LikedCount: likedVideos.length, DislikedCount: dislikedVideos, likedVideos }, "All liked videos fetched")
        )
})

const getVideoLikes = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const userId = req.user?.id

    if (!videoId) {
        throw new ApiError(400, "Invalid videoId")
    }

    const [likesCount, dislikesCount, userReactionRecord] = await Promise.all([
        db.reaction.count({
            where: { videoId, reactionType: "like" }
        }),
        db.reaction.count({
            where: { videoId, reactionType: "dislike" }
        }),
        userId
            ? db.reaction.findUnique({
                where: { ownerId_videoId: { ownerId: userId, videoId } },
                select: { reactionType: true },
            })
            : null,
    ])

    const result = {
        likesCount,
        dislikesCount,
        userReaction: userReactionRecord?.reactionType ?? null,
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, result, "Video likes fetched")
        )
})


const getCommentsLikes = asyncHandler(async (req, res) => {
    const { commentId } = req.params
    const userId = req.user?.id

    if (!commentId) {
        throw new ApiError(400, "Invalid videoId")
    }

    const [likesCount, dislikesCount, userReactionRecord] = await Promise.all([
        db.reaction.count({
            where: { commentId, reactionType: "like" }
        }),
        db.reaction.count({
            where: { commentId, reactionType: "dislike" }
        }),
        userId 
            ?   db.reaction.findUnique({
                where: { ownerId_commentId: { ownerId: userId, commentId } },
                select: { reactionType: true },
            })
            :   null,
    ])

    const result = {
        likesCount,
        dislikesCount,
        userReaction: userReactionRecord?.reactionType ?? null,
    };

    return res
        .status(200)
        .json(
            new ApiResponse(200, result, "Video likes fetched")
        )
})

const getTweetLikes = asyncHandler(async (req, res) => {
    const { tweetId } = req.params
    const userId = req.user?.id

    if (!tweetId) {
        throw new ApiError(400, "Invalid videoId")
    }

    const [likesCount, dislikesCount, userReactionRecord] = await Promise.all([
        db.reaction.count({
            where: { tweetId, reactionType: "like"}
        }),
        db.reaction.count({
            where: { tweetId, reactionType: "dislike"}
        }),
        userId
            ? db.reaction.findUnique({
                where: { ownerId_tweetId: { ownerId: userId, tweetId } },
                select: { reactionType: true },
            })
            : null,
    ])

    const result = {
        likesCount,
        dislikesCount,
        userReaction: userReactionRecord?.reactionType ?? null,
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, result, "Video likes fetched")
        )
})

export {
    toggleCommentsLike,
    toggleTweenLike,
    toggleVideoLike,
    getLikedVideos,
    getVideoLikes,
    getCommentsLikes,
    getTweetLikes
}
