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

// Bangla letters reach further up and down than Latin ones. Where a text is cut below its last
// line, they need a higher line.
export const hasTallLetters = (text) =>
  /(?=[\p{L}\p{M}])[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

// A name on the library card, in pixels. The line for it is 326 pixels long. The pen font only
// has Latin letters. Others come from another font, where the same size looks a lot larger.
export function nameSize(name) {
  const largest = hasTallLetters(name) ? 30 : 44;
  return Math.min(largest, Math.max(24, 326 / textWidth(name)));
}
