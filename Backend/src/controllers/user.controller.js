import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/apiError.js';
import { uploadOnCloudinary, deleteFromCloudinary } from '../utils/cloudinary.js';
import { ApiResponse } from "../utils/apiResponse.js";
import jwt from 'jsonwebtoken';
import bcrypt from "bcrypt";
import db from "../db/db.js";

const generateAccessToken = (user) => 
    jwt.sign(
        {
        _id: user.id,
        email: user.username,
        fullname: user.fullname,
    },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY}
    )

const generateRefreshToken = (user) =>
    jwt.sign(
        { _id: user.id },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRY}
    )

const generateAccessAndRefreshTokens = async (userId) => {
    try {
        const user = await db.user.findUnique({ where: { id: userId } });
        if (!user) throw new Error("User not found");

        const accessToken = generateAccessToken(user)
        const refreshToken = generateRefreshToken(user)

        await db.user.update({
            where: { id: userId },
            data: { refreshToken },
        });

        return {accessToken, refreshToken}

    } catch (error) {
        throw new ApiError(500, "Something went wrong while generating refresh and access token")
    }
}

const registerUser = asyncHandler( async (req, res) => {
    // get user details from fontend
    // validation - not empty
    // check if user already exists: username, email
    // check for image, check for avatar
    // upload them to cloudinary, avatar
    // create user object - create entry in db
    // remove password and refresh token field from response
    // check for user creation
    // return res


    const { fullname, email, username, password } = req.body;

    if ([fullname, email, username, password].some((f) => !f?.trim())) {
        throw new ApiError(400, "All fields are required");
    }

    const normalizedEmail = email.trim().toLowerCase()
    const normalizedUsername = username.trim().toLowerCase()

    const [existedEmail, existedUsername] = await Promise.all([
        db.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
        db.user.findUnique({ where: { username: normalizedUsername }, select: { id: true } }),
    ])

    if (existedEmail) {
        throw new ApiError(409, "User with email already exists");
    }
    if (existedUsername) {
        throw new ApiError(409, "User with username already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await db.user.create({
        data: {
            fullname: fullname.trim(),
            email: normalizedEmail,
            username: normalizedUsername,
            password: hashedPassword,
        }
    })

    const {accessToken, refreshToken} = await generateAccessAndRefreshTokens(user.id)

    const createdUser = await db.user.findUnique({
        where: { id: user.id },
        omit: { password: true, refreshToken: true },
    })

    if (!createdUser) {
        throw new ApiError(500, "Something went wrong while registering the user");
    }

    const refreshTokenoptions = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000
    }

    const accessTokenoptions = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 2 * 24 * 60 * 60 * 1000
    }


    if (!createdUser) {
        throw new ApiError(500, "Something went wrong while registering the user");
    }

    return res
    .status(201)
    .cookie("accessToken", accessToken, accessTokenoptions)
    .cookie("refreshToken", refreshToken, refreshTokenoptions)
    .json(
        new ApiResponse(201, { user: createdUser }, "User registered Successfully")
    )

})


const loginUser = asyncHandler(async (req, res) => {
    const { email, username, password } = req.body

    if (!(username || email)) {
        throw new ApiError(400, "username or email is required")
    }

    if (!password) {
        throw new ApiError(400, "password is required")
    }

    // build the filter only from what was actually sent
    const conditions = []
    if (username) conditions.push({ username: username.trim().toLowerCase() })
    if (email) conditions.push({ email: email.trim().toLowerCase() })

    const user = await db.user.findFirst({
        where: { OR: conditions },
    })

    if (!user) {
        throw new ApiError(404, "User does not exist")
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid user credentials")
    }

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id)

    // strip sensitive fields from the response
    const { password: _pw, refreshToken: _rt, ...loggedInUser } = user

    const refreshTokenoptions = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000,
    }

    const accessTokenoptions = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 2 * 24 * 60 * 60 * 1000,
    }

    return res
        .status(200)
        .cookie("accessToken", accessToken, accessTokenoptions)
        .cookie("refreshToken", refreshToken, refreshTokenoptions)
        .json(
            new ApiResponse(
                200,
                { user: loggedInUser, accessToken, refreshToken },
                "User logged in Successfully"
            )
        )
})

const logoutUser = asyncHandler( async (req, res) => {
    const userId = req.user.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    await db.user.update({
        where: { id: userId },
        data: { refreshToken: null }
    })

    const options = {
        httpOnly: true,
        secure: true
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged Out"))

})

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken
    if (!incomingRefreshToken) {
        throw new ApiError(401, "unauthorized request")
    }

    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )
    
        const user = await db.user.findUnique({ where: { id: decodedToken?._id } })
    
         if (!user) {
            throw new ApiError(401, "Invalid refresh token")
        }
    
        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Refresh token is expired or used")
        }
    
        const refreshTokenoptions = {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            maxAge: 30 * 24 * 60 * 60 * 1000 
        }

        const accessTokenoptions = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 2 * 24 * 60 * 60 * 1000
    }
    
        const { accessToken, refreshToken: newRereshToken } = await generateAccessAndRefreshTokens(user.id)
    
        return res
        .status(200)
        .cookie("accessToken", accessToken, accessTokenoptions)
        .cookie("refreshToken", newRereshToken, refreshTokenoptions)
        .json(
            new ApiResponse(
                200,
                {accessToken, refreshToken: newRereshToken},
                "Access token refreshed"
            )
        )
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid refresh token")
    }
}) 

const changeCurrentPassword = asyncHandler(async (req, res) => {
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const {oldPassword, newPassword,  confirmPassword} = req.body

    if (!oldPassword || !newPassword) {
        throw new ApiError(400, "Old and new password are required")
    }

    if (!(newPassword === confirmPassword)) {
        throw new ApiError(400, "Invalid new password and confirm password")
    }

    const user = await db.user.findUnique({
        where: { id: userId },
        select: { password: true }
    })

    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isPasswordCorrect = await bcrypt.compare(oldPassword, user.password)

    if (!isPasswordCorrect) {
        throw new ApiError(400, "Invalid old password")
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)

    await db.user.update({
        where: { id: userId },
        data: {
            password: hashedPassword,
            refreshToken: null
        },
    }) 

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"))
})

const getCurrentUser = asyncHandler(async (req, res) => {
    return res
    .status(200)
    .json(new ApiResponse(200, {user: req.user}, "currenct user fetched successfully"))
})

const updateAccrountDetails = asyncHandler(async (req, res) => {
    const {fullname, email, username} = req.body
    const userId = req.user?.id

    if(!fullname || !email || !username) {
        throw new ApiError(400, "All fields are required")
    }

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const existingUser = await db.user.findFirst({
        where: { OR: [ { email}, {username } ] },
        select: { id: true, email: true, username: true }
    })

    if (existingUser) {
        if (existingUser.email === email && existingUser.id !== userId) {
            throw new ApiError(409, 'Email is already taken')
        }
        if (existingUser.username === username && existingUser.id !== userId) {
            throw new ApiError(409, 'Username is already taken')
        }
    }

    const normalizedEmail = email.trim().toLowerCase()
    const normalizedUsername = username.trim().toLowerCase()
    const normalizedFullname = fullname.trim()

    const user = await db.user.update({
        where: { id: userId },
        data: {
            fullname: normalizedFullname,
            email: normalizedEmail,
            username: normalizedUsername
        }
    })

    return res
    .status(200)
    .json(new ApiResponse(200, user, "Account details updated successfully"))
})

const updateUserAvatar = asyncHandler(async (req, res) => {
    const avatarLocalPath = req.file?.path
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing")
    }

    const avatarPreUrl = await db.user.findFirst({
        where: { id: userId },
        select: { id: true, avatar: true }
    })
    
    // delete old url
    if (avatarPreUrl?.avatar) {
        await deleteFromCloudinary(avatarPreUrl.avatar, 'image')
    }
   
    const avatar = await uploadOnCloudinary(avatarLocalPath)


    if (!avatar.secure_url) {
        throw new ApiError(400, "Error while uploading on avatar")
    }

    // update new url in db
    const user = await db.user.update({
        where: { id: userId },
        data: { avatar: avatar.secure_url }
    })

     return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Avatar image updated successfully")
    )
})

const updateUserCoverImage = asyncHandler(async (req, res) => {
    const coverImageLocalPath = req.file?.path
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    if (!coverImageLocalPath) {
        throw new ApiError(400, "CoverImage file is missing")
    }

    const coverImagePreUrl = await db.user.findFirst({
        where: { id: userId },
        select: { id: true, coverImage: true }
    })

    // delete old url
    if (coverImagePreUrl.coverImage) {
        await deleteFromCloudinary(coverImagePreUrl.coverImage)
    }
    
    const coverImage = await uploadOnCloudinary(coverImageLocalPath)
    
    if (!coverImage.secure_url) {
        throw new ApiError(400, "Error while uloading on coverImage")
    }

    const user = await db.user.update({
        where: { id: userId },
        data: { coverImage: coverImage.secure_url }
    })

    return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Cover image updated successfully")
    )
})


const getUserChannelProfile = asyncHandler(async (req, res) => {
    const { username } = req.params
    const viewerId = req.user?.id

    if (!username?.trim()) {
        throw new ApiError(400, "username is missing")
    }

    const normalized = username.trim().toLowerCase()

    const [channel, subscription] = await Promise.all([
        db.user.findUnique({
            where: { username: normalized },
            select: {
                id: true,
                avatar: true,
                coverImage: true,
                fullname: true,
                username: true,
                email: true,
                _count: { select: { channel: true, subscriber: true } },
            },
        }),
        viewerId
            ? db.subscription.findFirst({
                where: { subscriberId: viewerId, channel: { username: normalized } },
                select: { id: true },
            })
            : null,
    ])

    if (!channel) {
        throw new ApiError(404, "channel does not exists")
    }

    const { _count, ...rest } = channel

    const result = {
        ...rest,
        _id: channel.id,
        subscribers: _count.channel,
        subscribed: _count.subscriber,
        isSubscribed: !!subscription,
    }

    return res
        .status(200)
        .json(new ApiResponse(200, result, "User channel fetched successfully"))
})

const getWatchHistory = asyncHandler(async (req, res) => {
    const userId = req.user?.id

    if (!userId) {
        throw new ApiError(400, "User Id is missing")
    }

    const history = await db.watchHistory.findMany({
        where: { userId },
        orderBy: { watchedAt: 'desc' },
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

    const watchHistory = history.map(({ video }) => ({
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
        .json(new ApiResponse(200, watchHistory, "Watch history fetched successfully"))
})

export {
    registerUser,
    loginUser,
    logoutUser,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccrountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getWatchHistory
}