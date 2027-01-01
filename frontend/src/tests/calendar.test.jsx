import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import ClassCalendar from "../pages/classes/ClassCalendar.jsx";

it("jumps from leap day to its sessions and switches between months with classes", async () => {
  const user = userEvent.setup();
  render(<>
    <ClassCalendar days={[
      { date: "2028-02-29", sessions: [{}, {}] },
      { date: "2028-04-03", sessions: [{}] },
    ]} />
    <h3 tabIndex={-1} id="sessions-2028-02-29">Classes on Tuesday</h3>
  </>);
  await user.click(screen.getByText("Monthly calendar"));
  const month = screen.getByLabelText("Month with classes");
  await user.selectOptions(month, "2028-02");
  await user.click(screen.getByRole("button", { name: "29 Feb 2028, 2 sessions" }));
  expect(screen.getByRole("heading")).toHaveFocus();
  await user.selectOptions(month, "2028-04");
  expect(screen.getByRole("button", { name: "3 Apr 2028, 1 session" })).toBeVisible();
  expect(screen.queryByText("31")).toBeNull();
});
