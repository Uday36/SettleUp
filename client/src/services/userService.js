import api from "./api";

export const updateProfile = async (data) => {
  const response = await api.put("/api/users/profile", data);
  return response.data;
};

export const uploadAvatar = async (file) => {
  const formData = new FormData();
  formData.append("avatar", file);

  const response = await api.put("/api/users/avatar", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data;
};

export const deleteAvatar = async () => {
  const response = await api.delete("/api/users/avatar");
  return response.data;
};
