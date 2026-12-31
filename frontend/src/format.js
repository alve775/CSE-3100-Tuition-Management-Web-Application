// The database stores plain numbers. These add the unit, in one place for the whole site.
// They give no text if there is no number.

// 4500 -> "৳ 4,500" and 1250.5 -> "৳ 1,250.50"
export function formatPrice(price) {
  if (price == null) return "";
  if (price === 0) return "Free";
  const decimals = Number.isInteger(price) ? 0 : 2;
  return `৳ ${price.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

// 12 -> "12 weeks"
export function formatDuration(weeks) {
  if (weeks == null) return "";
  const rounded = Math.round(weeks * 10) / 10;
  return rounded === 1 ? "1 week" : `${rounded} weeks`;
}

// 754 -> "12:34" and 3725 -> "1:02:05". The server sends whole seconds.
export function formatVideoLength(seconds) {
  if (seconds == null) return "";
  const twoDigits = (number) => String(number).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const start = hours > 0 ? `${hours}:${twoDigits(minutes)}` : minutes;
  return `${start}:${twoDigits(seconds % 60)}`;
}

// "2026-12-30T09:15:00.000Z" -> "30 Dec 2026"
// The month is American, because the British one writes "Sept" with four letters.
export function formatDate(date) {
  if (!date) return "";
  const day = new Date(date);
  const month = day.toLocaleDateString("en-US", { month: "short" });
  return `${day.getDate()} ${month} ${day.getFullYear()}`;
}
