import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";
import App from "../App.jsx";
import { UserContextProvider } from "../components/context/UserContext.jsx";
import { adam, ann, answerGet, asUser, ivy, networkError, openApp, serverError } from "./helpers.jsx";

// As the server sends them: the oldest account first
const everybody = [
  { ...adam, createdAt: "2026-08-01T12:00:00.000Z" },
  { ...ivy, createdAt: "2026-09-05T12:00:00.000Z" },
  { ...ann, createdAt: "2026-12-30T12:00:00.000Z" },
];

function openPeople(people = everybody) {
  answerGet({
    ...asUser(adam),
    "/api/course/all": { courses: [] },
    "/api/user/all-user": people,
  });
  return openApp("/people");
}

const findField = () => screen.findByLabelText("Find a person");
const roleOf = (name) => screen.getByLabelText(`Role of ${name}`);
const count = () => screen.getByRole("status");
// The rows without the one with the column names
const rows = () => screen.getAllByRole("row").slice(1);
const emails = () => rows().map((row) => within(row).getAllByRole("cell")[0].textContent);

// A browser takes the focus away from a field that is switched off, and from a button in a
// dialog that closes. jsdom does not, so the tests do it.
const loseFocus = () => act(() => document.activeElement.blur());

// Lets the test decide when the server answers each change, and with what.
// "changes" gets one entry for every request, in the order in which they were sent.
function answerChangesLater() {
  const changes = [];
  axios.put.mockImplementation(
    (url, body) =>
      new Promise((resolve, reject) => {
        changes.push({
          url,
          body,
          answer: (message) => act(async () => resolve({ data: { message } })),
          fail: (error) => act(async () => reject(error)),
        });
      })
  );
  return changes;
}

describe("The register", () => {
  it("shows every account, the newest first", async () => {
    openPeople();
    await findField();

    expect(screen.getByRole("heading", { level: 1, name: "People" })).toBeInTheDocument();
    const columns = screen.getAllByRole("columnheader").map((column) => column.textContent);
    expect(columns).toEqual(["Name", "Email", "Joined", "Role"]);
    expect(emails()).toEqual(["ann@example.com", "ivy@example.com", "adam@example.com"]);

    const [newest, second] = rows();
    expect(within(newest).getByRole("rowheader")).toHaveTextContent(/^Ann/);
    expect(within(newest).getByRole("cell", { name: "30 Dec 2026" })).toBeInTheDocument();
    expect(within(second).getByRole("cell", { name: "5 Sep 2026" })).toBeInTheDocument();
    expect(roleOf("Ann")).toHaveDisplayValue("Student");
    expect(roleOf("Ivy")).toHaveDisplayValue("Instructor");
    expect(count()).toHaveTextContent(/^3 people$/);
  });

  it("shows admins their own role, without a way to change it", async () => {
    openPeople();
    await findField();

    const own = within(rows()[2]);
    expect(own.getByRole("rowheader")).toHaveTextContent(/^Adam You/);
    expect(own.getByRole("cell", { name: "Admin" })).toBeInTheDocument();
    expect(own.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getAllByText("You")).toHaveLength(1);
  });

  it("counts a single person", async () => {
    openPeople([everybody[0]]);
    await findField();

    expect(count()).toHaveTextContent(/^1 person$/);
  });

  it("also shows an account without a date", async () => {
    openPeople([...everybody, { ...ann, _id: "u4", name: "Omar", createdAt: undefined }]);
    await findField();

    expect(roleOf("Omar")).toBeInTheDocument();
    expect(screen.queryByText(/invalid|undefined|NaN/i)).not.toBeInTheDocument();
  });

  it("says that it is loading", async () => {
    answerGet(asUser(adam));
    const others = axios.get.getMockImplementation();
    axios.get.mockImplementation((url) =>
      url.endsWith("/all-user") ? new Promise(() => {}) : others(url)
    );
    openApp("/people");

    expect(await screen.findByText("Loading people...")).toHaveAttribute("role", "status");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it.each([
    ["the server says why", serverError(500, "Database is down"), /Database is down/],
    ["there is no answer", networkError(), /Cannot reach the server/],
    ["the answer is not a list", {}, /Something went wrong/],
  ])("can try again when loading fails and %s", async (_, answer, reason) => {
    const user = openPeople(answer);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/The list of people could not be loaded/);
    expect(alert).toHaveTextContent(reason);

    answerGet({ "/api/user/all-user": everybody });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    // The button is gone now. The next Tab should not start at the top of the page.
    expect(screen.getByRole("heading", { name: "People" })).toHaveFocus();
    expect(await findField()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Finding a person", () => {
  it.each([
    ["a part of a name", "nn", ["ann@example.com"]],
    ["a part of an email", "ivy@ex", ["ivy@example.com"]],
    ["capitals and spaces at the ends", "  ADAM ", ["adam@example.com"]],
    ["something that several people have", "example", ["ann@example.com", "ivy@example.com", "adam@example.com"]],
  ])("works with %s", async (_, text, expected) => {
    const user = openPeople();
    await user.type(await findField(), text);

    expect(emails()).toEqual(expected);
    expect(count()).toHaveTextContent(`${expected.length} of 3 people`);
  });

  it("says when nobody is found, and shows everybody again afterwards", async () => {
    const user = openPeople();
    const field = await findField();
    await user.type(field, "zoe");
    expect(count()).toHaveTextContent("Nobody found");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "  ");
    expect(rows()).toHaveLength(3);
    expect(count()).toHaveTextContent(/^3 people$/);
  });

  it("finds a Bangla name, however the keyboard writes its letters", async () => {
    // Both look the same: one letter, or a letter and a dot below it
    const inDatabase = "জ\u09DF";
    const typed = "জ\u09AF\u09BC";
    const user = openPeople([...everybody, { ...ann, _id: "u4", name: inDatabase }]);
    await user.type(await findField(), typed);

    expect(count()).toHaveTextContent("1 of 4 people");
  });

  it("does not leave the page when somebody presses Enter", async () => {
    const user = openPeople();
    let stopped;
    window.addEventListener("submit", (event) => (stopped = event.defaultPrevented), { once: true });
    await user.type(await findField(), "ann{Enter}");

    expect(stopped).toBe(true);
    expect(emails()).toEqual(["ann@example.com"]);
  });

  describe("among more than 100", () => {
    const note = "The first 100 are shown. Type a name to find others.";
    const crowd = (size) =>
      Array.from({ length: size }, (_, i) => ({ ...ann, _id: `p${i}`, name: `Person ${i}`, email: `p${i}@example.com` }));

    it("shows the first 100, and finds the others", async () => {
      const user = openPeople(crowd(101));
      const field = await findField();
      expect(rows()).toHaveLength(100);
      expect(count()).toHaveTextContent(/^101 people$/);
      expect(screen.getByText(note)).toBeInTheDocument();
      expect(screen.queryByText("Person 0")).not.toBeInTheDocument();

      await user.type(field, "p0@");
      expect(emails()).toEqual(["p0@example.com"]);
      expect(screen.queryByText(note)).not.toBeInTheDocument();
    });

    it("does not say so when there are exactly 100", async () => {
      openPeople(crowd(100));
      await findField();

      expect(rows()).toHaveLength(100);
      expect(screen.queryByText(note)).not.toBeInTheDocument();
    });
  });
});

describe("Changing a role", () => {
  it("saves it at once, and is off until the answer is there", async () => {
    const changes = answerChangesLater();
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ann"), "Instructor");

    expect(axios.put).toHaveBeenCalledExactlyOnceWith(
      "http://api.test/api/user/u1/role",
      { role: "instructor" },
      { headers: { token: "saved-token" } }
    );
    expect(roleOf("Ann")).toBeDisabled();
    expect(roleOf("Ann")).toHaveDisplayValue("Instructor");
    expect(roleOf("Ivy")).toBeEnabled();

    await changes[0].answer("Ann is now an instructor");
    expect(await screen.findByText("Ann is now an instructor")).toBeInTheDocument();
    expect(roleOf("Ann")).toBeEnabled();
    expect(roleOf("Ann")).toHaveDisplayValue("Instructor");
  });

  it.each([
    ["the server says no", serverError(404, "No account with this id"), "No account with this id"],
    ["there is no answer", networkError(), /Cannot reach the server/],
  ])("goes back to the old role when %s", async (_, error, message) => {
    const changes = answerChangesLater();
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ivy"), "Student");
    await changes[0].fail(error);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(roleOf("Ivy")).toBeEnabled();
    expect(roleOf("Ivy")).toHaveDisplayValue("Instructor");
  });

  it("goes to the login page when the login has ended", async () => {
    const message = "Your session has expired. Please log in again.";
    axios.put.mockRejectedValue(serverError(401, message));
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ann"), "Instructor");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getAllByText(message)).toHaveLength(1);
  });

  it("works for two people at once, also when the first answer comes last", async () => {
    const changes = answerChangesLater();
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ann"), "Instructor");
    await user.selectOptions(roleOf("Ivy"), "Student");

    await changes[1].answer("Ivy is now a student");
    expect(roleOf("Ivy")).toBeEnabled();
    expect(roleOf("Ann")).toBeDisabled();

    await changes[0].answer("Ann is now an instructor");
    expect(roleOf("Ann")).toHaveDisplayValue("Instructor");
    expect(roleOf("Ivy")).toHaveDisplayValue("Student");
  });

  it("does not undo the change of one person when that of another fails", async () => {
    const changes = answerChangesLater();
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ann"), "Instructor");
    await user.selectOptions(roleOf("Ivy"), "Student");

    await changes[1].answer("Ivy is now a student");
    await changes[0].fail(serverError(500, "Database is down"));
    expect(roleOf("Ann")).toHaveDisplayValue("Student");
    expect(roleOf("Ivy")).toHaveDisplayValue("Student");
  });

  it("goes on while the admin looks for somebody else", async () => {
    const changes = answerChangesLater();
    const user = openPeople();
    const field = await findField();
    await user.selectOptions(roleOf("Ann"), "Instructor");

    await user.type(field, "ivy");
    expect(screen.queryByLabelText("Role of Ann")).not.toBeInTheDocument();
    await user.clear(field);
    expect(roleOf("Ann")).toBeDisabled();

    await changes[0].answer("Ann is now an instructor");
    expect(roleOf("Ann")).toBeEnabled();
    expect(roleOf("Ann")).toHaveDisplayValue("Instructor");
    expect(field).toHaveFocus();
  });

  describe("and the focus", () => {
    it.each([
      ["worked", (change) => change.answer("Ann is now an instructor")],
      ["failed", (change) => change.fail(networkError())],
    ])("stays on the select when it %s", async (_, finish) => {
      const changes = answerChangesLater();
      const user = openPeople();
      await findField();
      await user.selectOptions(roleOf("Ann"), "Instructor");
      loseFocus();

      await finish(changes[0]);
      expect(roleOf("Ann")).toHaveFocus();
    });

    it("stays on the last one of two", async () => {
      const changes = answerChangesLater();
      const user = openPeople();
      await findField();
      await user.selectOptions(roleOf("Ann"), "Instructor");
      await user.selectOptions(roleOf("Ivy"), "Student");
      loseFocus();

      await changes[0].answer("Ann is now an instructor");
      expect(roleOf("Ann")).not.toHaveFocus();
      await changes[1].answer("Ivy is now a student");
      expect(roleOf("Ivy")).toHaveFocus();
    });
  });
});

describe("Making somebody an admin", () => {
  async function chooseAdmin(changes) {
    const user = openPeople();
    await findField();
    await user.selectOptions(roleOf("Ann"), "Admin");
    expect(changes).toHaveLength(0);
    return { user, dialog: screen.getByRole("dialog", { name: "Make Ann an admin?" }) };
  }

  it("asks first, and then saves it", async () => {
    const changes = answerChangesLater();
    const { user, dialog } = await chooseAdmin(changes);
    expect(dialog).toHaveAccessibleDescription(
      "Admins can edit and delete every course, and change the role of everyone."
    );

    await user.click(within(dialog).getByRole("button", { name: "Make admin" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ url: "http://api.test/api/user/u1/role", body: { role: "admin" } });
    expect(roleOf("Ann")).toBeDisabled();
    loseFocus();

    await changes[0].answer("Ann is now an admin");
    expect(await screen.findByText("Ann is now an admin")).toBeInTheDocument();
    expect(roleOf("Ann")).toHaveDisplayValue("Admin");
    expect(roleOf("Ann")).toHaveFocus();
  });

  it.each([
    ["Cancel", (user) => user.click(screen.getByRole("button", { name: "Cancel" }))],
    ["Esc", (user) => user.keyboard("{Escape}")],
  ])("leaves the old role after %s, and can be asked again", async (_, leave) => {
    const changes = answerChangesLater();
    const { user } = await chooseAdmin(changes);
    await leave(user);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(roleOf("Ann")).toBeEnabled();
    expect(roleOf("Ann")).toHaveDisplayValue("Student");
    expect(changes).toHaveLength(0);

    await user.selectOptions(roleOf("Ann"), "Admin");
    expect(screen.getByRole("dialog", { name: "Make Ann an admin?" })).toBeInTheDocument();
  });

  it("also asks in StrictMode, which main.jsx uses and which runs effects twice", async () => {
    answerGet({ ...asUser(adam), "/api/course/all": { courses: [] }, "/api/user/all-user": everybody });
    window.history.pushState({}, "", "/people");
    render(
      <StrictMode>
        <UserContextProvider>
          <App />
        </UserContextProvider>
      </StrictMode>
    );
    await findField();
    await userEvent.selectOptions(roleOf("Ann"), "Admin");

    expect(screen.getByRole("dialog", { name: "Make Ann an admin?" })).toBeInTheDocument();
  });
});
