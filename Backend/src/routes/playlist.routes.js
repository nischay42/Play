import { Router } from 'express';
import {
    addVideoToPlaylist,
    createPlaylist,
    deletePlaylist,
    getPlaylistById,
    getUserPlaylists,
    removeVideoFromPlaylist,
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
} from "../controllers/playlist.controller.js"
import {verifyJWT, optionalVerifyJWT} from "../middlewares/auth.middleware.js"

const router = Router();

router.route('/all').get(verifyJWT, getAllPlaylists)
router.route("/watch-later").get(verifyJWT, getWatchLaterVideos)
router.route('/public').get(optionalVerifyJWT, getPublicPlaylist)
router.route('/:playlistId').get(optionalVerifyJWT, getPlaylistById)
router.route('/channel/:username').get(optionalVerifyJWT, getChannelPlaylist)

router.use(verifyJWT)

router.route('/check-saved/:playlistId').get(checkPlaylistSaved)
router.route("/").post(createPlaylist)
router.route("/watch-later/check/:videoId").get(isVideoInWatchLater)
router.route("/watch-later/add/:videoId").patch(addToWatchLater)
router.route("/watch-later/remove/:videoId").patch(removeFromWatchLater)

router
    .route("/:playlistId")
    .patch(updatePlaylist)
    .delete(deletePlaylist);

router.route("/save/:playlistId").patch(savePlaylist)
router.route("/unsave/:playlistId").patch(removeFromSavedPlaylist)

router.route("/add/:videoId/:playlistId").patch(addVideoToPlaylist)
router.route("/remove/:videoId/:playlistId").patch(removeVideoFromPlaylist)

router.route("/user/:videoId").get(getUserPlaylists)

export default router
