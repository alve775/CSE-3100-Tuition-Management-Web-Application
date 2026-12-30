import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { api, getFieldErrors } from "../api.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import CourseVolume from "../components/book/CourseVolume.jsx";
import { cloths } from "../components/book/cloths.js";
import Field from "../components/form/Field.jsx";
import { canEdit, canTeach, roleName, roles } from "../roles.js";
import { adam, algebra, ann, ivy, networkError, serverError } from "./helpers.jsx";

describe("Field", () => {
  it("connects the label, the hint and the error with the field", () => {
    render(
      <Field label="Title" hint="At most 200 letters" error="Title is required">
        {(field) => <input {...field} />}
      </Field>
    );

    const input = screen.getByLabelText("Title");
    expect(input).toHaveAccessibleDescription("At most 200 letters Title is required");
    expect(input).toBeInvalid();
  });

  it("is a plain field without them", () => {
    render(<Field label="Title">{(field) => <input {...field} />}</Field>);

    const input = screen.getByLabelText("Title");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).not.toHaveAttribute("aria-invalid");
  });
});

describe("ConfirmDialog", () => {
  // A page with a button that opens the dialog
  function openDialog({ onConfirm = () => {}, ...props } = {}) {
    const onCancel = vi.fn();
    const Page = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Delete</button>
          <ConfirmDialog
            open={open}
            title="Delete this course?"
            confirmLabel="Delete this course"
            danger
            onConfirm={onConfirm}
            onCancel={() => {
              onCancel();
              setOpen(false);
            }}
            {...props}
          >
            <p>Its 8 lessons are deleted for good.</p>
          </ConfirmDialog>
        </>
      );
    };
    render(<Page />);
    return { user: userEvent.setup(), onCancel };
  }

  it("opens with the focus on Cancel, and says what will happen", async () => {
    const { user } = openDialog();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = screen.getByRole("dialog", { name: "Delete this course?" });
    expect(dialog).toHaveAccessibleDescription("Its 8 lessons are deleted for good.");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("tells the page about each choice once, also about Esc", async () => {
    const onConfirm = vi.fn();
    const { user, onCancel } = openDialog({ onConfirm });
    const openButton = screen.getByRole("button", { name: "Delete" });

    await user.click(openButton);
    await user.click(screen.getByRole("button", { name: "Delete this course" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(openButton);
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cannot be answered or left while it is busy", async () => {
    const { user, onCancel } = openDialog({ busy: true });
    await user.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = screen.getByRole("dialog");
    for (const button of within(dialog).getAllByRole("button")) expect(button).toBeDisabled();
    // Chrome closes a dialog when Esc is pressed again and again, even if the page says no.
    dialog.close();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe("CourseVolume", () => {
  it("can lead to another page, with something else below the book", () => {
    render(
      <MemoryRouter>
        <CourseVolume
          course={{ ...algebra, cloth: cloths[0] }}
          to="/teach/c1"
          footer={<a href="/next">Continue</a>}
        />
      </MemoryRouter>
    );

    // Links inside a link do not work, so there have to be two separate ones.
    const book = screen.getByRole("link", { name: "Algebra" });
    expect(book).toHaveAttribute("href", "/teach/c1");
    expect(book).not.toContainElement(screen.getByRole("link", { name: "Continue" }));
    expect(screen.queryByText("Solve equations")).not.toBeInTheDocument();
  });
});

describe("api", () => {
  it("sends the token and the other settings, and gives back the data", async () => {
    localStorage.setItem("token", "saved-token");
    axios.post.mockResolvedValue({ data: { message: "Lesson added" } });
    const onUploadProgress = () => {};
    const body = new FormData();

    const data = await api.post("/api/course/c1", body, { onUploadProgress });
    expect(data).toEqual({ message: "Lesson added" });
    expect(axios.post).toHaveBeenCalledWith("http://api.test/api/course/c1", body, {
      onUploadProgress,
      headers: { token: "saved-token" },
    });
  });

  it("throws the error of axios, so that the page can look at it", async () => {
    const error = serverError(404, "No course with this id");
    axios.delete.mockRejectedValue(error);
    await expect(api.delete("/api/course/c1")).rejects.toBe(error);
  });
});

describe("getFieldErrors", () => {
  it("gives the first message for every field", () => {
    const error = serverError(400, "Title is required", [
      { field: "title", message: "Title is required" },
      { field: "price", message: "Price must be a number" },
      { field: "price", message: "Price cannot be negative" },
    ]);
    expect(getFieldErrors(error)).toEqual({
      title: "Title is required",
      price: "Price must be a number",
    });
  });

  it("is empty for every other error", () => {
    expect(getFieldErrors(serverError(500, "Database is down"))).toEqual({});
    expect(getFieldErrors(networkError())).toEqual({});
  });
});

describe("Roles", () => {
  it("have a name to show", () => {
    expect(roles.map(({ name }) => name)).toEqual(["Student", "Instructor", "Admin"]);
    expect(roleName("instructor")).toBe("Instructor");
  });

  it("decide who can add courses", () => {
    expect([null, ann, ivy, adam].map(canTeach)).toEqual([false, false, true, true]);
  });

  it("decide who can change a course", () => {
    const hers = { ...algebra, owner: ivy._id };
    expect([null, ann, ivy, adam].map((user) => canEdit(user, hers))).toEqual([false, false, true, true]);
    // Somebody else's course, and an old one that has no owner
    expect(canEdit(ivy, { ...algebra, owner: adam._id })).toBe(false);
    expect(canEdit(ivy, algebra)).toBe(false);
    expect(canEdit(adam, algebra)).toBe(true);
    // An instructor who became a student again
    expect(canEdit({ ...ivy, role: "user" }, hers)).toBe(false);
  });
});
