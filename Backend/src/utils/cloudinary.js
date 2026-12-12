import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

// Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) return null
        // upload the file on cloudinary
        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto"
        })
        // file has been uploaded successfully
        fs.unlinkSync(localFilePath)
        return response
    } catch (error) {
        fs.unlinkSync(localFilePath) // remove the locally saved temporary file as the upload operatoin got failed
        return null
    }
}

const getPublicIdFromUrl = (url) => {
    // matches everything after "/upload/", skips the optional version (v123...),
    // and drops the file extension
    const match = url.match(/\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(.+?)(?:\.[^./?]+)?(?:\?.*)?$/)
    return match ? match[1] : null
}

const deleteFromCloudinary = async (url, resourceType = "image") => {
    if (!url) return false

    const publicId = getPublicIdFromUrl(url)
    if (!publicId) {
        console.error("Could not extract public ID from URL:", url)
        return false
    }

    try {
        const result = await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType,
            invalidate: true,
        })

        if (result.result === "ok") return true

        console.error("Cloudinary deletion failed:", result)
        return false
    } catch (error) {
        console.error("Error during Cloudinary deletion:", error)
        return false
    }
}

export {uploadOnCloudinary, deleteFromCloudinary}