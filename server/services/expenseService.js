
const mongoose = require("mongoose");

const calculateSplits = ({ amountPaise, splitType, participants }) => {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new Error("Enter a valid expense amount");
  }

  if (!Array.isArray(participants) || participants.length === 0) {
    throw new Error("Select at least one participant");
  }

  const ids = participants.map((item) => String(item.user));

  if (new Set(ids).size !== ids.length) {
    throw new Error("Duplicate participants are not allowed");
  }

  if (ids.some((id) => !mongoose.isValidObjectId(id))) {
    throw new Error("Invalid participant");
  }

  if (splitType === "equal") {
    const base = Math.floor(amountPaise / participants.length);
    let remainder = amountPaise % participants.length;

    return participants.map((item) => ({
      user: item.user,
      amountPaise: base + (remainder-- > 0 ? 1 : 0),
      percentageBasisPoints: null,
    }));
  }

  if (splitType === "exact") {
    const result = participants.map((item) => {
      if (!Number.isSafeInteger(item.amountPaise) || item.amountPaise < 0) {
        throw new Error("Enter valid exact split amounts");
      }

      return {
        user: item.user,
        amountPaise: item.amountPaise,
        percentageBasisPoints: null,
      };
    });

    const total = result.reduce((sum, item) => sum + item.amountPaise, 0);

    if (total !== amountPaise) {
      throw new Error("Exact split amounts must equal the total expense");
    }

    return result;
  }

  if (splitType === "percentage") {
    const result = participants.map((item) => {
      const percentage = item.percentageBasisPoints;

      if (
        !Number.isSafeInteger(percentage) ||
        percentage < 0 ||
        percentage > 10000
      ) {
        throw new Error("Enter valid percentages");
      }

      return {
        user: item.user,
        percentageBasisPoints: percentage,
      };
    });

    const totalPercentage = result.reduce(
      (sum, item) => sum + item.percentageBasisPoints,
      0
    );

    if (totalPercentage !== 10000) {
      throw new Error("Percentages must add up to exactly 100%");
    }

    const calculated = result.map((item, index) => {
      const raw = amountPaise * item.percentageBasisPoints;
      const whole = Math.floor(raw / 10000);

      return {
        ...item,
        amountPaise: whole,
        remainder: raw % 10000,
        index,
      };
    });

    let remaining =
      amountPaise -
      calculated.reduce((sum, item) => sum + item.amountPaise, 0);

    const ordered = [...calculated].sort(
      (a, b) => b.remainder - a.remainder || a.index - b.index
    );

    for (let i = 0; i < remaining; i++) {
      ordered[i].amountPaise += 1;
    }

    return calculated.map((item) => ({
      user: item.user,
      amountPaise: item.amountPaise,
      percentageBasisPoints: item.percentageBasisPoints,
    }));
  }

  throw new Error("Invalid split type");
};

module.exports = { calculateSplits };
