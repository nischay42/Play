import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import db from "../db/db.js";

const getChannelStats = asyncHandler(async (req, res) => {
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400,  'User Id not found')
    }
    const [viewStats, totalLikes, subscriberCount] = await Promise.all([
       db.video.aggregate({
        where: { ownerId: userId },
        _sum: { viewCount: true }
       }),
       db.reaction.count({
        where: {
            reactionType: 'like',
            video: { ownerId: userId }
        }
       }),
       db.subscription.count({
        where: { channelId: userId }
       }),
    ])

    const stats = {
        totalViews: viewStats._sum.viewCount ?? 0,
        totalLikes: totalLikes ?? 0
    }

   return res
        .status(200)
        .json(
            new ApiResponse(200, {...stats, totalSubscribers: subscriberCount }, "Dashboard stats fetched successfully")
        )
})

const getChannelVideosStats = asyncHandler(async (req, res) => {
    const userId = req.user?.id
    const { page = 1, limit = 10 } = req.query

    if (!userId) {
        throw new ApiError(400, 'User Id not found')
    }

    const skip = (Number(page) - 1) * Number(limit)

    const [videos, totalVideos] = await Promise.all([
        db.video.findMany({
            where: { ownerId: userId },
            orderBy: { createdAt: 'desc'},
            skip,
            take: Number(limit),
            select: {
                id: true,
                thumbnail: true,
                viewCount: true,
                title: true,
                isPublished: true,
                createdAt: true,
            }
        }),
        db.video.count({
            where: { ownerId: userId }
        })
    ])

    const reactionGroups = await db.reaction.groupBy({
        by: ['videoId', 'reactionType'],
        where: { videoId: { in: videos.map((v) => v.id) } },
        _count: { _all: true },
    })

    const countsByVideo = new Map();
    for (const g of reactionGroups) {
        const entry = countsByVideo.get(g.videoId) ?? { like: 0, dislike: 0 };
        entry[g.reactionType] = g._count._all;
        countsByVideo.set(g.videoId, entry);
    }

    const videoWithStats = videos.map(({ viewCount, ...v}) => ({
        ...v,
        views: viewCount,
        likesCount: countsByVideo.get(v.id)?.like ?? 0,
        dislikesCount: countsByVideo.get(v.id)?.dislike ?? 0,
    }));

    return res
      .status(200)
      .json(
          new ApiResponse(200, {
            videos: videoWithStats,
            pagination: {
            currentPage: Number(page),
            totalPages: Math.ceil(totalVideos / Number(limit)),
            totalVideos,
            hasMore: skip + videos.length < totalVideos
            }}, "Channel videos fetched successfully")
      )
})

const getChannelVideo = asyncHandler(async (req, res) => {

    const { owner } = req.params
    const sortType = req.query.sortType;

    if (!owner) {
        throw new ApiError(400, "owner not found");
    }

    const videos = await db.video.findMany({
        where: { ownerId: owner, isPublished: true },
        orderBy: { createdAt: sortType },
        select: {
            id: true,
            title: true,
            thumbnail: true,
            videoFile: true,
            duration: true,
            category: true,
            viewCount: true,
            createdAt: true,  
            owner: {
                select: {
                    username: true,
                    fullname: true,
                    avatar: true,
                },
            },
        },
    })

    const result = videos.map(({ viewCount, ...v }) => ({
        ...v,
        views: viewCount,
    }));

    return res
        .status(200)
        .json(
            new ApiResponse(200, result, "Video fetched successfully")
        )
})

export {
    getChannelStats,
    getChannelVideosStats,
    getChannelVideo
}