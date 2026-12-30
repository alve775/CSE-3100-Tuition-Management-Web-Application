// Works out how large a title can be, so that it fits on a book.
// Sizes are only estimated from the letters, which is good enough and needs no font.

// About how wide a text is, compared to its font size. Capitals are a lot wider.
const textWidth = (text) =>
  [...text].reduce((width, letter) => width + (/\p{Lu}/u.test(letter) ? 0.7 : 0.47), 0);

// On a spine. Long titles get smaller letters. If that is not enough, they are cut after a word.
export function fitSpineTitle(title, { width, height }) {
  const room = height * 0.66;
  const largest = Math.min(width * 0.46, 32);
  const smallest = largest * 0.62;

  const size = Math.min(largest, room / textWidth(title));
  if (size >= smallest) return { text: title, size };

  let text = title;
  while (textWidth(`${text}…`) * smallest > room) {
    // Take away the last word, or the last letter when only one word is left.
    text = /\s/.test(text) ? text.replace(/\s+\S*$/, "") : [...text].slice(0, -1).join("");
  }
  return { text: `${text}…`, size: smallest };
}

// On a cover, where the title can have several lines. In percent of the width of the cover.
export function coverTitleSize(title) {
  const room = 82; // the width of the text in book.css
  const byLength = title.length <= 24 ? 12 : title.length <= 45 ? 9.5 : 7.5;
  const longestWord = Math.max(...title.split(/\s+/).map(textWidth));
  return Math.max(5, Math.min(byLength, room / longestWord));
}
