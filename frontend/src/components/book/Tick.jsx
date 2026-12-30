import "./book.css";

// The mark a reader makes in a book with a pen: it starts thick and ends thin.
// It is hidden from screen readers, so say "done" in words next to it.
const Tick = () => (
  <svg className="tick" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M1.2 8.7C2.9 8.6 4 9.7 5.1 11.6 7.3 7.2 10.6 3.4 15 1 11.4 4.8 8.3 9.2 6.2 14.2 5.8 15 4.9 15 4.6 14.2 3.7 11.9 2.7 10.2 1.2 8.7Z" />
  </svg>
);

export default Tick;
