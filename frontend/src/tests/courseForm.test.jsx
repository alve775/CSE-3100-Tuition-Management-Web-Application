import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { cloths } from "../components/book/cloths.js";
import {
  algebra,
  answerGet,
  asUser,
  ivy,
  networkError,
  openApp,
  physics,
  serverError,
} from "./helpers.jsx";

const hers = { ...algebra, owner: ivy._id };
const geometry = { ...hers, _id: "c9", title: "Geometry", image: undefined };

const answers = {
  "/api/user/me": { user: ivy },
  "/api/my/courses": { courses: [] },
  "/api/course/all": { courses: [hers, physics] },
  "/api/teach/courses": { courses: [{ course: "c1", lessons: 0, students: 0 }] },
  "/api/course/c1/lectures": { lectures: [] },
  "/api/course/c9/lectures": { lectures: [] },
};

const open = (url) => {
  answerGet({ ...answers, ...asUser(ivy) });
  return openApp(url);
};

const form = (name) => within(screen.getByRole("form", { name }));

// A file that says it has this many MB, without filling the memory
function fileOf(name, type, sizeInMB = 1) {
  const file = new File(["content"], name, { type });
  Object.defineProperty(file, "size", { value: sizeInMB * 1024 * 1024 });
  return file;
}

// Like choosing "All files" in the window of the computer, which also offers wrong ones
const choose = (field, file) => fireEvent.change(field, { target: { files: [file] } });

// The body of the last request, as a plain object
const sent = (method) => Object.fromEntries(axios[method].mock.lastCall[1]);

async function fillIn(user, fields) {
  await user.type(fields.getByLabelText("Title"), "Geometry");
  await user.type(fields.getByLabelText("Category"), "Maths");
  await user.type(fields.getByLabelText("Length in weeks"), "6");
  await user.type(fields.getByLabelText("Price in taka"), "0");
  await user.type(fields.getByLabelText("Description"), "Shapes and space");
}

describe("Adding a course", () => {
  const openForm = async () => {
    const user = open("/teach/new");
    await screen.findByRole("form", { name: "Add a course" });
    return { user, fields: form("Add a course") };
  };

  it("starts with the name of the teacher and suggests the categories that exist", async () => {
    const { fields } = await openForm();

    expect(screen.getByRole("heading", { name: "Add a course", level: 1 })).toBeInTheDocument();
    expect(fields.getByLabelText("Teacher")).toHaveValue("Ivy");
    const suggestions = [...fields.getByLabelText("Category").list.options].map(({ value }) => value);
    expect(suggestions).toEqual(["Maths", "Science"]);
    expect(fields.getByLabelText("Price in taka")).toHaveAccessibleDescription("0 means free");
    expect(fields.getByLabelText("Picture")).toHaveAccessibleDescription(
      "Optional. A jpg, png or webp file up to 5 MB."
    );
  });

  it("lets the browser check the limits of the server", async () => {
    const { user, fields } = await openForm();

    for (const [label, maxLength] of [["Title", 200], ["Category", 100], ["Teacher", 100], ["Description", 5000]]) {
      expect(fields.getByLabelText(label)).toBeRequired();
      expect(fields.getByLabelText(label)).toHaveAttribute("maxLength", String(maxLength));
    }
    await user.type(fields.getByLabelText("Price in taka"), "-1");
    expect(fields.getByLabelText("Price in taka")).toBeInvalid();
    await user.type(fields.getByLabelText("Length in weeks"), "0");
    expect(fields.getByLabelText("Length in weeks")).toBeInvalid();
    expect(fields.getByLabelText("Picture")).not.toBeRequired();
  });

  it("shows the title on the cover, in the cloth that the course will get", async () => {
    const { user, fields } = await openForm();
    const cover = document.querySelector(".book-cover");

    expect(cover).toHaveTextContent(/^Title$/);
    expect(cover.closest("[aria-hidden='true']")).toBeInTheDocument();
    // There are two courses, so this is the third.
    expect(cover.querySelector("img")).toHaveAttribute("src", cloths[2].cover);

    const star = cover.querySelector("svg").innerHTML;
    await user.type(fields.getByLabelText("Title"), "Geometry");
    expect(cover).toHaveTextContent(/^Geometry$/);
    expect(cover.querySelector("svg").innerHTML).not.toBe(star);
  });

  it("sends the form, and then Back leads to the list", async () => {
    const user = open("/teach");
    const page = within(await screen.findByRole("main"));
    await user.click(await page.findByRole("link", { name: "Add a course" }));
    await screen.findByRole("form", { name: "Add a course" });
    await fillIn(user, form("Add a course"));

    axios.post.mockResolvedValue({ data: { message: "Course added", course: geometry } });
    answerGet({ ...answers, "/api/course/all": { courses: [hers, physics, geometry] } });
    await user.dblClick(screen.getByRole("button", { name: "Add course" }));

    expect(await screen.findByRole("heading", { name: "Geometry", level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("Course added")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/teach/c9");
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.lastCall[0]).toBe("http://api.test/api/course/new");
    // No picture was chosen, so there is no "file" either.
    expect(sent("post")).toEqual({
      title: "Geometry",
      category: "Maths",
      createdBy: "Ivy",
      duration: "6",
      price: "0",
      description: "Shapes and space",
    });

    act(() => window.history.back());
    expect(await screen.findByRole("heading", { name: "Teach" })).toBeInTheDocument();
  });

  it("opens the saved course even if the following list refresh fails", async () => {
    const { user, fields } = await openForm();
    await fillIn(user, fields);
    axios.post.mockResolvedValue({ data: { message: "Course added", course: geometry } });
    answerGet({ ...answers, "/api/course/all": networkError() });
    await user.click(fields.getByRole("button", { name: "Add course" }));
    expect(await screen.findByRole("heading", { name: "Geometry", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Add a lesson" })).toBeInTheDocument();
  });

  it("shows the errors of the server at their fields, and keeps what was typed", async () => {
    const { user, fields } = await openForm();
    await fillIn(user, fields);

    axios.post.mockRejectedValue(
      serverError(400, "Category is required", [
        { field: "category", message: "Category is required" },
        { field: "duration", message: "Length must be more than 0" },
      ])
    );
    await user.click(screen.getByRole("button", { name: "Add course" }));

    await waitFor(() => expect(fields.getByLabelText("Category")).toHaveFocus());
    expect(fields.getByLabelText("Category")).toHaveAccessibleDescription("Category is required");
    expect(fields.getByLabelText("Length in weeks")).toHaveAccessibleDescription("Length must be more than 0");
    // Once at the field, and not in a message on top of the page too
    expect(screen.getAllByText("Category is required")).toHaveLength(1);
    expect(fields.getByLabelText("Title")).toHaveValue("Geometry");
    expect(fields.getByLabelText("Description")).toHaveValue("Shapes and space");
    expect(screen.getByRole("button", { name: "Add course" })).toBeEnabled();
  });

  it("shows every other error on top of the page, and keeps what was typed", async () => {
    const { user, fields } = await openForm();
    await fillIn(user, fields);
    await user.upload(fields.getByLabelText("Picture"), fileOf("shapes.png", "image/png"));

    axios.post.mockRejectedValue(networkError());
    await user.click(screen.getByRole("button", { name: "Add course" }));

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(fields.getByLabelText("Title")).toHaveValue("Geometry");
    expect(fields.getByLabelText("Picture").files[0].name).toBe("shapes.png");
    expect(screen.getByRole("button", { name: "Add course" })).toBeEnabled();
  });

  it.each([
    ["notes.pdf", "application/pdf", 1, "notes.pdf is not a jpg, png or webp picture. Choose another file."],
    ["shapes.png", "image/png", 5.2, "shapes.png has 6 MB, and the limit is 5 MB. Choose a smaller picture."],
  ])("refuses %s (%s, %d MB) at once", async (name, type, size, message) => {
    const { fields } = await openForm();
    const field = fields.getByLabelText("Picture");
    choose(field, fileOf(name, type, size));

    expect(field).toHaveAccessibleDescription(new RegExp(message));
    expect(field).toBeInvalid();
    expect(field.value).toBe("");

    choose(field, fileOf("shapes.png", "image/png"));
    expect(field).toBeValid();
  });

  it("stays on the page that the teacher has opened in the meantime", async () => {
    const { user, fields } = await openForm();
    await fillIn(user, fields);
    let answer;
    axios.post.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await user.click(screen.getByRole("button", { name: "Add course" }));
    expect(screen.getByRole("button", { name: "Please wait..." })).toBeDisabled();

    await user.click(within(screen.getByRole("banner")).getByRole("link", { name: "About" }));
    await act(async () => answer({ data: { message: "Course added", course: geometry } }));

    expect(await screen.findByText("Course added")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/about");
  });

  it("shows an error when the courses cannot be loaded, and Try again opens the form", async () => {
    answerGet({ ...answers, ...asUser(ivy), "/api/course/all": networkError() });
    const user = openApp("/teach/new");
    expect(await screen.findByRole("alert")).toHaveTextContent("Please check your connection.");

    answerGet(answers);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("form", { name: "Add a course" })).toBeInTheDocument();
  });
});

describe("Changing the details of a course", () => {
  const openForm = async () => {
    const user = open("/teach/c1");
    await screen.findByRole("form", { name: "Details" });
    return { user, fields: form("Details") };
  };
  const picture = () => document.querySelector('form img[src^="http://api.test/uploads"]');

  it("starts with what the course has now", async () => {
    const { fields } = await openForm();

    expect(fields.getByLabelText("Title")).toHaveValue("Algebra");
    expect(fields.getByLabelText("Category")).toHaveValue("Maths");
    expect(fields.getByLabelText("Teacher")).toHaveValue("Teacher A");
    expect(fields.getByLabelText("Length in weeks")).toHaveValue(12);
    expect(fields.getByLabelText("Price in taka")).toHaveValue(4500);
    expect(fields.getByLabelText("Description")).toHaveValue("Solve equations");
    expect(picture()).toHaveAttribute("src", "http://api.test/uploads/algebra.png");
    expect(fields.getByLabelText("Picture")).toHaveAccessibleDescription(
      "Choose a file to replace it. A jpg, png or webp file up to 5 MB."
    );
  });

  it("has no broken picture when the file is gone", async () => {
    const { fields } = await openForm();
    fireEvent.error(picture());

    expect(picture()).not.toBeInTheDocument();
    expect(fields.getByLabelText("Picture")).toBeInTheDocument();
  });

  it("clears the rejected picture warning after saving details without a replacement", async () => {
    const { user, fields } = await openForm();
    choose(fields.getByLabelText("Picture"), fileOf("large.jpg", "image/jpeg", 6));
    expect(fields.getByRole("alert")).toHaveTextContent("large.jpg");
    axios.put.mockResolvedValue({ data: { message: "Course saved", course: hers } });
    await user.click(fields.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Course saved");
    expect(fields.queryByRole("alert")).not.toBeInTheDocument();
    expect(fields.getByLabelText("Picture")).not.toHaveAttribute("aria-invalid");
    expect(picture()).toHaveAttribute("src", "http://api.test/uploads/algebra.png");
  });

  it("saves the changes with one request, and the whole page knows them", async () => {
    const { user, fields } = await openForm();
    const title = fields.getByLabelText("Title");
    await user.clear(title);
    await user.type(title, "Algebra 2");
    await user.upload(fields.getByLabelText("Picture"), fileOf("new.png", "image/png"));

    const changed = { ...hers, title: "Algebra 2", image: "uploads/new.png" };
    axios.put.mockResolvedValue({ data: { message: "Course saved", course: changed } });
    answerGet({ ...answers, "/api/course/all": { courses: [changed, physics] } });
    await user.dblClick(fields.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Course saved")).toBeInTheDocument();
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put.mock.lastCall[0]).toBe("http://api.test/api/course/c1");
    expect(sent("put")).toMatchObject({ title: "Algebra 2", price: "4500" });
    expect(sent("put").file.name).toBe("new.png");

    expect(await screen.findByRole("heading", { name: "Algebra 2", level: 1 })).toBeInTheDocument();
    expect(picture()).toHaveAttribute("src", "http://api.test/uploads/new.png");
    // Otherwise the next "Save changes" would send the same picture again.
    expect(fields.getByLabelText("Picture").files).toHaveLength(0);
    expect(fields.getByRole("button", { name: "Save changes" })).toHaveFocus();
  });

  it("says why it did not work, and keeps what was typed", async () => {
    const { user, fields } = await openForm();
    await user.type(fields.getByLabelText("Title"), " 2");

    axios.put.mockRejectedValue(serverError(403, "This is not your course"));
    await user.click(fields.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("This is not your course")).toBeInTheDocument();
    expect(fields.getByLabelText("Title")).toHaveValue("Algebra 2");
  });
});
