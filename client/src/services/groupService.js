
import api from "./api";

export const getGroups = async (params = {}) => {
  const response = await api.get("/api/groups", { params });
  return response.data;
};

export const getGroup = async (groupId) => {
  const response = await api.get(`/api/groups/${groupId}`);
  return response.data.group;
};

export const createGroup = async (groupData) => {
  const response = await api.post("/api/groups", groupData);
  return response.data;
};

export const updateGroup = async (groupId, groupData) => {
  const response = await api.put(`/api/groups/${groupId}`, groupData);
  return response.data;
};

export const deleteGroup = async (groupId) => {
  const response = await api.delete(`/api/groups/${groupId}`);
  return response.data;
};

export const addMember = async (groupId, email) => {
  const response = await api.post(`/api/groups/${groupId}/members`, {
    email,
  });
  return response.data;
};

export const removeMember = async (groupId, userId) => {
  const response = await api.delete(
    `/api/groups/${groupId}/members/${userId}`
  );
  return response.data;
};
