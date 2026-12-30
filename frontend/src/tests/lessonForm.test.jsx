import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axios, { CanceledError } from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { algebra, answerGet, asUser, ivy, networkError, openApp, serverError } from "./helpers.jsx";

const numbers = { _id: "l1", title: "Numbers", description: "What a number is" };
const limits = { _id: "l2", title: "Limits", description: "Coming closer" };
const proofs = { _id: "l3", title: "Proofs", description: "Being sure" };

const answers = {
  "/api/user/me": { user: ivy },
  "/api/my/courses": { courses: [] },
  "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
  "/api/course/c1/lectures": { lectures: [numbers, limits] },
};

async function openPage() {
  answerGet({ ...answers, ...asUser(ivy) });
  const user = openApp("/teach/c1");
  await screen.findByRole("link", { name: "Limits" });
  return user;
}

const form = (name) => within(screen.getByRole("form", { name }));
const addForm = () => form("Add a lesson");
const editForm = () => form("Edit lesson");
const title = (fields) => fields.getByLabelText("Title");
const description = (fields) => fields.getByLabelText("Description");
const video = (fields) => fields.getByLabelText("Video");

// A file that says it has this many MB, without filling the memory
function fileOf(name, type, sizeInMB = 1) {
  const file = new File(["content"], name, { type });
  Object.defineProperty(file, "size", { value: sizeInMB * 1024 * 1024 });
  return file;
}
const mp4 = () => fileOf("proofs.mp4", "video/mp4");

const choose = (field, file) => fireEvent.change(field, { target: { files: [file] } });

// jsdom cannot really put a file in a field. It still thinks that a required one is empty, and
// it does not take the file away when the form is emptied. So this does both.
function chooseGood(field, file) {
  choose(field, file);
  field.required = false;
  field.form.addEventListener("reset", () => delete field.files, { once: true });
}

// The body of the last request, as a plain object
const sent = (method) => Object.fromEntries(axios[method].mock.lastCall[1]);

// Makes the next request wait, so that a test can decide how far the upload is and how it ends.
let upload;
function waitForUpload(method) {
  axios[method].mockImplementation(
    (url, body, { onUploadProgress, signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new CanceledError()));
        upload = {
          reach: (progress) => act(async () => onUploadProgress({ progress })),
          answer: (data) => act(async () => resolve({ data })),
          fail: (error) => act(async () => reject(error)),
        };
      })
  );
}

// An upload lives longer than its page, so a test must not leave one behind for the next.
afterEach(async () => {
  await upload?.fail(networkError());
  upload = undefined;
});

async function startUpload(user) {
  await user.type(title(addForm()), "Proofs");
  await user.type(description(addForm()), "Being sure");
  chooseGood(video(addForm()), mp4());
  waitForUpload("post");
  await user.dblClick(addForm().getByRole("button", { name: "Add lesson" }));
}

describe("Adding a lesson", () => {
  it("lets the browser check the limits of the server", async () => {
    const user = await openPage();

    expect(title(addForm())).toBeRequired();
    expect(title(addForm())).toHaveAttribute("maxLength", "200");
    expect(description(addForm())).toBeRequired();
    expect(description(addForm())).toHaveAttribute("maxLength", "5000");
    expect(video(addForm())).toBeRequired();
    expect(video(addForm())).toHaveAccessibleDescription("An mp4 or webm file up to 500 MB.");

    await user.type(title(addForm()), "Proofs");
    await user.click(addForm().getByRole("button", { name: "Add lesson" }));
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("shows how far the upload is, and turns off what could disturb it", async () => {
    const user = await openPage();
    await startUpload(user);

    const progress = addForm().getByRole("progressbar", { name: "Uploading Proofs" });
    expect(addForm().getByText("0%")).toBeInTheDocument();
    await upload.reach(0.456);
    expect(addForm().getByText("45%")).toBeInTheDocument();
    expect(progress).toHaveAttribute("value", "45");

    expect(title(addForm())).toBeDisabled();
    expect(video(addForm())).toBeDisabled();
    for (const name of ["Edit lesson: Limits", "Delete lesson: Limits", "Delete course"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(addForm().queryByRole("button", { name: "Add lesson" })).not.toBeInTheDocument();
    // A second Enter must not press "Cancel upload" by accident, but Tab leads to it.
    const cancel = addForm().getByRole("button", { name: "Cancel upload" });
    expect(cancel).not.toHaveFocus();
    expect(document.body).not.toHaveFocus();
    await user.tab();
    expect(cancel).toHaveFocus();

    // Now it is too late to cancel, and the focus stays near.
    await upload.reach(1);
    expect(addForm().getByText("Saving...")).toBeInTheDocument();
    expect(cancel).not.toBeInTheDocument();
    expect(document.body).not.toHaveFocus();
  });

  it("is ready for the next lesson afterwards", async () => {
    const user = await openPage();
    await startUpload(user);
    await upload.reach(1);
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, limits, proofs] } });
    await upload.answer({ message: "Lesson added", lecture: proofs });

    expect(await screen.findByText("Lesson added")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Proofs" })).toBeInTheDocument();
    expect(title(addForm())).toHaveValue("");
    expect(title(addForm())).toHaveFocus();
    expect(description(addForm())).toHaveValue("");
    expect(video(addForm()).files).toHaveLength(0);

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.lastCall[0]).toBe("http://api.test/api/course/c1");
    expect(sent("post")).toMatchObject({ title: "Proofs", description: "Being sure" });
    expect(sent("post").file.name).toBe("proofs.mp4");
  });

  it("can be cancelled, and keeps everything", async () => {
    const user = await openPage();
    await startUpload(user);
    await upload.reach(0.3);
    await user.click(addForm().getByRole("button", { name: "Cancel upload" }));

    const again = await addForm().findByRole("button", { name: "Add lesson" });
    expect(again).toHaveFocus();
    expect(title(addForm())).toHaveValue("Proofs");
    expect(title(addForm())).toBeEnabled();
    expect(description(addForm())).toHaveValue("Being sure");
    expect(video(addForm()).files[0].name).toBe("proofs.mp4");
    // It is what they wanted, so it is not an error.
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
  });

  it("keeps everything when the connection is lost, and can be sent again", async () => {
    const user = await openPage();
    await startUpload(user);
    await upload.reach(0.7);
    await upload.fail(networkError());

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(title(addForm())).toHaveValue("Proofs");
    expect(video(addForm()).files[0].name).toBe("proofs.mp4");

    await user.click(addForm().getByRole("button", { name: "Add lesson" }));
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(sent("post").file.name).toBe("proofs.mp4");
  });

  it("shows the errors of the server at their fields", async () => {
    const user = await openPage();
    await startUpload(user);
    await upload.fail(
      serverError(400, "Description is required", [{ field: "description", message: "Description is required" }])
    );

    await waitFor(() => expect(description(addForm())).toHaveFocus());
    expect(description(addForm())).toHaveAccessibleDescription("Description is required");
    expect(screen.getAllByText("Description is required")).toHaveLength(1);
  });

  it("leaves the focus alone when the teacher works somewhere else on the page", async () => {
    const user = await openPage();
    await startUpload(user);
    const price = form("Details").getByLabelText("Price in taka");
    await user.click(price);
    await upload.answer({ message: "Lesson added", lecture: proofs });

    await screen.findByText("Lesson added");
    expect(price).toHaveFocus();
  });
});

describe("The video", () => {
  it.each([
    ["phone.mov", "video/quicktime", 1, "phone.mov is a .mov file, as iPhones make them. Save it as mp4 first, then choose the new file."],
    ["PHONE.MOV", "", 1, "PHONE.MOV is a .mov file, as iPhones make them. Save it as mp4 first, then choose the new file."],
    ["notes.pdf", "application/pdf", 1, "notes.pdf is not an mp4 or webm video. Choose another file."],
    ["noending", "", 1, "noending is not an mp4 or webm video. Choose another file."],
    ["big.mp4", "video/mp4", 500.2, "big.mp4 has 501 MB, and the limit is 500 MB. Make the video smaller, or split it into two lessons."],
  ])("%s (type %j, %d MB) is refused at once", async (name, type, size, message) => {
    const user = await openPage();
    await user.type(title(addForm()), "Proofs");
    await user.type(description(addForm()), "Being sure");
    choose(video(addForm()), fileOf(name, type, size));

    expect(addForm().getByRole("alert")).toHaveTextContent(message);
    expect(video(addForm())).toBeInvalid();
    await user.click(addForm().getByRole("button", { name: "Add lesson" }));
    expect(axios.post).not.toHaveBeenCalled();

    // Choosing a good one takes the message away.
    choose(video(addForm()), mp4());
    expect(addForm().queryByText(message)).not.toBeInTheDocument();
    expect(video(addForm())).not.toHaveAttribute("aria-invalid");
  });

  it("may have exactly 500 MB", async () => {
    await openPage();
    choose(video(addForm()), fileOf("long.webm", "video/webm", 500));

    expect(video(addForm())).not.toHaveAttribute("aria-invalid");
  });

  it("is sent with its type when the browser does not know that", async () => {
    const user = await openPage();
    await user.type(title(addForm()), "Proofs");
    await user.type(description(addForm()), "Being sure");
    chooseGood(video(addForm()), fileOf("Lesson.MP4", ""));
    waitForUpload("post");
    await user.click(addForm().getByRole("button", { name: "Add lesson" }));

    // The server only looks at this type, so without it a good video would be refused.
    expect(sent("post").file.type).toBe("video/mp4");
    expect(sent("post").file.name).toBe("Lesson.MP4");
  });
});

describe("While a video uploads", () => {
  const closeTab = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  it("closing the tab asks first, and not any more afterwards", async () => {
    const user = await openPage();
    expect(closeTab().defaultPrevented).toBe(false);
    await startUpload(user);
    expect(closeTab().defaultPrevented).toBe(true);

    await upload.answer({ message: "Lesson added", lecture: proofs });
    expect(closeTab().defaultPrevented).toBe(false);
  });

  it("stops the upload on logout so it cannot carry over to the next account", async () => {
    const user = await openPage();
    await startUpload(user);
    const { signal } = axios.post.mock.lastCall[2];
    await user.click(within(screen.getByRole("banner")).getByRole("link", { name: "Account" }));
    await user.click(await screen.findByRole("button", { name: "Log out" }));
    expect(signal.aborted).toBe(true);
    expect(closeTab().defaultPrevented).toBe(false);
  });

  it("another page of the site does not stop it, and says when it is ready", async () => {
    const user = await openPage();
    await startUpload(user);
    await leave(user);
    expect(axios.post.mock.lastCall[2].signal.aborted).toBe(false);
    expect(closeTab().defaultPrevented).toBe(true);

    await upload.answer({ message: "Lesson added", lecture: proofs });
    expect(await screen.findByText("Lesson added")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/about");
  });

  it("reports validation errors after the teacher has left the upload page", async () => {
    const user = await openPage();
    await startUpload(user);
    await leave(user);
    await upload.fail(serverError(400, "Title is required", [{ field: "title", message: "Title is required" }]));
    expect(await screen.findByText("Title is required")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/about");
  });

  const leave = (user) =>
    user.click(within(screen.getByRole("banner")).getByRole("link", { name: "About" }));

  // The way back to the course, through the header and the list
  async function comeBack(user) {
    answerGet({ ...answers, "/api/teach/courses": { courses: [{ course: "c1", lessons: 2, students: 0 }] } });
    await user.click(screen.getByRole("link", { name: "Teach" }));
    await user.click(await screen.findByRole("link", { name: "Algebra" }));
    await screen.findByRole("link", { name: "Limits" });
  }

  it("the teacher still sees it after coming back, and then the new lesson", async () => {
    const user = await openPage();
    await startUpload(user);
    await leave(user);
    await upload.reach(0.6);
    await comeBack(user);

    expect(addForm().getByRole("progressbar", { name: "Uploading Proofs" })).toHaveAttribute("value", "60");
    expect(title(addForm())).toBeDisabled();

    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, limits, proofs] } });
    await upload.answer({ message: "Lesson added", lecture: proofs });
    expect(await screen.findByRole("link", { name: "Proofs" })).toBeInTheDocument();
    expect(title(addForm())).toBeEnabled();
    expect(addForm().queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("the teacher can still cancel it after coming back", async () => {
    const user = await openPage();
    await startUpload(user);
    await leave(user);
    await comeBack(user);
    await user.click(addForm().getByRole("button", { name: "Cancel upload" }));

    expect(await addForm().findByRole("button", { name: "Add lesson" })).toBeEnabled();
    expect(axios.post.mock.lastCall[2].signal.aborted).toBe(true);
    expect(document.body).not.toHaveFocus();
  });
});

describe("Editing a lesson", () => {
  const edit = async (user, name) =>
    user.click(await screen.findByRole("button", { name: `Edit lesson: ${name}` }));

  it("puts the lesson in the form", async () => {
    const user = await openPage();
    await edit(user, "Limits");

    expect(screen.getByRole("heading", { name: "Edit lesson" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Add a lesson" })).not.toBeInTheDocument();
    expect(title(editForm())).toHaveValue("Limits");
    expect(title(editForm())).toHaveFocus();
    expect(description(editForm())).toHaveValue("Coming closer");
    expect(video(editForm())).not.toBeRequired();
    expect(video(editForm())).toHaveAccessibleDescription(
      "Leave this empty to keep the video. An mp4 or webm file up to 500 MB."
    );

    // Another lesson, and then the same one again after looking elsewhere
    await edit(user, "Numbers");
    expect(title(editForm())).toHaveValue("Numbers");
    expect(title(editForm())).toHaveFocus();
    await edit(user, "Numbers");
    expect(title(editForm())).toHaveFocus();
  });

  it("saves only the texts when there is no new video", async () => {
    const user = await openPage();
    await edit(user, "Limits");
    await user.type(title(editForm()), " of functions");
    waitForUpload("put");
    await user.dblClick(editForm().getByRole("button", { name: "Save lesson" }));

    // Nothing big is on its way, so there is nothing to show or to cancel.
    expect(editForm().getByRole("button", { name: "Please wait..." })).toBeDisabled();
    await upload.reach(0.5);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    const saved = { ...limits, title: "Limits of functions" };
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, saved] } });
    await upload.answer({ message: "Lesson saved", lecture: saved });

    expect(await screen.findByText("Lesson saved")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Limits of functions" })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Add a lesson" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Edit lesson" })).not.toBeInTheDocument();
    // Back to where they came from
    expect(screen.getByRole("button", { name: "Edit lesson: Limits of functions" })).toHaveFocus();
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2");
    expect(sent("put")).toEqual({ title: "Limits of functions", description: "Coming closer" });
  });

  it("uploads a new video in the same way as a new lesson", async () => {
    const user = await openPage();
    await edit(user, "Limits");
    chooseGood(video(editForm()), mp4());
    waitForUpload("put");
    await user.click(editForm().getByRole("button", { name: "Save lesson" }));
    await upload.reach(0.2);

    expect(editForm().getByText("20%")).toBeInTheDocument();
    await user.click(editForm().getByRole("button", { name: "Cancel upload" }));
    expect(await editForm().findByRole("button", { name: "Save lesson" })).toHaveFocus();
    expect(video(editForm()).files[0].name).toBe("proofs.mp4");
  });

  it("does not lose a half-typed new lesson", async () => {
    const user = await openPage();
    await user.type(title(addForm()), "Pro");
    chooseGood(video(addForm()), mp4());
    await edit(user, "Limits");
    await user.type(title(editForm()), " again");
    await user.click(editForm().getByRole("button", { name: "Cancel" }));

    expect(title(addForm())).toHaveValue("Pro");
    expect(video(addForm()).files[0].name).toBe("proofs.mp4");
    expect(screen.getByRole("button", { name: "Edit lesson: Limits" })).toHaveFocus();
    expect(axios.put).not.toHaveBeenCalled();

    // What was cancelled is gone.
    await edit(user, "Limits");
    expect(title(editForm())).toHaveValue("Limits");
  });

  it("says so when somebody else has just deleted the lesson", async () => {
    const user = await openPage();
    await edit(user, "Limits");
    axios.put.mockRejectedValue(serverError(404, "No lesson with this id"));
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers] } });
    await user.click(editForm().getByRole("button", { name: "Save lesson" }));

    expect(await screen.findByText("No lesson with this id")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("link", { name: "Limits" })).not.toBeInTheDocument());
    // The text is still there, for example to copy it into a new lesson.
    expect(title(editForm())).toHaveValue("Limits");
  });
});
