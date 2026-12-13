const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Group = require("../models/Group");
const {
  uploadAvatarBuffer,
  deleteCloudinaryAsset,
} = require("../config/cloudinary");
const {
  invalidateUsersCache,
  invalidateGroupAndMembersCache,
} = require("../config/redis");

const invalidateUserAndSharedGroups = async (userId) => {
  await invalidateUsersCache([userId]);
  const groups = await Group.find({ "members.user": userId })
    .select("members.user")
    .lean();
  if (groups.length > 0) {
    await Promise.all(groups.map((group) => invalidateGroupAndMembersCache(group)));
  }
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hasValidImageSignature = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  // JPEG: FF D8 FF
  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  // WebP: RIFF....WEBP
  const isWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return isJpeg || isPng || isWebp;
};

const formatUserPayload = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  avatarUrl: user.avatarUrl || "",
  createdAt: user.createdAt,
});

const updateProfile = async (req, res) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name is required",
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name cannot exceed 60 characters",
      });
    }

    if (
      typeof email !== "string" ||
      !email.trim() ||
      !EMAIL_PATTERN.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (normalizedEmail !== user.email) {
      const existing = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "Email is already registered to another account",
        });
      }
    }

    const wantsPasswordUpdate =
      Boolean(currentPassword) || Boolean(newPassword);

    if (wantsPasswordUpdate) {
      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        !currentPassword ||
        !newPassword
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter both current and new password",
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must contain at least 6 characters",
        });
      }

      const matches = await bcrypt.compare(currentPassword, user.password);
      if (!matches) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect",
        });
      }

      user.password = await bcrypt.hash(newPassword, 12);
    }

    user.name = name.trim();
    user.email = normalizedEmail;
    await user.save();
    await invalidateUserAndSharedGroups(user._id);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: formatUserPayload(user),
    });
  } catch (error) {
    console.error("[UPDATE PROFILE ERROR]", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update profile",
    });
  }
};

const uploadAvatar = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please select an image file to upload",
      });
    }

    if (!hasValidImageSignature(req.file.buffer)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported or corrupted image file",
      });
    }

    const user = await User.findById(req.user._id).select("+avatarPublicId");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const previousPublicId = user.avatarPublicId;
    const uploadResult = await uploadAvatarBuffer(req.file.buffer);

    user.avatarUrl = uploadResult.secure_url;
    user.avatarPublicId = uploadResult.public_id;
    await user.save();

    if (previousPublicId && previousPublicId !== uploadResult.public_id) {
      await deleteCloudinaryAsset(previousPublicId);
    }
    await invalidateUserAndSharedGroups(user._id);

    return res.status(200).json({
      success: true,
      message: "Profile picture updated",
      user: formatUserPayload(user),
    });
  } catch (error) {
    console.error("[UPLOAD AVATAR ERROR]", error);

    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Unable to upload profile picture",
    });
  }
};

const deleteAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("+avatarPublicId");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const previousPublicId = user.avatarPublicId;
    user.avatarUrl = "";
    user.avatarPublicId = "";
    await user.save();

    if (previousPublicId) {
      await deleteCloudinaryAsset(previousPublicId);
    }
    await invalidateUserAndSharedGroups(user._id);

    return res.status(200).json({
      success: true,
      message: "Profile picture removed",
      user: formatUserPayload(user),
    });
  } catch (error) {
    console.error("[DELETE AVATAR ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove profile picture",
    });
  }
};

module.exports = {
  updateProfile,
  uploadAvatar,
  deleteAvatar,
};
