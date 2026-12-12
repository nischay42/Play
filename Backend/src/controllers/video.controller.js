import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import ffmpeg from 'fluent-ffmpeg'
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { Prisma } from "@prisma/client";
import db from "../db/db.js";

const getAllVideos = asyncHandler(async (req, res) => {
    const {
        category,
        limit = 12,
        page = 1,
        random = 'false',
        sortBy = 'createdAt',
        sortOrder = 'desc',
        search = ''
    } = req.query;

    const pageNum = Number(page) || 1;
    const limitNum = Math.min(Number(limit) || 12, 50); 
    const skip = (pageNum - 1) * limitNum;
    const searchTerm = search.trim();

    const hasCategory = category && category !== "All";
    const isRandomPage = random === 'true' && pageNum === 1 && !searchTerm;

    const select = {
        id: true,
        title: true,
        thumbnail: true,
        viewCount: true,
        createdAt: true,
        duration: true,
        videoFile: true,
        category: true,
        description: true,
        owner: {
            select: { id: true, fullname: true, avatar: true, username: true },
        },
    };

    let videos;

    if (isRandomPage) {
        // Prisma has no $sample, so pick random ids in SQL, then load them
        const rows = await db.$queryRaw`
        SELECT "id" FROM "Video"
        WHERE "isPublished" = true
        ${hasCategory ? Prisma.sql`AND "category" = ${category}` : Prisma.empty}
        ORDER BY RANDOM()
        LIMIT ${limitNum}
    `;

        videos = await db.video.findMany({
            where: { id: { in: rows.map((r) => r.id) } },
            select,
        });
    } else {
        const where = { isPublished: true };
        if (hasCategory) where.category = category;
        if (searchTerm) {
            where.OR = [
                { title: { contains: searchTerm, mode: 'insensitive' } },
                { description: { contains: searchTerm, mode: 'insensitive' } },
            ];
        }

        // sortBy comes from the query string, so only allow known fields
        const direction = sortOrder === 'asc' ? 'asc' : 'desc';
        const sortFields = {
            createdAt: { createdAt: direction },
            views: { viewCount: direction },
            title: { title: direction },
        };

        const orderBy = searchTerm
            ? [{ viewCount: 'desc' }, { createdAt: 'desc' }]
            : sortFields[sortBy] ?? sortFields.createdAt;

        videos = await db.video.findMany({
            where,
            orderBy,
            skip,
            take: limitNum + 1, // one extra row tells us if there is a next page
            select,
        });
    }

    const hasMore = isRandomPage ? true : videos.length > limitNum;
    if (hasMore && !isRandomPage) videos.pop();

    const result = videos.map(({ viewCount, owner, ...v }) => ({
        ...v,
        views: viewCount,
        owner: {
            fullname: owner.fullname,
            avatar: owner.avatar,
            username: owner.username,
            channelId: owner.id,
        },
    }));

    return res.status(200).json(
        new ApiResponse(200, {
            videos: result,
            hasMore,
            currentPage: pageNum,
            totalResults: result.length,
            isRandom: isRandomPage,
            searchQuery: searchTerm || null,
        }, searchTerm ? `Found ${result.length} results for "${searchTerm}"` : "Videos fetched successfully")
    );
});

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description, category } = req.body;
    const ownerId = req.user?.id
    const isPublished =
    req.body.isPublished === undefined
        ? true
        : req.body.isPublished === "true" || req.body.isPublished === true;

    if (!ownerId) {
        throw new ApiError(401, "Unauthorized");
    }

    if (!title || !description || !category) {
        throw new ApiError(400, "Title, Description and Category are required")
    }

    const videoFilePath = req.files?.videoFile?.[0]?.path
    const thumbnailPath = req.files?.thumbnail?.[0]?.path

    if (!videoFilePath) {
        throw new ApiError(400, "Video file is required");
    }

    if (!thumbnailPath) {
        throw new ApiError(400, "Thumbnail is required");
    }
    
    ffmpeg.setFfmpegPath(ffmpegStatic)
    ffmpeg.setFfprobePath(ffprobeStatic.path)

    // Extract duration from video
    const rawDuration = await new Promise((resolve, reject) => {
        ffmpeg.ffprobe(videoFilePath, (err, metadata) => {
            if (err) return reject(err);
            resolve(metadata.format.duration)
        })
    })
    
    function formatDuration(seconds) {
        const mins = Math.floor(seconds / 60)
        const secs = Math.floor(seconds % 60)
        
        const formattedMins = mins < 10 ? `0${mins}` : mins
        const formattedSecs = secs < 10 ? `0${secs}` : secs

        return `${formattedMins}:${formattedSecs}`;
    }


    const videoDuration = formatDuration(rawDuration)
    
    const videoFile = await uploadOnCloudinary(videoFilePath)
    const thumbnail = await uploadOnCloudinary(thumbnailPath)

    if (!videoFile?.secure_url || !thumbnail?.secure_url) {
        throw new ApiError(500, "Cloudinary upload failed");
    }

    let video
    try {
        video = await db.video.create({
            data: {
                title,
                description,
                ownerId,
                category,
                isPublished,
                videoFile: videoFile.secure_url,
                thumbnail: thumbnail.secure_url,
                duration: videoDuration
            }
        })
    } catch (error) {
        await deleteFromCloudinary(videoFile.secure_url, "video")
        await deleteFromCloudinary(thumbnail.secure_url, "image")
        throw error
    }

    return res
        .status(201)
        .json(
            new ApiResponse(201, video, "Video uploaded successfully")
        )
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    
    if (!videoId) {
        throw new ApiError(400, "Video Id is missing")
    }

    const video = await db.video.findFirst({
        where: { id: videoId },
        select: {
            id: true,
            title: true,
            thumbnail: true,
            viewCount: true,
            createdAt: true,
            duration: true,
            videoFile: true,
            category: true,
            description: true,
            owner: {
                select: { id: true, fullname: true, avatar: true, username: true },
            },
        }
    })

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    const transformedVideo = {
        id: video.id,
        title: video.title,
        thumbnail: video.thumbnail,
        views: video.viewCount,
        createdAt: video.createdAt,
        duration: video.duration,
        videoFile: video.videoFile,
        category: video.category,
        description: video.description,
        owner: {
            fullname: video.owner.fullname,
            avatar: video.owner.avatar,
            username: video.owner.username,
            id: video.owner.id,
        },
    }

    return res
    .status(200)
    .json(
        new ApiResponse(200, transformedVideo, "Video fetched successfully")
    )
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description, isPublished, category } = req.body;
    const userId = req.user?.id

    if (!videoId) {
        throw new ApiError(400, "Video Id is missing")
    }

    const video = await db.video.findUnique({
        where: { id: videoId },
        select: { id: true, ownerId: true, thumbnail: true },
    });

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.ownerId !== userId) {
        throw new ApiError(403, "You can't edit this video");
    }

    const updates = {}

    if (typeof title !== 'undefined') updates.title = title
    if (typeof description !== 'undefined') updates.description = description
    if (typeof category !== 'undefined') updates.category = category
    if (typeof isPublished !== 'undefined') {
        updates.isPublished = isPublished === true || isPublished === "true"
    }

    const thumbnailPath = req.files?.thumbnail?.[0]?.path;
    let oldThumbnailUrl = null

    if (thumbnailPath) {
        const uploadedThumb = await uploadOnCloudinary(thumbnailPath);

        if (!uploadedThumb?.secure_url) {
            throw new ApiError(500, "Thumbnail upload failed")
        }

        updates.thumbnail = uploadedThumb.secure_url
        oldThumbnailUrl = video.thumbnail
    }

    const videoUpdate = await db.video.update({
        where: { id: videoId },
        data: updates,
    })

    // delete the old thumbnail only after the database points at the new one
    if (oldThumbnailUrl) {
        await deleteFromCloudinary(oldThumbnailUrl, "image")
    }

    return res
        .status(200)
        .json(new ApiResponse(200, videoUpdate, "Video Details updated successfully"))
});

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const userId = req.user.id
    
    if (!videoId) {
        throw new ApiError(400, "Video Id is missing")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }
    
    const video = await db.video.findUnique({
        where: { id: videoId },
        select: { id: true, ownerId: true, thumbnail: true, videoFile: true },
    });

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.ownerId !== userId) {
        throw new ApiError(403, "You are not allowed to delete this video");
    }

    await db.$transaction([
        db.reaction.deleteMany({
            where: { OR: [{ videoId }, { comment: { videoId } }] },
        }),
        db.comment.deleteMany({ where: { videoId } }),
        db.watchHistory.deleteMany({ where: { videoId } }),
        db.watchLater.deleteMany({ where: { videoId } }),
        db.playlistVideo.deleteMany({ where: { videoId } }),
        db.videoView.deleteMany({ where: { videoId } }),
        db.video.delete({ where: { id: videoId } }),
    ])
    
    await Promise.all([
        deleteFromCloudinary(video.videoFile, 'video'),
        deleteFromCloudinary(video.thumbnail, 'image')
    ])

    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Video Deleted Successfully")
        )

});

const togglePublisherStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const userId = req.user.id
    
    if (!videoId) {
        throw new ApiError(400, "Video Id is missing");
    }
    
    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const video = await db.video.findUnique({
        where: { id: videoId },
        select: { id: true, ownerId: true, isPublished: true },
    });

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.ownerId !== userId) {
        throw new ApiError(403, "You are not allowed to update published status");
    }

    const videoUpdate = await db.video.update({
        where: { id: videoId },
        data: { isPublished: !video.isPublished }
    })

    return res
        .status(200)
        .json(
            new ApiResponse(200, { isPublished: videoUpdate.isPublished  }, "Publish status updated successfully")
        )
})

const addVideoView = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const watchDuration = Number(req.body.watchDuration) || 0
    const userId = req.user?.id

    const ip = (
        req.headers['x-forwarded-for']?.split(',')[0] ||
        req.socket.remoteAddress
    )?.trim()

    if (!videoId) {
        throw new ApiError(400, 'Invalid video ID')
    }

    const video = await db.video.findUnique({
        where: { id: videoId },
        select: { id: true, viewCount: true },
    })
    if (!video) {
        throw new ApiError(404, 'Video not found')
    }

    const minimumWatchTime = 5 // seconds

    if (watchDuration && watchDuration < minimumWatchTime) {
        return res.status(200).json(
            new ApiResponse(200, {
                viewCounted: false,
                message: `Must watch at least ${minimumWatchTime} seconds`,
            }, 'Insufficient watch time')
        )
    }

    const now = new Date()
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const existingView = await db.videoView.findFirst({
        where: {
            videoId,
            createdAt: { gte: last24Hours },
            ...(userId ? { userId } : { ip, userId: null }),
        },
        select: { id: true },
    })

    if (existingView) {
        // watching again: add to the watch time, don't count a new view
        if (watchDuration) {
            await db.videoView.update({
                where: { id: existingView.id },
                data: { totalWatchTime: { increment: watchDuration } },
            })
        }

        return res.status(200).json(
            new ApiResponse(200, {
                viewCounted: false,
                message: 'View already counted',
            }, 'View already counted')
        )
    }

    const results = await db.$transaction([
        db.videoView.create({
            data: {
                videoId,
                userId: userId || null,
                ip: userId ? null : ip,
                totalWatchTime: watchDuration,
            },
        }),
        db.video.update({
            where: { id: videoId },
            data: { viewCount: { increment: 1 } },
            select: { viewCount: true },
        }),
        // watch history: replace any old row so the video moves to "just watched"
        ...(userId
            ? [
                db.watchHistory.deleteMany({ where: { userId, videoId } }),
                db.watchHistory.create({ data: { userId, videoId } }),
            ]
            : []),
    ])

    return res.status(200).json(
        new ApiResponse(200, {
            viewCounted: true,
            totalViews: results[1].viewCount,
        }, 'View counted successfully')
    )
})

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublisherStatus,
    addVideoView
}
