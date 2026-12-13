
const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    splitType: {
      type: String,
      enum: ["equal", "exact", "percentage"],
      required: true,
    },
    participants: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        amountPaise: {
          type: Number,
          required: true,
          min: 0,
        },
        percentageBasisPoints: {
          type: Number,
          default: null,
        },
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, createdAt: -1 });
expenseSchema.index({ group: 1, splitType: 1, createdAt: -1 });
expenseSchema.index({ group: 1, paidBy: 1, createdAt: -1 });

module.exports = mongoose.model("Expense", expenseSchema);
