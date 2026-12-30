// Address of the API. Set VITE_SERVER_URL in frontend/.env to use another one.
export const server = import.meta.env.VITE_SERVER_URL || "http://localhost:5001";

// The name in the header, the footer and the browser tab.
// index.html has it once more, for the moment before React starts.
export const siteName = "Tuition";
