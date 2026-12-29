import { screen } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { openApp, serverError } from "./helpers.jsx";

const algebra = {
  _id: "c1",
  title: "Algebra",
  description: "Solve equations",
  category: "Maths",
  createdBy: "Teacher A",
  duration: 12,
  price: 500,
  image: "uploads/algebra.png",
};
const freePhysics = { ...algebra, _id: "c2", title: "Physics", price: 0, image: "" };

describe("Courses", () => {
  it("shows every course from the server", async () => {
    axios.get.mockResolvedValue({ data: { courses: [algebra, freePhysics] } });
    openApp("/courses");

    expect(await screen.findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(screen.getByText("500")).toBeInTheDocument();
    // Zero is a real price, so it must not be left out.
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith("http://api.test/api/course/all");
  });

  it("says so when there are no courses", async () => {
    axios.get.mockResolvedValue({ data: { courses: [] } });
    openApp("/courses");

    expect(await screen.findByText(/no courses yet/i)).toBeInTheDocument();
  });

  it("shows an error, and Try again loads the courses", async () => {
    axios.get.mockRejectedValue(serverError(500, "Database is down"));
    const user = openApp("/courses");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");

    axios.get.mockResolvedValue({ data: { courses: [algebra] } });
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
