const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Formats a canonical YYYY-MM-DD calendar date without timezone drift -> "12 Jan 2027"
export function formatIsoDate(value) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIndex];
  if (!month) return value;
  return `${day} ${month} ${year}`;
}

// Formats YYYY-MM -> "Jan 2027"
export function formatBillingMonth(value) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return value;
  return `${month} ${match[1]}`;
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime && !endTime) return "";
  if (!endTime) return startTime;
  return `${startTime} – ${endTime}`;
}

export function currentMonthIso(todayIso) {
  if (typeof todayIso === "string" && /^\d{4}-\d{2}/.test(todayIso)) {
    return todayIso.slice(0, 7);
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function defaultDateIso(todayIso) {
  if (typeof todayIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)) {
    return todayIso;
  }
  return new Date().toISOString().slice(0, 10);
}

// Groups chronologically sorted sessions by YYYY-MM-DD date.
export function groupSessionsByDate(sessions) {
  const groups = [];
  const byDate = new Map();
  for (const session of sessions) {
    let group = byDate.get(session.date);
    if (!group) {
      group = { date: session.date, sessions: [] };
      byDate.set(session.date, group);
      groups.push(group);
    }
    group.sessions.push(session);
  }
  return groups;
}

const ATTENDANCE_LABELS = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
};

export function attendanceLabel(status) {
  return ATTENDANCE_LABELS[status] ?? "Not marked";
}

const FEE_STATUS_LABELS = {
  unpaid: "Unpaid",
  partial: "Partial",
  paid: "Paid",
  waived: "Waived",
};

export function feeStatusLabel(status) {
  return FEE_STATUS_LABELS[status] ?? status ?? "";
}

const SESSION_STATUS_LABELS = {
  scheduled: "Scheduled",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function sessionStatusLabel(status) {
  return SESSION_STATUS_LABELS[status] ?? status ?? "";
}

export function countLabel(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}
