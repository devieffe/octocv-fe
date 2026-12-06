import axios from "axios";
import { store } from "../store";
import { logout, setAccessToken } from "../slices/authSlice";

const configuredServer = (import.meta.env.REACT_APP_SERVER_URL || "").replace(/\/$/, "");
// Production is this repo on Vercel: the API is the same origin and uses Neon.
const baseURL = import.meta.env.PROD ? "" : configuredServer;

// Public endpoints must not receive stale access tokens or trigger a refresh.
export const publicApi = axios.create({ baseURL });
const axiosInstance = axios.create({ baseURL });
let pendingRefresh = null;

function refreshAccessToken() {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return Promise.resolve(null);

  if (!pendingRefresh || pendingRefresh.token !== refresh) {
    const promise = publicApi.post("/api/token/refresh/", { refresh })
      .then(({ data }) => {
        // Do not restore a session that was logged out while refresh was in flight.
        if (localStorage.getItem("refresh_token") !== refresh) return null;
        store.dispatch(setAccessToken(data.access));
        return data.access;
      })
      .finally(() => {
        if (pendingRefresh?.promise === promise) pendingRefresh = null;
      });
    pendingRefresh = { token: refresh, promise };
  }
  return pendingRefresh.promise;
}

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosInstance.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  if (error.response?.status !== 401 || !request || request._retry) {
    return Promise.reject(error);
  }

  request._retry = true;
  const refreshBeforeRetry = localStorage.getItem("refresh_token");
  try {
    const token = await refreshAccessToken();
    if (token) {
      request.headers.Authorization = `Bearer ${token}`;
      return axiosInstance(request);
    }
  } catch (refreshError) {
    // Keep the session intact for transient network or server failures.
    if (![400, 401, 403].includes(refreshError.response?.status)) {
      return Promise.reject(refreshError);
    }
  }

  if (localStorage.getItem("refresh_token") !== refreshBeforeRetry) {
    return Promise.reject(error);
  }
  store.dispatch(logout());
  if (window.location.pathname !== "/") window.location.assign("/");
  return Promise.reject(error);
});

export default axiosInstance;
