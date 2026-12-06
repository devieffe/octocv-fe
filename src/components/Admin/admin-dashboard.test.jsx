import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AdminDashboard from "./admin-dashboard";

vi.mock("../../context/ThemeContext", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("../../api/axiosInstance", () => ({ default: {
  get: vi.fn().mockResolvedValue({ data: { results: [{ id: 1, full_name: "Unverified User", email: "user@example.com", date_joined: "2026-01-01" }], next: null, previous: null } }),
  post: vi.fn().mockRejectedValue(new Error("Realtime unavailable")),
} }));

describe("admin account list", () => {
  it("shows accounts and remains usable without live updates", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Accounts" })).toBeInTheDocument();
    expect(await screen.findByText("Unverified User")).toBeInTheDocument();
    expect(screen.getByText("user@example.com")).toBeInTheDocument();
  });
});
