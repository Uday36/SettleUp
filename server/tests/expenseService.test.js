const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { calculateSplits } = require("../services/expenseService");

const uid1 = new mongoose.Types.ObjectId().toString();
const uid2 = new mongoose.Types.ObjectId().toString();
const uid3 = new mongoose.Types.ObjectId().toString();

describe("expenseService.calculateSplits", () => {
  it("splits equal expenses with deterministic paise rounding", () => {
    const splits = calculateSplits({
      amountPaise: 10000,
      splitType: "equal",
      participants: [{ user: uid1 }, { user: uid2 }, { user: uid3 }],
    });

    assert.deepEqual(
      splits.map((item) => item.amountPaise),
      [3334, 3333, 3333]
    );
    assert.equal(
      splits.reduce((sum, item) => sum + item.amountPaise, 0),
      10000
    );
  });

  it("validates exact splits and rejects mismatched sums", () => {
    const valid = calculateSplits({
      amountPaise: 5000,
      splitType: "exact",
      participants: [
        { user: uid1, amountPaise: 3200 },
        { user: uid2, amountPaise: 1800 },
      ],
    });
    assert.equal(valid[0].amountPaise, 3200);
    assert.equal(valid[1].amountPaise, 1800);

    assert.throws(
      () =>
        calculateSplits({
          amountPaise: 5000,
          splitType: "exact",
          participants: [
            { user: uid1, amountPaise: 3000 },
            { user: uid2, amountPaise: 1500 },
          ],
        }),
      /Exact split amounts must equal the total expense/
    );
  });

  it("calculates percentage splits with largest-remainder rounding", () => {
    const splits = calculateSplits({
      amountPaise: 1000,
      splitType: "percentage",
      participants: [
        { user: uid1, percentageBasisPoints: 3333 },
        { user: uid2, percentageBasisPoints: 3333 },
        { user: uid3, percentageBasisPoints: 3334 },
      ],
    });

    assert.equal(
      splits.reduce((sum, item) => sum + item.amountPaise, 0),
      1000
    );
    assert.deepEqual(
      splits.map((item) => item.amountPaise),
      [333, 333, 334]
    );
  });

  it("rejects percentage splits that do not sum to 100%", () => {
    assert.throws(
      () =>
        calculateSplits({
          amountPaise: 1000,
          splitType: "percentage",
          participants: [
            { user: uid1, percentageBasisPoints: 5000 },
            { user: uid2, percentageBasisPoints: 4000 },
          ],
        }),
      /Percentages must add up to exactly 100%/
    );
  });

  it("rejects duplicate participants, invalid amounts, and invalid split types", () => {
    assert.throws(
      () =>
        calculateSplits({
          amountPaise: 1000,
          splitType: "equal",
          participants: [{ user: uid1 }, { user: uid1 }],
        }),
      /Duplicate participants/
    );

    assert.throws(
      () =>
        calculateSplits({
          amountPaise: 0,
          splitType: "equal",
          participants: [{ user: uid1 }],
        }),
      /Enter a valid expense amount/
    );

    assert.throws(
      () =>
        calculateSplits({
          amountPaise: 1000,
          splitType: "shares",
          participants: [{ user: uid1 }],
        }),
      /Invalid split type/
    );
  });
});
