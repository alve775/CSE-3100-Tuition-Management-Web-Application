// The roles an account can have: the value in the database, and the name people read.
export const roles = [
  { value: "user", name: "Student" },
  { value: "instructor", name: "Instructor" },
  { value: "admin", name: "Admin" },
];

export const roleName = (role) => roles.find(({ value }) => value === role)?.name ?? "Student";

// These two only decide what the site shows. The server checks every request again,
// because anybody can change the code that runs in their own browser.
// "user" is null for a visitor.

// May this user add courses?
export const canTeach = (user) => user?.role === "instructor" || user?.role === "admin";

// May this user change this course? Older courses have no owner, so only admins can.
export const canEdit = (user, course) =>
  user?.role === "admin" || (user?.role === "instructor" && course.owner === user._id);
