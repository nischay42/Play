import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from 'jsonwebtoken'
import db from "../db/db.js";


export const verifyJWT = asyncHandler(async (req, _, next) => {
    try {
        const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")
    
        if(!token) {
            throw new ApiError(401, "Unauthorized request")
        }
    
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
    
        const user = await db.user.findUnique({
            where: { id: decodedToken?._id },
            omit: { password: true, refreshToken: true },
        });

        if (!user) {
            throw new ApiError(401, "Invalid Access Token")
        }
        
        // Add _id alias for backward compatibility with un-migrated controllers
        req.user = { ...user, _id: user.id };
        next()
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid Access Token")
    }
})

export const optionalVerifyJWT = asyncHandler(async (req, res, next) => {
    try {
        const token = req.cookies?.accessToken || req.header('Authorization')?.replace('Bearer', '')

        if (!token) {
            req.user = null
            return next()
        }

        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        const user = await db.user.findUnique({
            where: { id: decoded?._id },
            omit: { password: true, refreshToken: true },
        });
        // Add _id alias for backward compatibility with un-migrated controllers
        req.user = user ? { ...user, _id: user.id } : null
        next()
    } catch (error) {
        req.user = null
        next()
    }
})