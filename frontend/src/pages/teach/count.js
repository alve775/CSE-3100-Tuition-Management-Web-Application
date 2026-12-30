// count(1, "lesson") -> "1 lesson" and count(8, "lesson") -> "8 lessons"
export const count = (number, word) => (number === 1 ? `1 ${word}` : `${number} ${word}s`);
