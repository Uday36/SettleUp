const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { uploadAvatarMiddleware } = require("../middleware/uploadMiddleware");
const {
  updateProfile,
  uploadAvatar,
  deleteAvatar,
} = require("../controllers/userController");

router.use(protect);

router.put("/profile", updateProfile);
router.put("/avatar", uploadAvatarMiddleware, uploadAvatar);
router.delete("/avatar", deleteAvatar);

module.exports = router;
