const mongoose = require("mongoose");

const ACTIVITY_RETENTION_SECONDS = 90 * 24 * 60 * 60;

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    sourceKey: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["expense", "settlement", "group_created", "member_joined"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", null],
      default: null,
    },
    title: {
      type: String,
      default: "",
      trim: true,
    },
    amountPaise: {
      type: Number,
      default: null,
    },
    splitType: {
      type: String,
      default: "",
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
    },
    groupName: {
      type: String,
      default: "",
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

// Automatically purge activity-feed documents older than 90 days without touching financial records
activitySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: ACTIVITY_RETENTION_SECONDS }
);
activitySchema.index({ user: 1, createdAt: -1 });
activitySchema.index({ user: 1, sourceKey: 1 }, { unique: true });
activitySchema.index({ group: 1 });

module.exports = mongoose.model("Activity", activitySchema);
module.exports.ACTIVITY_RETENTION_SECONDS = ACTIVITY_RETENTION_SECONDS;
