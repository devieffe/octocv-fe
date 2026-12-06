import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance, { publicApi } from "./axiosInstance";
import { store } from "../store";

vi.mock("../store", () => ({
  store: {
    dispatch: vi.fn((action) => {
      if (action.type === "auth/setAccessToken") {
        localStorage.setItem("access_token", action.payload);
      }
    }),
  },
}));

function unauthorized(config) {
  return Promise.reject({ config, response: { status: 401 } });
}

describe("API authentication", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("refreshes concurrent expired requests once and retries both", async () => {
    localStorage.setItem("access_token", "expired");
    localStorage.setItem("refresh_token", "refresh");
    const refresh = vi.fn(async (config) => ({ config, status: 200, data: { access: "fresh" } }));
    publicApi.defaults.adapter = refresh;
    axiosInstance.defaults.adapter = async (config) => {
      if (config.headers.Authorization === "Bearer expired") return unauthorized(config);
      return { config, status: 200, data: config.headers.Authorization };
    };

    const results = await Promise.all([axiosInstance.get("/one"), axiosInstance.get("/two")]);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(results.map((result) => result.data)).toEqual(["Bearer fresh", "Bearer fresh"]);
    expect(localStorage.getItem("access_token")).toBe("fresh");
  });

  it("does not refresh or redirect for a failed public login", async () => {
    publicApi.defaults.adapter = unauthorized;
    await expect(publicApi.post("/api/login/", {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it("preserves the session if refresh fails due to a network error", async () => {
    localStorage.setItem("access_token", "expired");
    localStorage.setItem("refresh_token", "refresh");
    axiosInstance.defaults.adapter = unauthorized;
    publicApi.defaults.adapter = () => Promise.reject(new Error("offline"));

    await expect(axiosInstance.get("/private")).rejects.toThrow("offline");
    expect(localStorage.getItem("refresh_token")).toBe("refresh");
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it("does not restore or log out a different session when an old refresh finishes", async () => {
    localStorage.setItem("access_token", "expired");
    localStorage.setItem("refresh_token", "old-refresh");
    axiosInstance.defaults.adapter = unauthorized;
    let finishRefresh;
    publicApi.defaults.adapter = (config) => new Promise((resolve) => {
      finishRefresh = () => resolve({ config, status: 200, data: { access: "old-access" } });
    });

    const request = axiosInstance.get("/private");
    await vi.waitFor(() => expect(finishRefresh).toBeDefined());
    localStorage.setItem("access_token", "new-access");
    localStorage.setItem("refresh_token", "new-refresh");
    finishRefresh();

    await expect(request).rejects.toMatchObject({ response: { status: 401 } });
    expect(localStorage.getItem("access_token")).toBe("new-access");
    expect(store.dispatch).not.toHaveBeenCalled();
  });
});
