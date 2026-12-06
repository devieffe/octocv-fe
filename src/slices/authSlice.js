import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isStaff: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    signup: (state, action) => {
      const user = action.payload.user;
      state.user = user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isStaff = user?.is_staff;
      localStorage.setItem("access_token", action.payload.accessToken);
      localStorage.setItem("refresh_token", action.payload.refreshToken);
      localStorage.setItem("is_staff", JSON.stringify(user?.is_staff));
    },
    login: (state, action) => {
      const user = action.payload.user;
      state.user = user;
      state.accessToken = action.payload.accessToken; 
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isStaff = user?.is_staff;
      localStorage.setItem("access_token", action.payload.accessToken);
      localStorage.setItem("refresh_token", action.payload.refreshToken);
      localStorage.setItem("is_staff", JSON.stringify(user?.is_staff));
    },
    updateUser: (state, action) => {
      state.user = { ...(state.user || {}), ...action.payload };
      if (action.payload?.is_staff !== undefined) {
        state.isStaff = Boolean(action.payload.is_staff);
        localStorage.setItem("is_staff", JSON.stringify(state.isStaff));
      }
    },
    setAccessToken: (state, action) => {
      state.accessToken = action.payload;
      localStorage.setItem("access_token", action.payload);
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.isStaff = false;
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("is_staff");
    },
  },
});

export const { signup, login, updateUser, setAccessToken, logout } = authSlice.actions;

export const selectIsAuthenticated = (state) => Boolean(state.auth?.isAuthenticated);
export const selectDashboardPath = (state) =>
  state.auth?.isStaff || state.auth?.user?.is_staff ? "/admin" : "/user";

export default authSlice.reducer;
