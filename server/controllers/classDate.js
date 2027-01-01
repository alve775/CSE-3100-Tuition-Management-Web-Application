// The timetable and ledger use Bangladesh calendar days, regardless of the server's time zone.
const dayFormat = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Dhaka",
});

export const classDate = (date = new Date()) => dayFormat.format(date);
