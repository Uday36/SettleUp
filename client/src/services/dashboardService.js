import api from "./api";

export const getDashboardSummary = async (params = {}) => {
  const response = await api.get("/api/dashboard/summary", {
    params,
  });

  return response.data.data;
};

export const dismissDashboardActivity = async (payload) => {
  const response = await api.post("/api/dashboard/activity/dismiss", payload);
  return response.data;
};
