import navy from "../../assets/books/cover-navy.webp";
import ox from "../../assets/books/cover-ox.webp";
import plum from "../../assets/books/cover-plum.webp";
import sand from "../../assets/books/cover-sand.webp";
import slate from "../../assets/books/cover-slate.webp";

// The cloths a book can be bound in: the picture of the cover, and the same colour for CSS.
// The spine and cover share the same colour, including on a personal shelf.
export const cloths = [
  { cover: navy, color: "#1c2a4a" },
  { cover: ox, color: "#561a24" },
  { cover: plum, color: "#41243f" },
  { cover: slate, color: "#2f3d43" },
  { cover: sand, color: "#5a431c" },
];

export const clothFor = (index) => cloths[index % cloths.length];
