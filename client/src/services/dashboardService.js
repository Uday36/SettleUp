import api from "./api";

export const getDashboardSummary = async (params = {}) => {
  const response = await api.get("/api/dashboard/summary", {
    params,
  });

  return response.data.data;
};

export const getActivities = async (params = {}) => {
  const response = await api.get("/api/dashboard/activity", {
    params,
  });

  return response.data.data;
};
