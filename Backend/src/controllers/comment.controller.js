import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import db from "../db/db.js";

const getVideoComments = asyncHandler(async (req, res) => {
  
   const {videoId} = req.params
   const {page=1, limit=10} = req.query

   if (!videoId) {
     throw new ApiError(400, "video Id is missing");
   }

   const video = await db.video.findUnique({
     where: { id: videoId },
   });
   
   if (!video) {
     throw new ApiError(400, "Video not found");
   }

   const skip = (parseInt(page) - 1) * parseInt(limit);
   
   const [comments, totalComments] = await Promise.all([
   
      await db.comment.findMany({
        where: { videoId },
        orderBy: { createdAt: "desc" },
        skip,
        take: parseInt(limit),
        select: {
          id: true,
          content: true,
          createdAt: true,
          owner: {
            select: {
              id: true,
              fullname: true,
              avatar: true,
              username: true,
            },
          },
        },
      }),

      await db.comment.count({
         where: { videoId }
      }),
   ])

   const paginatedComments = comments.map((c) => ({
      ...c,
      isVideoOwner: c.owner.id === video.ownerId,
   }));

  return res
      .status(200)
      .json(
         new ApiResponse(
            200,
            {
               comments: paginatedComments,
               totalComments,
               totalPages: Math.ceil(totalComments / limit),
               page: Number(page),
               limit: Number(limit)
            },
            "Video commentes fetched successfully"
         )
      )
})

const addComment = asyncHandler(async (req, res) => {
   
   const { videoId } = req.params
   const { content } = req.body
   const userId = req.user?.id

   if(!videoId || !content) {
      throw new ApiError(400, "Content or videoId missing")
   }

   const comment = await db.comment.create({
      data: {
         content: content.toString(),
         ownerId: userId,
         videoId,
      }
   })

   return res
      .status(200)
      .json(
         new ApiResponse(
            200,
            comment,
            "Comment added successfully"
         )
      )
})

const updateComment = asyncHandler(async (req, res) => {
   
   const { commentId } = req.params
   const { content } = req.body

   if (!commentId || !content) {
      throw new ApiError(400, "comment ID or content is missing")
   }

   const comment = await db.comment.findFirst({ where: {id: commentId } })

   if (!comment) {
      throw new ApiError(404, "Comment not found")
   }

   if (comment.ownerId.toString() !== req.user.id.toString()) {
      throw new ApiError(403, "You are not allowed to edit this comment")
   }
   
   const updatedComment = await db.comment.update({
      where: { id: commentId },
      data: { content }
   })

   return res
      .status(200)
      .json(
         new ApiResponse(200, updatedComment, "Comment updated successfully")
      )

})

const deleteComment = asyncHandler(async (req, res) => {
   const userId = req.user.id
   const { commentId } = req.params

   if (!commentId) {
      throw new ApiError(400, "comment Id is missing")
   }

   if (!userId) {
       throw new ApiError(400, "User Id is missing")
   }

   const comment =  await db.comment.findFirst({ where: { id:  commentId } })

   if (!comment) {
      throw new ApiError(404, "comment not found")
   }

   if (comment.ownerId.toString() !== userId.toString()) {
      throw new ApiError(403, "You are not allowed to delete this comment")
   }

   await db.reaction.deleteMany({ where: { commentId } })
   await db.comment.delete({ where: { id: commentId } })

   return res
      .status(200)
      .json(
         new ApiResponse(200, {}, "Comment deleted successfully")
      )
})

export {
   getVideoComments,
   addComment,
   updateComment,
   deleteComment
}