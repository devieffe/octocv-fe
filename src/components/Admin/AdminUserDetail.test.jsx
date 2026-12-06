import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import AdminUserDetail from "./AdminUserDetail";
import axiosInstance from "../../api/axiosInstance";

vi.mock("react-redux", () => ({ useSelector: (selector) => selector({ auth: { user: { id: 1 } } }) }));
vi.mock("../../api/axiosInstance", () => ({ default: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const account = {
  id: 2, first_name: "Test", last_name: "User", full_name: "Test User", email: "user@example.com",
  is_active: true, is_email_verified: false, is_staff: false, is_superuser: false, can_manage_roles: true,
  motivation_grade: null, computer_literacy_grade: 0, problem_solving_grade: null,
};
const project = { id: 5, title: "Portfolio", features: ["one\ntwo"], description: "An old description" };

beforeEach(() => {
  vi.resetAllMocks();
  axiosInstance.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("records/") ? { projects: [project] } : account }));
});

function openAccount() {
  render(<MemoryRouter initialEntries={["/admin/user/2"]}><Routes><Route path="/admin/user/:id" element={<AdminUserDetail />} /></Routes></MemoryRouter>);
  return screen.findByRole("heading", { name: "Test User" });
}

it("saves only changed account fields and reports success in a dismissible dialog", async () => {
  axiosInstance.patch.mockResolvedValue({ data: { ...account, first_name: "New", full_name: "New User" } });
  await openAccount();
  expect(screen.getByRole("button", { name: "Save account" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("First name"), { target: { value: "New" } });
  fireEvent.click(screen.getByRole("button", { name: "Save account" }));
  const dialog = await screen.findByRole("dialog", { name: "Account saved" });
  expect(axiosInstance.patch).toHaveBeenCalledWith("/api/admin/users/2/", { first_name: "New" });
  fireEvent.click(within(dialog).getByRole("button", { name: "OK" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("removes the record from the account only after confirmation", async () => {
  axiosInstance.delete.mockResolvedValue({ status: 204 });
  await openAccount();
  fireEvent.click(screen.getByRole("button", { name: /Projects/ }));
  fireEvent.click(screen.getByRole("button", { name: "Delete", exact: true }));
  const confirmation = await screen.findByRole("dialog", { name: "Delete this record?" });
  fireEvent.click(within(confirmation).getByRole("button", { name: "Delete record" }));
  const success = await screen.findByRole("dialog", { name: "Record deleted" });
  expect(axiosInstance.delete).toHaveBeenCalledWith("/api/admin/users/2/records/projects/5/");
  fireEvent.click(within(success).getByRole("button", { name: "OK" }));
  expect(screen.getByText("No records yet.")).toBeVisible();
});

it("keeps the edit on failure and leaves a record intact when deletion is canceled", async () => {
  axiosInstance.patch.mockRejectedValue(new Error("Please retry"));
  await openAccount();
  fireEvent.click(screen.getByRole("button", { name: /Projects/ }));
  fireEvent.click(screen.getByRole("button", { name: "Delete", exact: true }));
  const confirmation = await screen.findByRole("dialog", { name: "Delete this record?" });
  fireEvent.click(within(confirmation).getByRole("button", { name: "Cancel" }));
  expect(axiosInstance.delete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Edit", exact: true }));
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "New description" } });
  fireEvent.click(screen.getByRole("button", { name: "Save record" }));
  const error = await screen.findByRole("dialog", { name: "Couldn’t save record" });
  expect(axiosInstance.patch).toHaveBeenCalledWith("/api/admin/users/2/records/projects/5/", { description: "New description" });
  fireEvent.click(within(error).getByRole("button", { name: "OK" }));
  expect(screen.getByLabelText("Description")).toHaveValue("New description");
});
