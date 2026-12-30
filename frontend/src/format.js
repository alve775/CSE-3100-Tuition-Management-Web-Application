// The database stores plain numbers. These add the unit, in one place for the whole site.
// They give no text for a course without that number.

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
