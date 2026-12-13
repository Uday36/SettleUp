
import api from "./api";

export const getExpenses = async (groupId) => {
  const response = await api.get(`/api/groups/${groupId}/expenses`);
  return response.data;
};

export const createExpense = async (groupId, data) => {
  const response = await api.post(`/api/groups/${groupId}/expenses`, data);
  return response.data;
};

export const updateExpense = async (expenseId, data) => {
  const response = await api.put(`/api/expenses/${expenseId}`, data);
  return response.data;
};

export const deleteExpense = async (expenseId) => {
  const response = await api.delete(`/api/expenses/${expenseId}`);
  return response.data;
};
