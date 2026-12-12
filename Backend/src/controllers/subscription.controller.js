import { ApiError } from "../utils/apiError.js"
import { ApiResponse } from "../utils/apiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"
import db from "../db/db.js";

const toggleSubscription = asyncHandler(async (req, res) => {
    const { channelId } = req.params
    const userId = req.user?.id

    if (!channelId) {
        throw new ApiError(400, "Channel Id is required");
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const alreadySubscribed = await db.subscription.findUnique({ 
        where: { subscriberId_channelId: { subscriberId: userId,  channelId } },
        select: { id: true }
    })

    if (alreadySubscribed) {
        await db.subscription.delete({
            where: { subscriberId_channelId: { subscriberId: userId,  channelId } }
        })
        
        return res
            .status(200)
            .json(
                new ApiResponse(200, {}, "Channel unsubscribed")
            )
    }

    await db.subscription.create({
        data: { subscriberId: userId, channelId }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Channel subscribed")
        )

})

// controller to reutnr subscriber list of a channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const { channelId } = req.params
    const userId = req.user?.id

    if (!channelId) {
        throw new ApiError(400, "Channel Id is required")
    }

    const [subscribersCount, userSubscription] = await Promise.all([
        db.subscription.count({
            where: { channelId },
        }),
        userId
            ? db.subscription.findUnique({
                where: { subscriberId_channelId: { subscriberId: userId, channelId } },
                select: { id: true },
            })
            : null,
    ])

    const result = {
        subscribersCount,
        isSubscribed: !!userSubscription,
        isChannelOwner: userId ? channelId === userId : false,
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, result, "Channel subscription fetched")
        )
})

// controller to return channel list to which user has subscribed
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const userId = req.user?.id 

    if (!userId) {
        throw new ApiError(400, "User Id is required")
    }

    const subscriptions = await db.subscription.findMany({
        where: { subscriberId: userId },
        orderBy: { createdAt: 'desc' },
        select: {
            channel: {
                select: {
                    id: true,
                    username: true,
                    fullname: true,
                    avatar: true,
                    videos: {
                        where: { isPublished: true },
                        orderBy: { createdAt: 'desc' },
                        take: 3,
                        select: {
                            id: true,
                            title: true,
                            thumbnail: true,
                            viewCount: true, 
                            duration: true,
                            createdAt: true,
                            category: true,
                            videoFile: true,
                        },
                    },
                },
            },
        },
    })

    const subscriber = subscriptions.map(({ channel }) => ({
        id: channel.id,
        subscriberId: channel.id, 
        username: channel.username,
        fullname: channel.fullname,
        avatar: channel.avatar,
        videos: channel.videos.map(({ viewCount, ...v }) => ({
            ...v,
            views: viewCount,
        })),
    }))

    return res
        .status(200)
        .json(
            new ApiResponse(200, { count: subscriber.length, subscriber }, "subscribed channels")
        )
})

const getChannelSubscribers = asyncHandler(async (req, res) => {
    const { channelId } = req.params
    const userId = req.user?.id

    if (!channelId) {
        throw new ApiError(400, "Channel Id is required")
    }

    const rows = await db.subscription.findMany({
        where: { channelId },
        select: {
            subscriber: {
                select: {
                    id: true,
                    fullname: true,
                    username: true,
                    avatar: true,
                    _count: { select: { channel: true } }, // how many subscribe to THIS subscriber
                },
            },
        },
    })

    // which of these subscribers does the logged-in user subscribe to?
    let followedIds = new Set()
    if (userId && rows.length) {
        const followed = await db.subscription.findMany({
            where: {
                subscriberId: userId,
                channelId: { in: rows.map((r) => r.subscriber.id) },
            },
            select: { channelId: true },
        })
        followedIds = new Set(followed.map((f) => f.channelId))
    }

    const subscribers = rows
        .map(({ subscriber: s }) => ({
            subscriberId: s.id,
            fullname: s.fullname,
            username: s.username,
            avatar: s.avatar,
            subscribersCount: s._count.channel,
            isSubscribed: followedIds.has(s.id),
        }))
        .sort((a, b) => b.subscribersCount - a.subscribersCount)

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { count: subscribers.length, subscribers },
                "Channel subscribers fetched successfully"
            )
        )
})

export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels,
    getChannelSubscribers
}