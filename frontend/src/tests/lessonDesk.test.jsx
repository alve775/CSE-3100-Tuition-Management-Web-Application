import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearMemoryFallback } from "../pages/lesson/studyState.js";
import {
  adam,
  algebra,
  ann,
  answerGet,
  asUser,
  ivy,
  openApp,
  physics,
} from "./helpers.jsx";

const contents = [
  { _id: "l1", title: "Numbers", description: "Count to ten.\nThen go on." },
  { _id: "l2", title: "Letters", description: "A letter is a number we do not know yet." },
  { _id: "l3", title: "Equations", description: "Both sides are the same." },
];

const lecture = (index, key = "secret-video-key") => ({
  lecture: { ...contents[index], course: "c1" },
  video: `api/lecture/${contents[index]._id}/video?key=${key}`,
});

const entry = (...done) => ({ course: "c1", lessons: 3, done, next: "l1" });

const answers = (person, ...entries) => ({
  ...asUser(person),
  "/api/my/courses": { courses: entries },
  "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }, physics] },
  "/api/course/c1/lectures": { lectures: contents },
  "/api/lecture/l1": lecture(0),
  "/api/lecture/l2": lecture(1),
  "/api/lecture/l3": lecture(2),
});

const page = () => within(screen.getByRole("main"));
const video = () => document.querySelector("video");

async function openLesson(lessonId = "l1") {
  const user = openApp(`/courses/c1/lessons/${lessonId}`);
  await waitFor(() => expect(video()).toBeInTheDocument());
  return user;
}

describe("Lesson reading desk", () => {
  beforeEach(() => {
    clearMemoryFallback();
  });

  it("renders the wood desk, brass reading lamp, silk bookmark, notebook, pencil and study links", async () => {
    answerGet(answers(ann, entry()));
    await openLesson("l1");

    expect(document.querySelector(".reading-desk")).toHaveAttribute("data-lamp", "off");
    expect(document.querySelector(".desk-surface")).toBeInTheDocument();
    expect(page().getByRole("button", { name: /Brass reading lamp/i })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(page().getByRole("button", { name: /Place silk bookmark/i })).toBeInTheDocument();
    expect(page().getByRole("button", { name: /Pick up pencil/i })).toBeInTheDocument();
    expect(page().getByRole("heading", { name: "Study notebook" })).toBeInTheDocument();

    // Required coursework and discussion links
    expect(page().getByRole("link", { name: "Coursework" })).toHaveAttribute("href", "/courses/c1/work");
    expect(page().getByRole("link", { name: "Discussion" })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l1/discussion"
    );
    // Passport link only appears after completion
    expect(page().queryByRole("link", { name: /passport/i })).not.toBeInTheDocument();
  });

  it("toggles the working brass reading lamp between light and dark reading and persists per user", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    const lamp = page().getByRole("button", { name: /Brass reading lamp/i });
    expect(lamp).toHaveAttribute("aria-pressed", "false");
    expect(lamp).toHaveTextContent("Light reading");

    await user.click(lamp);
    expect(lamp).toHaveAttribute("aria-pressed", "true");
    expect(lamp).toHaveTextContent("Dark reading");
    expect(document.querySelector(".reading-desk")).toHaveAttribute("data-lamp", "on");

    // Reopen as the same user -> dark reading persists
    cleanup();
    answerGet(answers(ann, entry()));
    await openLesson("l1");
    expect(page().getByRole("button", { name: /Brass reading lamp/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(document.querySelector(".reading-desk")).toHaveAttribute("data-lamp", "on");

    // Switch to another user -> isolated default light reading
    cleanup();
    answerGet(answers(adam, entry()));
    await openLesson("l1");
    expect(page().getByRole("button", { name: /Brass reading lamp/i })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("creates, edits, deletes and seeks timestamped private notes via the notebook and cedar pencil", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    // Advance video to 1:15.4
    video().currentTime = 75.4;
    fireEvent.timeUpdate(video());

    // Pick up the cedar pencil -> focuses composer and captures timestamp
    await user.click(page().getByRole("button", { name: /Pick up pencil/i }));
    const composer = page().getByLabelText("Write a private note");
    expect(composer).toHaveFocus();
    expect(page().getByText("At 1:15")).toBeInTheDocument();

    await user.type(composer, "Remember to isolate x first.");
    await user.click(page().getByRole("button", { name: "Save note" }));

    expect(page().getByText("Remember to isolate x first.")).toBeInTheDocument();
    expect(composer).toHaveValue("");

    // Move video elsewhere, then click note timestamp to seek back precisely
    video().currentTime = 5;
    fireEvent.timeUpdate(video());
    await user.click(page().getByRole("button", { name: "Seek to 1:15" }));
    expect(video().currentTime).toBe(75.4);

    // Edit the note inline
    await user.click(page().getByRole("button", { name: "Edit note at 1:15" }));
    const editor = page().getByLabelText("Edit note at 1:15");
    await user.clear(editor);
    await user.type(editor, "Isolate x, then divide both sides.");
    await user.click(page().getByRole("button", { name: "Save changes" }));

    expect(page().getByText("Isolate x, then divide both sides.")).toBeInTheDocument();
    expect(page().queryByText("Remember to isolate x first.")).not.toBeInTheDocument();

    // Reloading the lesson restores the edited note
    cleanup();
    answerGet(answers(ann, entry()));
    const userAfterReload = await openLesson("l1");
    expect(page().getByText("Isolate x, then divide both sides.")).toBeInTheDocument();

    // Delete the note
    await userAfterReload.click(page().getByRole("button", { name: "Delete note at 1:15" }));
    expect(page().queryByText("Isolate x, then divide both sides.")).not.toBeInTheDocument();
  });

  it("places bookmarks with the silk bookmark and manual bookmark form, seeks and removes them", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    // Place a bookmark via the silk ribbon at 0:48.5
    video().currentTime = 48.5;
    fireEvent.timeUpdate(video());
    await user.click(page().getByRole("button", { name: "Place silk bookmark at 0:48" }));
    expect(page().getByText("Bookmark at 0:48")).toBeInTheDocument();

    // Add a labelled manual bookmark at 2:05
    video().currentTime = 125;
    fireEvent.timeUpdate(video());
    await user.type(page().getByLabelText("Bookmark label (optional)"), "Quadratic identity");
    await user.click(page().getByRole("button", { name: "Add bookmark" }));
    expect(page().getByText("Quadratic identity")).toBeInTheDocument();

    // Seek using the manual bookmark
    video().currentTime = 10;
    fireEvent.timeUpdate(video());
    await user.click(page().getByRole("button", { name: "Seek to bookmark Quadratic identity at 2:05" }));
    expect(video().currentTime).toBe(125);

    // Remove the silk bookmark
    await user.click(page().getByRole("button", { name: "Remove bookmark Bookmark at 0:48" }));
    expect(page().queryByText("Bookmark at 0:48")).not.toBeInTheDocument();
    expect(page().getByText("Quadratic identity")).toBeInTheDocument();
  });

  it("automatically restores precise resume position on reopen, supports Start over, and isolates lessons", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    // Pause at 92.6s -> saved automatically
    video().currentTime = 92.6;
    fireEvent.pause(video());
    expect(page().getByText("Saved place 1:32")).toBeInTheDocument();

    // Navigate to lesson 2 -> must NOT inherit lesson 1's resume time
    await user.click(page().getByRole("link", { name: "Next lesson" }));
    await waitFor(() => expect(video()).toBeInTheDocument());
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(0);
    expect(page().queryByText(/Saved place/)).not.toBeInTheDocument();

    // Return to lesson 1 -> automatically seeks to 92.6s on loadedMetadata
    cleanup();
    answerGet(answers(ann, entry()));
    const userBack = await openLesson("l1");
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(92.6);

    // Start over resets to 0:00 and clears saved place
    await userBack.click(page().getByRole("button", { name: "Start over" }));
    expect(video().currentTime).toBe(0);
    expect(page().queryByText(/Saved place/)).not.toBeInTheDocument();
  });

  it("shows Learning passport link after completing a lesson and after finishing the course", async () => {
    answerGet(answers(ann, entry("l1", "l2")));
    axios.put.mockResolvedValue({ data: { course: entry("l1", "l2", "l3") } });
    const user = await openLesson("l3");

    expect(page().queryByRole("link", { name: "Learning passport" })).not.toBeInTheDocument();

    await user.click(page().getByRole("checkbox", { name: "Done" }));
    expect(page().getByText("You finished this course")).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Learning passport" })).toHaveAttribute("href", "/passport");
    expect(page().getByRole("link", { name: "My courses" })).toHaveAttribute("href", "/my-courses");

    // Non-enrolled editor never sees completion controls or passport link
    cleanup();
    answerGet(answers(ivy));
    await openLesson("l3");
    expect(page().queryByRole("link", { name: "Learning passport" })).not.toBeInTheDocument();
    expect(page().getByRole("link", { name: "Coursework" })).toHaveAttribute("href", "/courses/c1/work");
    expect(page().getByRole("link", { name: "Discussion" })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l3/discussion"
    );
  });

  it("never stores auth tokens or signed video URLs in study state storage", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    video().currentTime = 33.2;
    fireEvent.pause(video());
    await user.click(page().getByRole("button", { name: /Brass reading lamp/i }));
    await user.type(page().getByLabelText("Write a private note"), "Check boundary case");
    await user.click(page().getByRole("button", { name: "Save note" }));

    const deskKeys = Object.keys(localStorage).filter((key) => key.startsWith("tuition.readingDesk."));
    expect(deskKeys.length).toBeGreaterThan(0);

    for (const key of deskKeys) {
      const stored = localStorage.getItem(key) ?? "";
      expect(stored).not.toContain("saved-token");
      expect(stored).not.toContain("secret-video-key");
      expect(stored).not.toContain("http://api.test");
      expect(stored).not.toContain("/api/lecture/");
    }
  });

  it("continues working cleanly with a fallback notice when localStorage cannot write", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });

    await user.click(page().getByRole("button", { name: /Brass reading lamp/i }));
    expect(document.querySelector(".reading-desk")).toHaveAttribute("data-lamp", "on");

    await user.type(page().getByLabelText("Write a private note"), "Session-only note");
    await user.click(page().getByRole("button", { name: "Save note" }));
    expect(page().getByText("Session-only note")).toBeInTheDocument();
    expect(page().getByText(/Kept for this session only/i)).toBeInTheDocument();
  });
});
