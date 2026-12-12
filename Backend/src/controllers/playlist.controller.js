import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import db from "../db/db.js";

const createPlaylist = asyncHandler(async (req, res) => {
    const {name} = req.body
    const userId = req.user?.id
    
    if (!name) {
        throw new ApiError(400, "Name is required")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    await db.playlist.create({ data: { name, ownerId: userId } })

   return res
    .status(200)
    .json(
        new ApiResponse(200, {}, "Playlist created successflly")
    )
})

const getUserPlaylists = asyncHandler(async (req, res) => {
    const {videoId} =  req.params
    const userId =  req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    if (!videoId) {
        throw new ApiError(400, "Video Id is missing")
    }
    
    const playlists = await db.playlist.findMany({ 
        where: { ownerId: userId }, 
        select: {
            id: true,
            name: true,
            videos: {
                where: { videoId },
                select: { id: true},
                take: 1
            },
            _count: {
            select: { videos: true },
        },
        } 
    })

    const userPlaylists = playlists.map(({ videos, _count, ...p }) => ({
        ...p,
        isVideoInPlaylist: videos.length > 0,
        videosCount: _count.videos,
    }));

    return res
        .status(200)
        .json(
            new ApiResponse(200, userPlaylists, "Playlistas fetched successfully")
        )
})

const getAllPlaylists = asyncHandler(async (req, res) => {
    const userId = req.user?.id
    const { page = 1, limit = 10, type = 'all' } = req.query

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const skip = (pageNum - 1) * limitNum

    let where
    if (type === 'user') {
        where = { ownerId: userId }
    } else if (type === 'saved') {
        where = { savedBy: { some: { userId } } }
    } else {
        where = {
            OR: [
                { ownerId: userId },
                { savedBy: { some: { userId } } },
            ]
        }
    }

    const [rawPlaylists, totalCount] = await Promise.all([
        db.playlist.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take: limitNum,
            select: {
                id: true,
                name: true,
                isPrivate: true,
                createdAt: true,
                ownerId: true,
                owner: {
                    select: { id: true, fullname: true, username: true },
                },
                videos: {
                    orderBy: { addedAt: 'asc' },
                    take: 1,
                    select: {
                        video: { select: { thumbnail: true } },
                    },
                },
                _count: { select: { videos: true } }
            }
        }),
        db.playlist.count({ where }),
    ])

    const playlists = rawPlaylists.map((p) => {
        const firstVideo = p.videos[0]?.video
        const base = {
            id: p.id,
            name: p.name,
            thumbnail: firstVideo?.thumbnail ?? null,
            videoId: firstVideo?.id ?? null,
            videosCount: p._count.videos,
            createdAt: p.createdAt,
        }

        if (p.ownerId === userId) {
            // user's own playlist
            return { ...base, isPrivate: p.isPrivate, owner: p.owner }
        }
        // saved playlist from someone else
        return { ...base, owner: p.owner }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, {
                playlists,
                pagination: {
                    currentPage: pageNum,
                    totalPages: Math.ceil(totalCount / limitNum),
                    totalPlaylists: totalCount,
                    hasMore: skip + playlists.length < totalCount
                }
            }, "Playlists fetched successfully")
        )
})

const getPlaylistById = asyncHandler(async (req, res) => {
    const { playlistId } = req.params
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "Invalid playlist ID")
    }

    const playlist = await db.playlist.findFirst({
        where: { id: playlistId },
        select: {
            id: true,
            name: true,
            description: true,
            isPrivate: true,
            createdAt: true,
            updatedAt: true,
            owner: {
                select: {
                    id: true,
                    fullname: true,
                    username: true,
                    avatar: true,
                }
            },
            videos: {
                orderBy: { addedAt: 'asc' },
                select: {
                    video: {
                        select: {
                            id: true,
                            title: true,
                            thumbnail: true,
                            viewCount: true,
                            createdAt: true,
                            duration: true,
                            videoFile: true,
                            owner: {
                                select: {
                                    id: true,
                                    fullname: true,
                                    username: true,
                                    avatar: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    })

    if (!playlist) {
        throw new ApiError(404, "Playlist not found")
    }

    // Transform to match desired structure
   const transformedPlaylist = {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        isPrivate: playlist.isPrivate,
        createdAt: playlist.createdAt,
        updatedAt: playlist.updatedAt,
        owner: {
            ...playlist.owner,
            isUser: userId ? playlist.owner.id === userId : false,
        },
        videos: playlist.videos.map(({ video }) => ({
            id: video.id,
            title: video.title,
            thumbnail: video.thumbnail,
            views: video.viewCount,
            createdAt: video.createdAt,
            duration: video.duration,
            videoFile: video.videoFile,
            owner: {
                fullname: video.owner.fullname,
                avatar: video.owner.avatar,
                username: video.owner.username,
                channelId: video.owner.id,
            },
        })),
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, transformedPlaylist, "Playlist fetched successfully")
        )
})

const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const {playlistId, videoId} = req.params
    const userId = req.user?.id

    if (!playlistId || !videoId) {
        throw new ApiError(400, "Playlist Id or video Id is missing")
    }

    const playlist = await db.playlist.findFirst({
        where: { id: playlistId, ownerId: userId },
        select: { id: true }
    });

    if (!playlist) throw new ApiError(404, "Playlist not found or you don't have permission");

    const videoExists = await db.playlistVideo.findUnique({
        where: { playlistId_videoId: { playlistId, videoId }, },
        select: { id: true }
    })

    if (videoExists) {
        throw new ApiError(400, "Video already in playlist")
    }   

    // add video to playlist
    await db.playlistVideo.create({
        data: { playlistId, videoId }
    })

    
    return res
        .status(200)
        .json(
            new ApiResponse(200, playlist, "Video added to playlist")
        );
})

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params
    const userId = req.user?.id  

    if (!playlistId || !videoId) {
        throw new ApiError(400, "Playlist Id or video Id is missing")
    }

    const playlist = await db.playlist.findFirst({
        where: { id: playlistId, ownerId: userId },
        select: { id: true }
    });

    if (!playlist) {
        throw new ApiError(404, "Playlist not found or you don't have permission")
    }

    const videoExists = await db.playlistVideo.findUnique({
        where: { playlistId_videoId: { playlistId, videoId }, },
        select: { id: true }
    })

    if (!videoExists) {
        throw new ApiError(400, "Video not found in playlist")
    }

    // Remove video from playlist
    await db.playlistVideo.delete({
        where: { playlistId_videoId: { playlistId, videoId } }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, playlist, "Video removed from playlist")
        );

})

const deletePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "playlist Id not found")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const playlist = await db.playlist.findFirst({ where: { id: playlistId }, select: { ownerId: true } });
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (playlist.ownerId?.toString() !== userId.toString()) {
    throw new ApiError(403, "You are not allowed to delete this playlist");
    }

    await db.playlistVideo.deleteMany({ where: { playlistId } })
    await db.playlist.delete({ where: { id: playlistId } })

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Playlist deleted successfully")
        )
})

const updatePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    const {name, description, isPrivate} = req.body
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "Playlist Id not found")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const updates = {}
    if (typeof name !== "undefined") {
        const trimmedName = String(name).trim()
        if (!trimmedName) {
            throw new ApiError(400, 'Playlist name cannot be empty')
        }
        updates.name = trimmedName
    }
    if (typeof description !== "undefined") updates.description = description
    if (typeof isPrivate !== "undefined") updates.isPrivate = isPrivate

    if (Object.keys(updates).length === 0) {
        // Nothing to update!
        throw new ApiError(400, "No fields provided to update");
    }

    // verify ownership before update
    const playlist = await db.playlist.findFirst({ 
        where: { id: playlistId },
        select: { ownerId: true }
    });

    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (playlist.ownerId?.toString() !== userId.toString()) {
    throw new ApiError(403, "You are not allowed to update this playlist");
    }
    
    const updatedPlaylist = await db.playlist.update({
        where: { id: playlistId },
        data:{ ...updates }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, updatedPlaylist, "Playlist updated successfully")
        )
})

const savePlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "Playlist Id is invalid")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    // Verify playlist exists
    const playlist = await db.playlist.findUnique({ 
        where: { id: playlistId },
        select: { id: true, ownerId: true, isPrivate: true },
    })

    if (!playlist) {
        throw new ApiError(404, "Playlist not found")
    }

    // can't save someone else's private playlist
    if (playlist.isPrivate && playlist.ownerId !== userId) {
        throw new ApiError(403, "This playlist is private")
    }

    const alreadySaved = await db.savedPlaylist.findUnique({
        where: { userId_playlistId: { userId, playlistId } },
        select: { id: true }
    })
    if (alreadySaved) throw new ApiError(400, "Playlist is already saved")

    // Add playlist to user's savedPlaylists
    const saved = await db.savedPlaylist.create({
        data: { userId, playlistId },
    })
    

    return res
        .status(200)
        .json(
            new ApiResponse(200, saved, "Playlist saved successfully")
        )
})

const removeFromSavedPlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "Playlist Id is invalid")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const playlist = await db.playlist.findUnique({
        where: { id: playlistId },
        select: { id: true, ownerId: true, isPrivate: true },
    })
    if (!playlist) throw new ApiError(404, "Playlist not found")

    const { count }  = await db.savedPlaylist.deleteMany({
        where: { userId, playlistId },
    })

    if (count === 0) throw new ApiError(400, "Playlist is not saved")

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Playlist removed from saved")
        )
})

const addToWatchLater = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const userId = req.user?.id

    if (!videoId) {
        throw new ApiError(400, "Video Id is invalid")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const video = await db.video.findFirst({ where: { id: videoId }, select: { id: true } })
    if (!video) {
        throw new ApiError(404, "Video not found")
    }

    const user = await db.user.findFirst({ where: { id: userId }, select: { id: true } })
    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isInWatchLater = await db.watchLater.findFirst({
        where: { userId, videoId },
        select: { id: true },
    })
    if (isInWatchLater) {
        throw new ApiError(400, "Video is already in watch later")
    }

    await db.watchLater.create({
        data: { userId, videoId }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, user.watchLater, "Video added to watch later")
        )
})

const removeFromWatchLater = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const userId = req.user?.id

    if (!videoId) {
        throw new ApiError(400, "Video Id is invalid")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const user = await db.user.findFirst({ where: { id: userId }, select: { id: true } })
    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isInWatchLater = await db.watchLater.findFirst({
        where: { userId, videoId },
        select: { id: true },
    })
    if (!isInWatchLater) {
        throw new ApiError(400, "Video is not in watch later")
    }
 
    const { count } = await db.watchLater.deleteMany({
        where: { userId, videoId },
    })
    if (count === 0) throw new ApiError(404, "Video not in watch later")

    return res
        .status(200)
        .json(
            new ApiResponse(200, user.watchLater, "Video removed from watch later")
        )
})

const getWatchLaterVideos = asyncHandler(async (req, res) => {
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const watchLater = await db.watchLater.findMany({
        where: { userId },
        orderBy: { addedAt: 'desc' },
        select: {
            video: {
                select: {
                    id: true,
                    title: true,
                    thumbnail: true,
                    viewCount: true,
                    createdAt: true,
                    duration: true,
                    videoFile: true,
                    owner: {
                        select: { id: true, fullname: true, username: true, avatar: true },
                    },
                },
            },
        },
    })

    const videos = watchLater.map(({ video }) => ({
        id: video.id,
        title: video.title,
        thumbnail: video.thumbnail,
        views: video.viewCount,
        createdAt: video.createdAt,
        duration: video.duration,
        videoFile: video.videoFile,
        owner: {
            fullname: video.owner.fullname,
            avatar: video.owner.avatar,
            username: video.owner.username,
            channelId: video.owner.id,
        },
    }))

    return res
        .status(200)
        .json(new ApiResponse(200, videos, "Watch later videos fetched successfully"))
})

const isVideoInWatchLater = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const userId = req.user?.id

    if (!videoId) {
        throw new ApiError(400, "Video Id is invalid")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const isInWatchLater = await db.watchLater.findFirst({
        where: { userId, videoId },
        select: { id: true },
    })

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { isInWatchLater: Boolean(isInWatchLater) },
                "Watch later status fetched successfully"
            )
        )
})

const getPublicPlaylist = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, sortBy = 'createdAt', search = '' } = req.query

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const skip = (pageNum - 1) * limitNum

    const where = { isPrivate: false }

    if (search) {
        where.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
        ]
    }

    // sortBy comes from the query string, so only allow known fields
    const orderByMap = {
        createdAt: { createdAt: 'desc' },
        name: { name: 'desc' },
        videosCount: { videos: { _count: 'desc' } },
    }
    const orderBy = orderByMap[sortBy] ?? orderByMap.createdAt

    const [rawPlaylists, totalCount] = await Promise.all([
        db.playlist.findMany({
            where,
            orderBy,
            skip,
            take: limitNum,
            select: {
                id: true,
                name: true,
                isPrivate: true,
                createdAt: true,
                owner: {
                    select: { id: true, fullname: true, username: true },
                },
                videos: {
                    orderBy: { addedAt: 'asc' },
                    take: 1,
                    select: {
                        video: { select: { id: true, thumbnail: true } },
                    },
                },
                _count: { select: { videos: true } },
            },
        }),
        db.playlist.count({ where }),
    ])

    const playlists = rawPlaylists.map((p) => {
        const firstVideo = p.videos[0]?.video
        return {
            id: p.id,
            name: p.name,
            thumbnail: firstVideo?.thumbnail ?? null,
            videoId: firstVideo?.id ?? null,
            videosCount: p._count.videos,
            createdAt: p.createdAt,
            isPrivate: p.isPrivate,
            owner: p.owner.id,
            ownerFullname: p.owner.fullname,
            ownerUsername: p.owner.username,
        }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, {
                playlists,
                pagination: {
                    currentPage: pageNum,
                    totalPages: Math.ceil(totalCount / limitNum),
                    totalPlaylists: totalCount,
                    hasMore: skip + playlists.length < totalCount,
                },
            }, "Public playlists fetched successfully")
        )
})

const checkPlaylistSaved = asyncHandler(async (req, res) => {
    const { playlistId } = req.params
    const userId = req.user?.id

    if (!playlistId) {
        throw new ApiError(400, "Invalid playlist ID")
    }

    if (!userId) {
        throw new ApiError(401, "Unauthorized")
    }

    const saved = await db.savedPlaylist.findUnique({
        where: { userId_playlistId: { userId, playlistId } },
        select: { id: true },
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, { isSaved: !!saved }, "Playlist save status fetched")
        )
})

const getChannelPlaylist = asyncHandler(async (req, res) => {

    const { username } = req.params 

    if (!username) {
        throw new ApiError(400, "Username not found")
    }

    const user = await db.user.findUnique({
        where: { username: username.toLowerCase() },
        select: { id: true },
    })
    if (!user) {
        throw new ApiError(404, "Channel not found")
    }

    const rawPlaylists = await db.playlist.findMany({
        where: { ownerId: user.id, isPrivate: false },
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            name: true,
            createdAt: true,
            owner: {
                select: { fullname: true, username: true },
            },
            videos: {
                orderBy: { addedAt: 'asc' },
                take: 1,
                select: {
                    video: { select: { id: true, thumbnail: true } },
                },
            },
            _count: { select: { videos: true } },
        },
    })

    const playlists = rawPlaylists.map((p) => {
        const firstVideo = p.videos[0]?.video
        return {
            id: p.id,
            name: p.name,
            thumbnail: firstVideo?.thumbnail ?? null,
            videoId: firstVideo?.id ?? null,
            videosCount: p._count.videos,
            createdAt: p.createdAt,
            fullname: p.owner?.fullname,
            username: p.owner?.username
        }
    })

    return res
        .status(200)
        .json(new ApiResponse(200, { playlists }, "Channel Playlist fetched successfully"))
})

export {
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    deletePlaylist,
    updatePlaylist,
    savePlaylist,
    removeFromSavedPlaylist,
    addToWatchLater,
    removeFromWatchLater,
    getWatchLaterVideos,
    isVideoInWatchLater,
    getAllPlaylists,
    getPublicPlaylist,
    checkPlaylistSaved,
    getChannelPlaylist
}
