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

    // Creating an expense must invalidate the cached group balance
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

    // Delete group now that expenses are deleted -> must also clean up Settlement documents
    const delGroupRes = await apiCall("DELETE", `/groups/${groupId}`, alice.token);
    assert.equal(delGroupRes.status, 200);
    const remainingSettlements = await Settlement.countDocuments({ group: groupId });
    assert.equal(remainingSettlements, 0);
  });
});
