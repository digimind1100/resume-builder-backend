import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api",
  withCredentials: true, // keep if you use auth cookies
});

export async function signup(data) {
  try {
    const res = await API.post("/auth/signup", data);
    return {
      ok: true,
      user: res.data.user,
      token: res.data.token,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err.response?.data?.message ||
        "Unexpected server response.",
    };
  }
}

export async function login(data) {
  try {
    const res = await API.post("/auth/login", data);
    return {
      ok: true,
      user: res.data.user,
      token: res.data.token,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err.response?.data?.message ||
        "Unexpected server response.",
    };
  }
}
export async function getCurrentUser(token) {
  try {
    const res = await API.get("/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return {
      success: true,          // ✅ CONSISTENT FLAG
      user: res.data.user,
    };
  } catch (err) {
    return {
      success: false,
    };
  }
}
export default API;