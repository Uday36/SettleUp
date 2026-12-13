const multer = require("multer");

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const error = new Error(
        "Only JPEG, PNG, and WebP images are allowed"
      );
      error.status = 400;
      cb(error);
      return;
    }
    cb(null, true);
  },
});

const uploadAvatarMiddleware = (req, res, next) => {
  upload.single("avatar")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "Profile image must be smaller than 5 MB",
      });
    }

    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Invalid image upload",
    });
  });
};

module.exports = { uploadAvatarMiddleware };
