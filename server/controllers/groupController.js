
const Group = require("../models/Group");
const User = require("../models/User");
const Expense = require("../models/Expense");

const isGroupAdmin = (group, userId) => {
  return group.createdBy.equals(userId);
};

const getGroups = async (req, res) => {
  try {
    const groups = await Group.find({
      "members.user": req.user._id,
    })
      .populate("createdBy", "name email avatarUrl")
      .populate("members.user", "name email avatarUrl")
      .sort({ updatedAt: -1 });

    return res.status(200).json({ groups });
  } catch (error) {
    console.error("Get Groups Error:", error);

    return res.status(500).json({
      message: "Failed to fetch groups",
    });
  }
};

const createGroup = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "Group name is required",
      });
    }

    const group = await Group.create({
      name: name.trim(),
      description: description?.trim() || "",
      createdBy: req.user._id,
      members: [
        {
          user: req.user._id,
          role: "admin",
        },
      ],
    });

    return res.status(201).json({
      message: "Group created successfully",
      group,
    });
  } catch (error) {
    console.error("Create Group Error:", error);

    return res.status(500).json({
      message: "Failed to create group",
    });
  }
};

const getGroupById = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id)
      .populate("createdBy", "name email avatarUrl")
      .populate("members.user", "name email avatarUrl");

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    const isMember = group.members.some(
      (member) =>
        member.user &&
        member.user._id.equals(req.user._id)
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not a member of this group",
      });
    }

    return res.status(200).json({ group });
  } catch (error) {
    console.error("Get Group Error:", error);

    return res.status(400).json({
      message: "Unable to fetch group. Check the group ID.",
    });
  }
};

const updateGroup = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "Group name is required",
      });
    }

    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can update this group",
      });
    }

    group.name = name.trim();
    group.description = description?.trim() || "";

    await group.save();

    return res.status(200).json({
      message: "Group updated successfully",
      group,
    });
  } catch (error) {
    console.error("Update Group Error:", error);

    return res.status(400).json({
      message: "Unable to update group",
    });
  }
};

const deleteGroup = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can delete this group",
      });
    }

    const hasExpenses = await Expense.exists({
      group: group._id,
    });

    if (hasExpenses) {
      return res.status(400).json({
        message: "Delete the group's expenses before deleting the group",
      });
    }

    await group.deleteOne();

    return res.status(200).json({
      message: "Group deleted successfully",
    });
  } catch (error) {
    console.error("Delete Group Error:", error);

    return res.status(400).json({
      message: "Unable to delete group",
    });
  }
};

const addMember = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email?.trim()) {
      return res.status(400).json({
        message: "Member email is required",
      });
    }

    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can add members",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: "No registered user found with this email",
      });
    }

    const alreadyMember = group.members.some(
      (member) => member.user.equals(user._id)
    );

    if (alreadyMember) {
      return res.status(409).json({
        message: "User is already a group member",
      });
    }

    group.members.push({
      user: user._id,
      role: "member",
    });

    await group.save();

    await group.populate("members.user", "name email avatarUrl");

    return res.status(200).json({
      message: "Member added successfully",
      group,
    });
  } catch (error) {
    console.error("Add Member Error:", error);

    return res.status(400).json({
      message: "Unable to add member",
    });
  }
};

const removeMember = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can remove members",
      });
    }

    const memberId = req.params.userId;

    if (group.createdBy.equals(memberId)) {
      return res.status(400).json({
        message: "Group creator cannot be removed",
      });
    }

    const memberIndex = group.members.findIndex(
      (member) => member.user.equals(memberId)
    );

    if (memberIndex === -1) {
      return res.status(404).json({
        message: "Member not found in this group",
      });
    }

    const hasExpenseHistory = await Expense.exists({
      group: group._id,
      $or: [
        { paidBy: memberId },
        { "participants.user": memberId },
      ],
    });

    if (hasExpenseHistory) {
      return res.status(400).json({
        message:
          "This member has expense history and cannot be removed",
      });
    }

    group.members.splice(memberIndex, 1);

    await group.save();

    return res.status(200).json({
      message: "Member removed successfully",
    });
  } catch (error) {
    console.error("Remove Member Error:", error);

    return res.status(400).json({
      message: "Unable to remove member",
    });
  }
};

module.exports = {
  getGroups,
  createGroup,
  getGroupById,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
};
