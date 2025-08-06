import { Router } from "express";
import { upload } from "../middlewares/multer.middlewares.js";
import { deleteVideo, getAllVideos, getVideoById, publishVideo, toggleIsPublished, updateVideo } from "../controllers/video.controllers.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";

const router = Router();

router.route("/publish-video").post(
    upload.fields([
        {
            name: "videoFile",
            maxCount: 1
        },
        {
            name: "thumbnail",
            maxCount: 1
        }
    ]),
    verifyJWT,
    publishVideo
)

router.patch("/is-published/:videoId",verifyJWT, toggleIsPublished)
router.post("/get-video",getVideoById)
router.route("/update-video/:videoId").patch(
    upload.single("thumbnail"),verifyJWT, updateVideo
)
router.post("/delete-video/:videoId",verifyJWT, deleteVideo)

router.get("/", getAllVideos)

export default router