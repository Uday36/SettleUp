const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const mongoose = require("mongoose");

require("dotenv").config({ path: path.join(__dirname, "../.env") });

const app = require("../app");
const connectDB = require("../config/db");
const User = require("../models/User");
const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const Activity = require("../models/Activity");
const { cleanupExpiredActivities } = require("../services/activityService");
const { setCacheClient, closeRedis } = require("../config/redis");

let server;
let baseUrl;
const createdUserIds = [];
const createdGroupIds = [];

const apiCall = async (method, endpoint, token, body) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
};

describe("SettleUp API & Financial Workflows", () => {
  let alice;
  let bob;
  let charlie;
  let outsider;
  let groupId;

  before(async () => {
    await connectDB();
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const stamp = Date.now();
    const accounts = [];

    for (const name of ["Alice", "Bob", "Charlie", "Outsider"]) {
      const email = `test.${name.toLowerCase()}.${stamp}@example.com`;
      const res = await apiCall("POST", "/auth/register", null, {
        name,
        email,
        password: "Password123!",
      });
      assert.equal(res.status, 201);
      const id = String(res.data.user.id || res.data.user._id);
      createdUserIds.push(id);
      accounts.push({ name, email, id, token: res.data.token });
    }

    [alice, bob, charlie, outsider] = accounts;

    const groupRes = await apiCall("POST", "/groups", alice.token, {
      name: `Trip ${stamp}`,
      description: "Automated test group",
    });
    assert.equal(groupRes.status, 201);
    groupId = String(groupRes.data.group._id);
    createdGroupIds.push(groupId);

    for (const member of [bob, charlie]) {
      const addRes = await apiCall(
        "POST",
        `/groups/${groupId}/members`,
        alice.token,
        { email: member.email }
      );
      assert.equal(addRes.status, 200);
    }
  });

  after(async () => {
    if (createdGroupIds.length > 0) {
      await Settlement.deleteMany({ group: { $in: createdGroupIds } });
      await Expense.deleteMany({ group: { $in: createdGroupIds } });
      await Group.deleteMany({ _id: { $in: createdGroupIds } });
    }
    if (createdUserIds.length > 0) {
      await Activity.deleteMany({ user: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    setCacheClient(null);
    await closeRedis();
    await mongoose.disconnect();
  });

  it("enforces authentication, input validation, and unauthorized group access checks", async () => {
    const noAuth = await apiCall("GET", "/groups", null);
    assert.equal(noAuth.status, 401);

    const badToken = await apiCall("GET", "/groups", "invalid.jwt.token");
    assert.equal(badToken.status, 401);

    const badGroupId = await apiCall("GET", "/groups/not-an-id", alice.token);
    assert.equal(badGroupId.status, 400);

    const outsiderGroup = await apiCall("GET", `/groups/${groupId}`, outsider.token);
    assert.equal(outsiderGroup.status, 403);

    const outsiderBalances = await apiCall(
      "GET",
      `/groups/${groupId}/balances`,
      outsider.token
    );
    assert.equal(outsiderBalances.status, 403);

    const memberUpdate = await apiCall("PUT", `/groups/${groupId}`, bob.token, {
      name: "Hijacked",
    });
    assert.equal(memberUpdate.status, 403);

    const injectionAttempt = await apiCall("POST", "/groups", alice.token, {
      name: { $ne: "" },
    });
    assert.equal(injectionAttempt.status, 400);
  });

  it("calculates balances accurately across equal rounding, exact, and percentage expenses", async () => {
    // 1) Equal with rounding: Alice pays 10000p -> [3334, 3333, 3333]
    const e1 = await apiCall(
      "POST",
      `/groups/${groupId}/expenses`,
      alice.token,
      {
        title: "Snacks",
        amountPaise: 10000,
        paidBy: alice.id,
        splitType: "equal",
        participants: [
          { user: alice.id },
          { user: bob.id },
          { user: charlie.id },
        ],
      }
    );
    assert.equal(e1.status, 201);

    // 2) Exact split: Bob pays 5000p -> Alice 2000p, Bob 1000p, Charlie 2000p
    const e2 = await apiCall(
      "POST",
      `/groups/${groupId}/expenses`,
      bob.token,
      {
        title: "Taxi",
        amountPaise: 5000,
        paidBy: bob.id,
        splitType: "exact",
        participants: [
          { user: alice.id, amountPaise: 2000 },
          { user: bob.id, amountPaise: 1000 },
          { user: charlie.id, amountPaise: 2000 },
        ],
      }
    );
    assert.equal(e2.status, 201);

    // 3) Percentage split: Charlie pays 10000p -> Alice 50%, Bob 25%, Charlie 25%
    const e3 = await apiCall(
      "POST",
      `/groups/${groupId}/expenses`,
      charlie.token,
      {
        title: "Tickets",
        amountPaise: 10000,
        paidBy: charlie.id,
        splitType: "percentage",
        participants: [
          { user: alice.id, percentageBasisPoints: 5000 },
          { user: bob.id, percentageBasisPoints: 2500 },
          { user: charlie.id, percentageBasisPoints: 2500 },
        ],
      }
    );
    assert.equal(e3.status, 201);

    const balRes = await apiCall("GET", `/groups/${groupId}/balances`, alice.token);
    assert.equal(balRes.status, 200);
    assert.equal(balRes.data.data.summary.totalExpensePaise, 25000);

    const byId = (id) => balRes.data.data.members.find((m) => m.userId === id);
    // Paid: A=10000, B=5000, C=10000
    // Share: A=3334+2000+5000=10334, B=3333+1000+2500=6833, C=3333+2000+2500=7833
    // Net: A=-334, B=-1833, C=+2167 (sum = 0)
    assert.equal(byId(alice.id).netBalancePaise, -334);
    assert.equal(byId(bob.id).netBalancePaise, -1833);
    assert.equal(byId(charlie.id).netBalancePaise, 2167);
  });

  it("supports search, filtering, and pagination on groups, expenses, and settlements", async () => {
    const groupSearch = await apiCall(
      "GET",
      "/groups?search=Trip&page=1&limit=1",
      alice.token
    );
    assert.equal(groupSearch.status, 200);
    assert.equal(groupSearch.data.groups.length, 1);
    assert.equal(groupSearch.data.pagination.page, 1);

    const expFilter = await apiCall(
      "GET",
      `/groups/${groupId}/expenses?search=Taxi&splitType=exact&page=1&limit=2`,
      alice.token
    );
    assert.equal(expFilter.status, 200);
    assert.equal(expFilter.data.expenses.length, 1);
    assert.equal(expFilter.data.expenses[0].title, "Taxi");
    assert.equal(expFilter.data.pagination.total, 1);

    // Verify Redis caching hit, automatic invalidation on expense change, and fallback when Redis is unavailable
    const store = new Map();
    setCacheClient({
      async get(key) {
        return store.has(key) ? store.get(key) : null;
      },
      async set(key, value) {
        store.set(key, value);
      },
      async del(key) {
        store.delete(key);
      },
    });

    const missRes = await apiCall("GET", `/groups/${groupId}/balances`, alice.token);
    assert.equal(missRes.status, 200);
    assert.equal(missRes.data.cached, false);

    const hitRes = await apiCall("GET", `/groups/${groupId}/balances`, alice.token);
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.data.cached, true);
    assert.equal(hitRes.data.data.summary.totalExpensePaise, 25000);

    // Verify Dashboard summary caching, aggregation accuracy, and invalidation
    const dashMiss = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(dashMiss.status, 200);
    assert.equal(dashMiss.data.cached, false);
    assert.equal(dashMiss.data.data.summary.totalGroupSpendingPaise, 25000);
    assert.equal(dashMiss.data.data.summary.netBalancePaise, -334);

    const dashHit = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(dashHit.status, 200);
    assert.equal(dashHit.data.cached, true);

    // Updating a member's profile must invalidate shared group and co-member dashboard caches
    const bobBalBefore = await apiCall("GET", `/groups/${groupId}/balances`, bob.token);
    assert.equal(bobBalBefore.status, 200);
    const bobDashBefore = await apiCall("GET", "/dashboard/summary", bob.token);
    assert.equal(bobDashBefore.status, 200);

    const renameRes = await apiCall("PUT", "/users/profile", alice.token, {
      name: "Alice Renamed",
      email: alice.email,
    });
    assert.equal(renameRes.status, 200);

    const bobBalAfter = await apiCall("GET", `/groups/${groupId}/balances`, bob.token);
    assert.equal(bobBalAfter.status, 200);
    assert.equal(bobBalAfter.data.cached, false);
    assert.equal(
      bobBalAfter.data.data.members.find((m) => m.userId === alice.id).name,
      "Alice Renamed"
    );

    const bobDashAfter = await apiCall("GET", "/dashboard/summary", bob.token);
    assert.equal(bobDashAfter.status, 200);
    assert.equal(bobDashAfter.data.cached, false);

    // Restore original Alice name
    await apiCall("PUT", "/users/profile", alice.token, {
      name: "Alice",
      email: alice.email,
    });

    // Creating an expense must invalidate both group balance and member dashboard caches
    const cacheBustExp = await apiCall(
      "POST",
      `/groups/${groupId}/expenses`,
      alice.token,
      {
        title: "Coffee",
        amountPaise: 1500,
        paidBy: alice.id,
        splitType: "equal",
        participants: [
          { user: alice.id },
          { user: bob.id },
          { user: charlie.id },
        ],
      }
    );
    assert.equal(cacheBustExp.status, 201);

    const afterMutationRes = await apiCall(
      "GET",
      `/groups/${groupId}/balances`,
      alice.token
    );
    assert.equal(afterMutationRes.status, 200);
    assert.equal(afterMutationRes.data.cached, false);
    assert.equal(afterMutationRes.data.data.summary.totalExpensePaise, 26500);

    const dashAfterExp = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(dashAfterExp.status, 200);
    assert.equal(dashAfterExp.data.cached, false);
    assert.equal(dashAfterExp.data.data.summary.totalGroupSpendingPaise, 26500);

    // Clean up temporary Coffee expense
    const delCoffee = await apiCall(
      "DELETE",
      `/expenses/${cacheBustExp.data.expense._id}`,
      alice.token
    );
    assert.equal(delCoffee.status, 200);

    // Verify graceful fallback when Redis client throws / is unavailable
    setCacheClient({
      async get() {
        throw new Error("Redis unavailable");
      },
      async set() {
        throw new Error("Redis unavailable");
      },
      async del() {
        throw new Error("Redis unavailable");
      },
    });

    const fallbackRes = await apiCall(
      "GET",
      `/groups/${groupId}/balances`,
      alice.token
    );
    assert.equal(fallbackRes.status, 200);
    assert.equal(fallbackRes.data.cached, false);
    assert.equal(fallbackRes.data.data.summary.totalExpensePaise, 25000);

    setCacheClient(null);
  });

  it("reconciles pending settlements on expense creation/edit/delete and prevents historical completed settlements from flipping balances", async () => {
    // Bob records pending settlement to Charlie for 1833p
    const pendRes = await apiCall(
      "POST",
      `/groups/${groupId}/settlements`,
      bob.token,
      { to: charlie.id, amountPaise: 1833 }
    );
    assert.equal(pendRes.status, 201);
    const pendId = pendRes.data.data._id;

    // Bob creates a new expense where Bob pays 10000p equally -> balances shift so Bob is positive!
    const offsetExp = await apiCall(
      "POST",
      `/groups/${groupId}/expenses`,
      bob.token,
      {
        title: "Dinner",
        amountPaise: 10000,
        paidBy: bob.id,
        splitType: "equal",
        participants: [
          { user: alice.id },
          { user: bob.id },
          { user: charlie.id },
        ],
      }
    );
    assert.equal(offsetExp.status, 201);

    // Pending settlement Bob -> Charlie must be auto-cancelled after createExpense reconciliation
    let balRes = await apiCall("GET", `/groups/${groupId}/balances`, alice.token);
    assert.equal(balRes.data.data.summary.pendingSettlementCount, 0);

    const confirmStale = await apiCall(
      "POST",
      `/settlements/${pendId}/confirm`,
      charlie.token
    );
    assert.equal(confirmStale.status, 400);

    // Edit Dinner to 6000p exact split [Alice 3000, Bob 1500, Charlie 1500]
    const editRes = await apiCall(
      "PUT",
      `/expenses/${offsetExp.data.expense._id}`,
      bob.token,
      {
        title: "Dinner Edited",
        amountPaise: 6000,
        paidBy: bob.id,
        splitType: "exact",
        participants: [
          { user: alice.id, amountPaise: 3000 },
          { user: bob.id, amountPaise: 1500 },
          { user: charlie.id, amountPaise: 1500 },
        ],
      }
    );
    assert.equal(editRes.status, 200);

    // Delete Dinner Edited, leaving original 3 expenses (A=-334, B=-1833, C=+2167)
    const delOffset = await apiCall(
      "DELETE",
      `/expenses/${offsetExp.data.expense._id}`,
      bob.token
    );
    assert.equal(delOffset.status, 200);

    // Alice records & Charlie confirms settlement (334p)
    const sRes = await apiCall(
      "POST",
      `/groups/${groupId}/settlements`,
      alice.token,
      { to: charlie.id, amountPaise: 334 }
    );
    assert.equal(sRes.status, 201);
    const confirmRes = await apiCall(
      "POST",
      `/settlements/${sRes.data.data._id}/confirm`,
      charlie.token
    );
    assert.equal(confirmRes.status, 200);

    // Verify member with settlement history cannot be removed
    const removeBob = await apiCall(
      "DELETE",
      `/groups/${groupId}/members/${bob.id}`,
      alice.token
    );
    assert.equal(removeBob.status, 400);

    // Delete ALL expenses from the group while completed settlement (334p) exists
    const allExpRes = await apiCall(
      "GET",
      `/groups/${groupId}/expenses`,
      alice.token
    );
    for (const exp of allExpRes.data.expenses) {
      const del = await apiCall("DELETE", `/expenses/${exp._id}`, alice.token);
      assert.equal(del.status, 200);
    }

    // Completed settlement history MUST be preserved, while net balances MUST be 0 (not flipped!)
    balRes = await apiCall("GET", `/groups/${groupId}/balances`, alice.token);
    assert.equal(balRes.data.data.summary.totalExpensePaise, 0);
    assert.equal(balRes.data.data.summary.totalSettledPaise, 334);
    assert.equal(balRes.data.data.suggestions.length, 0);
    for (const member of balRes.data.data.members) {
      assert.equal(member.netBalancePaise, 0);
    }

    const histFiltered = await apiCall(
      "GET",
      `/groups/${groupId}/settlements?status=completed&page=1&limit=5`,
      alice.token
    );
    assert.equal(histFiltered.status, 200);
    assert.equal(histFiltered.data.data.length, 1);

    // Alice removes the settled group -> only Alice loses access while Bob & Charlie keep it intact
    const delGroupRes = await apiCall("DELETE", `/groups/${groupId}`, alice.token);
    assert.equal(delGroupRes.status, 200);
    const remainingForBob = await Settlement.countDocuments({
      group: groupId,
      status: "completed",
    });
    assert.equal(remainingForBob, 1);

    // Bob and Charlie also remove the group -> when last active member removes, Settlement is cleaned up but Activity history stays
    const delBobRes = await apiCall("DELETE", `/groups/${groupId}`, bob.token);
    assert.equal(delBobRes.status, 200);
    const delCharlieRes = await apiCall("DELETE", `/groups/${groupId}`, charlie.token);
    assert.equal(delCharlieRes.status, 200);
    const remainingSettlements = await Settlement.countDocuments({ group: groupId });
    assert.equal(remainingSettlements, 0);

    const aliceActAfterRemove = await apiCall("GET", "/dashboard/activity?page=1&limit=20", alice.token);
    assert.equal(aliceActAfterRemove.status, 200);
    assert.ok(
      aliceActAfterRemove.data.data.activities.some((a) => a.type === "settlement" && a.status === "completed")
    );
  });

  it("calculates Dashboard Paid by me per group and isolates per-member group removal while preserving Activity", async () => {
    const stamp = Date.now();
    const gARes = await apiCall("POST", "/groups", alice.token, {
      name: `Group Alpha ${stamp}`,
      description: "First group",
    });
    assert.equal(gARes.status, 201);
    const groupAId = String(gARes.data.group._id);
    createdGroupIds.push(groupAId);

    const addBobA = await apiCall("POST", `/groups/${groupAId}/members`, alice.token, {
      email: bob.email,
    });
    assert.equal(addBobA.status, 200);

    const gBRes = await apiCall("POST", "/groups", alice.token, {
      name: `Group Beta ${stamp}`,
      description: "Second group",
    });
    assert.equal(gBRes.status, 201);
    const groupBId = String(gBRes.data.group._id);
    createdGroupIds.push(groupBId);

    const addCharlieB = await apiCall("POST", `/groups/${groupBId}/members`, alice.token, {
      email: charlie.email,
    });
    assert.equal(addCharlieB.status, 200);

    // Group A: Alice pays ₹300 (30000p) equally -> Alice +15000p, Bob -15000p
    const expA = await apiCall("POST", `/groups/${groupAId}/expenses`, alice.token, {
      title: "Group A Lunch",
      amountPaise: 30000,
      paidBy: alice.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: bob.id }],
    });
    assert.equal(expA.status, 201);

    // Group B: Alice pays ₹500 (50000p), Charlie pays ₹400 (40000p) equally
    const expB1 = await apiCall("POST", `/groups/${groupBId}/expenses`, alice.token, {
      title: "Group B Stay",
      amountPaise: 50000,
      paidBy: alice.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: charlie.id }],
    });
    assert.equal(expB1.status, 201);

    const expB2 = await apiCall("POST", `/groups/${groupBId}/expenses`, charlie.token, {
      title: "Group B Fuel",
      amountPaise: 40000,
      paidBy: charlie.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: charlie.id }],
    });
    assert.equal(expB2.status, 201);

    // Verify Alice's Dashboard calculates each group's Paid by me and My expense share separately
    const aliceDash = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(aliceDash.status, 200);
    const groupASummary = aliceDash.data.data.groups.find((g) => String(g._id) === groupAId);
    const groupBSummary = aliceDash.data.data.groups.find((g) => String(g._id) === groupBId);
    assert.ok(groupASummary);
    assert.ok(groupBSummary);
    assert.equal(groupASummary.paidByMePaise, 30000);
    assert.equal(groupASummary.mySharePaise, 15000);
    assert.equal(groupASummary.netBalancePaise, 15000);
    assert.equal(groupBSummary.paidByMePaise, 50000);
    assert.equal(groupBSummary.mySharePaise, 45000);
    assert.equal(groupBSummary.netBalancePaise, 5000);

    // Bob cannot remove Group A while balances are unsettled
    const removeUnsettled = await apiCall("DELETE", `/groups/${groupAId}`, bob.token);
    assert.equal(removeUnsettled.status, 400);

    // Bob creates a pending settlement -> still cannot remove until confirmed/completed
    const setRes = await apiCall("POST", `/groups/${groupAId}/settlements`, bob.token, {
      to: alice.id,
      amountPaise: 15000,
    });
    assert.equal(setRes.status, 201);

    const removePending = await apiCall("DELETE", `/groups/${groupAId}`, bob.token);
    assert.equal(removePending.status, 400);

    // Alice confirms settlement -> Group A is now fully settled
    const confirmRes = await apiCall(
      "POST",
      `/settlements/${setRes.data.data._id}/confirm`,
      alice.token
    );
    assert.equal(confirmRes.status, 200);

    // Regular member Bob removes Group A for himself
    const bobRemoveRes = await apiCall("DELETE", `/groups/${groupAId}`, bob.token);
    assert.equal(bobRemoveRes.status, 200);

    // Group A disappears from Bob's groups, details, and dashboard, while Bob's Activity preserves its history
    const bobGroups = await apiCall("GET", "/groups", bob.token);
    assert.equal(bobGroups.status, 200);
    assert.equal(bobGroups.data.groups.some((g) => String(g._id) === groupAId), false);

    const bobGroupDetail = await apiCall("GET", `/groups/${groupAId}`, bob.token);
    assert.equal(bobGroupDetail.status, 404);

    const bobDash = await apiCall("GET", "/dashboard/summary", bob.token);
    assert.equal(bobDash.status, 200);
    assert.equal(bobDash.data.data.groups.some((g) => String(g._id) === groupAId), false);
    assert.ok(
      bobDash.data.data.recentActivity.some(
        (a) => a.group?.name === `Group Alpha ${stamp}` && a.type === "settlement"
      )
    );

    const bobAct = await apiCall("GET", "/dashboard/activity?page=1&limit=20", bob.token);
    assert.equal(bobAct.status, 200);
    const alphaExpAct = bobAct.data.data.activities.find((a) => a.title === "Group A Lunch");
    assert.ok(alphaExpAct);
    assert.equal(alphaExpAct.group?._id, null);
    assert.equal(alphaExpAct.group?.name, `Group Alpha ${stamp}`);

    // Alice (other member) keeps Group A and all her records/calculations intact
    const aliceGroupsAfter = await apiCall("GET", "/groups", alice.token);
    assert.equal(aliceGroupsAfter.status, 200);
    assert.equal(aliceGroupsAfter.data.groups.some((g) => String(g._id) === groupAId), true);

    const aliceGroupDetail = await apiCall("GET", `/groups/${groupAId}`, alice.token);
    assert.equal(aliceGroupDetail.status, 200);

    const aliceDashAfter = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(aliceDashAfter.status, 200);
    const aliceGroupAAfter = aliceDashAfter.data.data.groups.find(
      (g) => String(g._id) === groupAId
    );
    assert.ok(aliceGroupAAfter);
    // Alice originally paid ₹300 and received ₹150 confirmed settlement from Bob -> net Paid by me = ₹150
    assert.equal(aliceGroupAAfter.paidByMePaise, 15000);
    assert.equal(aliceGroupAAfter.mySharePaise, 15000);
    assert.equal(aliceGroupAAfter.netBalancePaise, 0);

    // Clean up Group A and B expenses/groups created in this test
    await apiCall("DELETE", `/expenses/${expA.data.expense._id}`, alice.token);
    await apiCall("DELETE", `/groups/${groupAId}`, alice.token);
    await apiCall("DELETE", `/expenses/${expB1.data.expense._id}`, alice.token);
    await apiCall("DELETE", `/expenses/${expB2.data.expense._id}`, charlie.token);
    await apiCall("DELETE", `/groups/${groupBId}`, alice.token);
    await apiCall("DELETE", `/groups/${groupBId}`, charlie.token);
  });

  it("includes confirmed outgoing settlements in group-wise Paid by me without double-counting across multiple groups", async () => {
    const stamp = Date.now();
    const g1Res = await apiCall("POST", "/groups", alice.token, {
      name: `Settlement Group 1 ${stamp}`,
    });
    assert.equal(g1Res.status, 201);
    const g1Id = String(g1Res.data.group._id);
    createdGroupIds.push(g1Id);

    const g2Res = await apiCall("POST", "/groups", alice.token, {
      name: `Settlement Group 2 ${stamp}`,
    });
    assert.equal(g2Res.status, 201);
    const g2Id = String(g2Res.data.group._id);
    createdGroupIds.push(g2Id);

    await apiCall("POST", `/groups/${g1Id}/members`, alice.token, { email: bob.email });
    await apiCall("POST", `/groups/${g2Id}/members`, alice.token, { email: charlie.email });

    // Group 1: Alice pays ₹100 (10000p), Bob pays ₹9,900 (990000p), each equal share = ₹5,000 (500000p) -> Alice owes ₹4,900
    const e1 = await apiCall("POST", `/groups/${g1Id}/expenses`, alice.token, {
      title: "Snacks",
      amountPaise: 10000,
      paidBy: alice.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: bob.id }],
    });
    assert.equal(e1.status, 201);

    const e2 = await apiCall("POST", `/groups/${g1Id}/expenses`, bob.token, {
      title: "Flights",
      amountPaise: 990000,
      paidBy: bob.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: bob.id }],
    });
    assert.equal(e2.status, 201);

    // Group 2: Alice pays ₹300 (30000p) equally with Charlie (share = 15000p)
    const e3 = await apiCall("POST", `/groups/${g2Id}/expenses`, alice.token, {
      title: "Cab",
      amountPaise: 30000,
      paidBy: alice.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: charlie.id }],
    });
    assert.equal(e3.status, 201);

    // Enable mock Redis cache to verify immediate dashboard cache invalidation on settlement confirmation
    const store = new Map();
    setCacheClient({
      async get(key) {
        return store.has(key) ? store.get(key) : null;
      },
      async set(key, value) {
        store.set(key, value);
      },
      async del(key) {
        store.delete(key);
      },
    });

    // Warm cache before settlement
    const preDash = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(preDash.status, 200);
    assert.equal(preDash.data.data.groups.find((g) => String(g._id) === g1Id).paidByMePaise, 10000);
    assert.equal(preDash.data.data.summary.paidByMePaise, 40000);

    // Alice submits pending settlement of ₹4,900 -> pending settlement must NOT be included yet
    const sRes = await apiCall("POST", `/groups/${g1Id}/settlements`, alice.token, {
      to: bob.id,
      amountPaise: 490000,
    });
    assert.equal(sRes.status, 201);

    const pendingDash = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(pendingDash.status, 200);
    assert.equal(pendingDash.data.cached, false);
    assert.equal(pendingDash.data.data.groups.find((g) => String(g._id) === g1Id).paidByMePaise, 10000);
    assert.equal(pendingDash.data.data.summary.paidByMePaise, 40000);

    // Confirm settlement -> Group 1 Paid by me immediately becomes ₹5,000 (500000p), Dashboard total ₹5,300 (530000p)
    const confirmRes = await apiCall(
      "POST",
      `/settlements/${sRes.data.data._id}/confirm`,
      bob.token
    );
    assert.equal(confirmRes.status, 200);

    const postDash = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(postDash.status, 200);
    assert.equal(postDash.data.cached, false);

    const g1After = postDash.data.data.groups.find((g) => String(g._id) === g1Id);
    const g2After = postDash.data.data.groups.find((g) => String(g._id) === g2Id);
    assert.equal(g1After.paidByMePaise, 500000);
    assert.equal(g1After.mySharePaise, 500000);
    assert.equal(g1After.netBalancePaise, 0);
    assert.equal(g2After.paidByMePaise, 30000);
    assert.equal(g2After.mySharePaise, 15000);
    assert.equal(g2After.netBalancePaise, 15000);

    assert.equal(postDash.data.data.summary.paidByMePaise, 530000);
    assert.equal(postDash.data.data.summary.mySharePaise, 515000);
    assert.equal(postDash.data.data.summary.netBalancePaise, 15000);

    // Receiver (Bob) Paid by me in Group 1 becomes ₹9,900 - ₹4,900 = ₹5,000; combined A + B contribution = ₹10,000
    const bobDash = await apiCall("GET", "/dashboard/summary", bob.token);
    assert.equal(bobDash.status, 200);
    const bobG1 = bobDash.data.data.groups.find((g) => String(g._id) === g1Id);
    assert.equal(bobG1.paidByMePaise, 500000);
    assert.equal(bobG1.mySharePaise, 500000);
    assert.equal(bobG1.netBalancePaise, 0);
    assert.equal(bobG1.totalGroupSpendingPaise, 1000000);
    assert.equal(g1After.paidByMePaise + bobG1.paidByMePaise, g1After.totalGroupSpendingPaise);

    // Deleting all expenses after settlement must never produce negative Paid by me on receiver
    await apiCall("DELETE", `/expenses/${e1.data.expense._id}`, alice.token);
    await apiCall("DELETE", `/expenses/${e2.data.expense._id}`, bob.token);

    const bobDashAfterDelExp = await apiCall("GET", "/dashboard/summary", bob.token);
    assert.equal(bobDashAfterDelExp.status, 200);
    const bobG1Zero = bobDashAfterDelExp.data.data.groups.find((g) => String(g._id) === g1Id);
    assert.equal(bobG1Zero.paidByMePaise, 0);
    assert.equal(bobG1Zero.netBalancePaise, 0);

    setCacheClient(null);

    // Clean up remaining group 2 expenses and groups
    await apiCall("DELETE", `/groups/${g1Id}`, alice.token);
    await apiCall("DELETE", `/groups/${g1Id}`, bob.token);
    await apiCall("DELETE", `/expenses/${e3.data.expense._id}`, alice.token);
    await apiCall("DELETE", `/groups/${g2Id}`, alice.token);
    await apiCall("DELETE", `/groups/${g2Id}`, charlie.token);
  });

  it("calculates Dashboard settlementProgressPercent accurately across 0%, 25%, 50%, 75%, 100% and excludes pending/cancelled settlements", async () => {
    const emptyDash = await apiCall("GET", "/dashboard/summary", outsider.token);
    assert.equal(emptyDash.status, 200);
    assert.equal(emptyDash.data.data.summary.settlementProgressPercent, 0);

    const gRes = await apiCall("POST", "/groups", alice.token, {
      name: `Progress Group ${Date.now()}`,
    });
    assert.equal(gRes.status, 201);
    const pgId = String(gRes.data.group._id);
    createdGroupIds.push(pgId);

    const addOutsider = await apiCall("POST", `/groups/${pgId}/members`, alice.token, {
      email: outsider.email,
    });
    assert.equal(addOutsider.status, 200);

    // Alice pays ₹8,000 equally with Outsider -> Outsider owes ₹4,000 (400000p)
    const expRes = await apiCall("POST", `/groups/${pgId}/expenses`, alice.token, {
      title: "Group Booking",
      amountPaise: 800000,
      paidBy: alice.id,
      splitType: "equal",
      participants: [{ user: alice.id }, { user: outsider.id }],
    });
    assert.equal(expRes.status, 201);

    // 0% settled initially
    let dash = await apiCall("GET", "/dashboard/summary", outsider.token);
    assert.equal(dash.data.data.summary.settlementProgressPercent, 0);

    // Pending settlement (₹1,000) must NOT increase progress
    const p1 = await apiCall("POST", `/groups/${pgId}/settlements`, outsider.token, {
      to: alice.id,
      amountPaise: 100000,
    });
    assert.equal(p1.status, 201);
    dash = await apiCall("GET", "/dashboard/summary", outsider.token);
    assert.equal(dash.data.data.summary.settlementProgressPercent, 0);

    // Cancelled settlement (₹1,000) must NOT increase progress
    const c1 = await apiCall("PATCH", `/settlements/${p1.data.data._id}/cancel`, outsider.token);
    assert.equal(c1.status, 200);
    dash = await apiCall("GET", "/dashboard/summary", outsider.token);
    assert.equal(dash.data.data.summary.settlementProgressPercent, 0);

    // Confirm 4 increments of ₹1,000 -> 25%, 50%, 75%, 100%
    for (const expectedPercent of [25, 50, 75, 100]) {
      const s = await apiCall("POST", `/groups/${pgId}/settlements`, outsider.token, {
        to: alice.id,
        amountPaise: 100000,
      });
      assert.equal(s.status, 201);
      const conf = await apiCall("POST", `/settlements/${s.data.data._id}/confirm`, alice.token);
      assert.equal(conf.status, 200);

      dash = await apiCall("GET", "/dashboard/summary", outsider.token);
      assert.equal(dash.data.data.summary.settlementProgressPercent, expectedPercent);
    }

    const aliceDash = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(aliceDash.data.data.summary.settlementProgressPercent, 100);

    // Clean up expenses and group
    await apiCall("DELETE", `/expenses/${expRes.data.expense._id}`, alice.token);
    await apiCall("DELETE", `/groups/${pgId}`, alice.token);
    await apiCall("DELETE", `/groups/${pgId}`, outsider.token);
  });

  it("enforces 90-day activity retention, automatic cleanup without touching financial records, Overview limit 5, and Activity pagination (20/page)", async () => {
    // Confirm MongoDB TTL index is configured for 90 days (7776000s)
    const ttlIndexes = Activity.schema.indexes().filter(
      ([fields, opts]) => fields.createdAt === 1 && opts?.expireAfterSeconds === 90 * 24 * 60 * 60
    );
    assert.equal(ttlIndexes.length, 1);

    // Dismiss endpoint must not exist
    const dismissRes = await apiCall(
      "POST",
      "/dashboard/activity/dismiss",
      alice.token,
      { all: true }
    );
    assert.equal(dismissRes.status, 404);

    // Create a fresh group with 24 expenses (total >= 25 activities including group_created)
    const gRes = await apiCall("POST", "/groups", alice.token, {
      name: `Activity Group ${Date.now()}`,
    });
    assert.equal(gRes.status, 201);
    const actGroupId = String(gRes.data.group._id);
    createdGroupIds.push(actGroupId);

    const createdExpenseIds = [];
    for (let i = 1; i <= 24; i += 1) {
      const eRes = await apiCall(
        "POST",
        `/groups/${actGroupId}/expenses`,
        alice.token,
        {
          title: `ActItem ${i}`,
          amountPaise: 1000,
          paidBy: alice.id,
          splitType: "equal",
          participants: [{ user: alice.id }],
        }
      );
      assert.equal(eRes.status, 201);
      createdExpenseIds.push(eRes.data.expense._id);
    }

    // Overview returns latest 5 activities
    const dashRes = await apiCall("GET", "/dashboard/summary", alice.token);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.data.recentActivity.length, 5);

    // Activity page returns 20 per page with server-side pagination
    const page1 = await apiCall("GET", "/dashboard/activity?page=1&limit=20", alice.token);
    assert.equal(page1.status, 200);
    assert.equal(page1.data.data.activities.length, 20);
    assert.equal(page1.data.data.pagination.hasMore, true);
    assert.ok(page1.data.data.pagination.total >= 25);

    const page2 = await apiCall("GET", "/dashboard/activity?page=2&limit=20", alice.token);
    assert.equal(page2.status, 200);
    assert.ok(page2.data.data.activities.length >= 5);
    assert.equal(page2.data.data.pagination.hasMore, false);

    // Backdate one expense and its activity record to 95 days ago (>90 days)
    const oldDate = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
    const agedExpenseId = createdExpenseIds[0];
    await Expense.updateOne({ _id: agedExpenseId }, { $set: { createdAt: oldDate } });
    await Activity.updateOne(
      { user: alice.id, sourceKey: `expense-${agedExpenseId}` },
      { $set: { createdAt: oldDate } }
    );

    // Expired activity (>90 days) must NOT be returned even before cleanup runs
    const pageAfterAge = await apiCall("GET", "/dashboard/activity?page=1&limit=50", alice.token);
    assert.equal(
      pageAfterAge.data.data.activities.some((a) => a.title === "ActItem 1"),
      false
    );

    // Automatic cleanup deletes expired Activity entry but preserves original Expense record
    const deletedCount = await cleanupExpiredActivities();
    assert.ok(deletedCount >= 1);

    const expiredActivityExists = await Activity.exists({
      user: alice.id,
      sourceKey: `expense-${agedExpenseId}`,
    });
    assert.equal(expiredActivityExists, null);

    const originalExpenseStillExists = await Expense.exists({ _id: agedExpenseId });
    assert.ok(originalExpenseStillExists);
  });
});
