import api from "./api";

export const getGroupBalances = async (groupId) => {
  const response = await api.get(`/api/groups/${groupId}/balances`);
  return response.data;
};

export const getGroupSettlements = async (groupId, params = {}) => {
  const response = await api.get(`/api/groups/${groupId}/settlements`, {
    params,
  });
  return response.data;
};

export const createSettlement = async (groupId, data) => {
  const response = await api.post(
    `/api/groups/${groupId}/settlements`,
    data
  );

  return response.data;
};

export const confirmSettlement = async (settlementId) => {
  const response = await api.post(
    `/api/settlements/${settlementId}/confirm`
  );

  return response.data;
};

export const cancelSettlement = async (settlementId) => {
  const response = await api.patch(
    `/api/settlements/${settlementId}/cancel`
  );

  return response.data;
};