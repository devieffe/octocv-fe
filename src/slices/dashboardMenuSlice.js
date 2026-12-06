import { createSlice } from "@reduxjs/toolkit";

const dashboardMenuSlice = createSlice({
  name: "dashboardMenu",
  initialState: { isOpen: false },
  reducers: {
    toggleDashboardMenu(state) {
      state.isOpen = !state.isOpen;
    },
    openDashboardMenu(state) {
      state.isOpen = true;
    },
    closeDashboardMenu(state) {
      state.isOpen = false;
    },
  },
});

export const {
  toggleDashboardMenu,
  openDashboardMenu,
  closeDashboardMenu,
} = dashboardMenuSlice.actions;

export default dashboardMenuSlice.reducer;
