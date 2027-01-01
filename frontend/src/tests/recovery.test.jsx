import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import axios from "axios";
import { ann, answerGet, asUser, openApp } from "./helpers.jsx";

it("requires the current password before showing a one-time backup code", async () => {
  answerGet({ ...asUser(ann), "/api/course/all": { courses: [] } });
  axios.post.mockResolvedValue({ data: { code: "ABCD-EFGH" } });
  const user = openApp("/recovery");
  await user.type(await screen.findByLabelText("Current password"), "my password");
  await user.click(screen.getByRole("button", { name: "Create recovery code" }));
  expect(await screen.findByText("ABCD-EFGH")).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/user\/recovery-code$/),
    { password: "my password" }, expect.any(Object));
  expect(screen.queryByLabelText("Current password")).toBeNull();
});

it("accepts a saved code from the login screen and clears the form on success", async () => {
  answerGet({ "/api/course/all": { courses: [] } });
  axios.post.mockResolvedValue({ data: { message: "Password changed." } });
  const user = openApp("/login");
  await user.click(await screen.findByRole("link", { name: "Forgot your password?" }));
  await user.type(await screen.findByLabelText("Email"), "ann@example.test");
  await user.type(screen.getByLabelText("Recovery code"), "ABCD-EFGH");
  await user.type(screen.getByLabelText("New password"), "my new password");
  await user.click(screen.getByRole("button", { name: "Reset password" }));
  expect(await screen.findByText("Password changed.")).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/user\/reset-password$/),
    { email: "ann@example.test", code: "ABCD-EFGH", password: "my new password" }, expect.any(Object));
  expect(screen.queryByLabelText("Recovery code")).toBeNull();
});
