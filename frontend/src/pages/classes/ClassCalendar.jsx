import { useState } from "react";
import PropTypes from "prop-types";
import { currentMonthIso, formatBillingMonth, formatIsoDate } from "./classesFormat.js";
import "./calendar.css";

// Class dates are local calendar days. Constructing a Date from "YYYY-MM-DD"
// would move midnight to the preceding day in some time zones.
export default function ClassCalendar({ days }) {
  const months = [...new Set(days.map(day => day.date.slice(0, 7)))].sort();
  const [choice, setChoice] = useState("");
  const month = months.includes(choice) ? choice :
    months.find(value => value >= currentMonthIso()) ?? months.at(-1);
  const [year, number] = month.split("-").map(Number);
  const start = new Date(year, number - 1, 1).getDay();
  const length = new Date(year, number, 0).getDate();
  const counts = new Map(days.map(day => [day.date, day.sessions.length]));
  return (
    <details className="class-calendar">
      <summary>Monthly calendar</summary>
      <select aria-label="Month with classes" value={month} onChange={e => setChoice(e.target.value)}>
        {months.map(value => <option key={value} value={value}>{formatBillingMonth(value)}</option>)}
      </select>
      <div className="calendar-grid">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(label =>
          <span key={label} aria-hidden="true">{label}</span>
        )}
        {Array.from({ length }, (_, index) => {
          const day = index + 1;
          const date = month + "-" + String(day).padStart(2, "0");
          const count = counts.get(date);
          const style = day === 1 ? { gridColumnStart: start + 1 } : undefined;
          return count ? (
            <button key={date} style={style} type="button"
              aria-label={`${formatIsoDate(date)}, ${count} ${count === 1 ? "session" : "sessions"}`}
              onClick={() => document.getElementById("sessions-" + date)?.focus()}>
              {day}
            </button>
          ) : <span key={date} style={style}>{day}</span>;
        })}
      </div>
      <p>Choose a highlighted day to jump to its sessions.</p>
    </details>
  );
}

ClassCalendar.propTypes = {
  days: PropTypes.arrayOf(PropTypes.shape({
    date: PropTypes.string.isRequired, sessions: PropTypes.array.isRequired,
  })).isRequired,
};
