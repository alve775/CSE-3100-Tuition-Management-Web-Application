import green from "../../assets/books/cover-green.webp";
import moss from "../../assets/books/cover-moss.webp";
import navy from "../../assets/books/cover-navy.webp";
import ox from "../../assets/books/cover-ox.webp";
import plum from "../../assets/books/cover-plum.webp";
import sand from "../../assets/books/cover-sand.webp";
import slate from "../../assets/books/cover-slate.webp";

// The cloths a book can be bound in: the picture of the cover, and the same colour for CSS.
// The first course gets the first cloth, and so on. The books in shelf.webp have
// these colours in the same order, so do not change the order here.
export const cloths = [
  { cover: green, color: "#0f3a2f" },
  { cover: ox, color: "#561a24" },
  { cover: navy, color: "#1c2a4a" },
  { cover: plum, color: "#41243f" },
  { cover: slate, color: "#2f3d43" },
  { cover: sand, color: "#5a431c" },
  { cover: moss, color: "#454a28" },
];

export const clothFor = (index) => cloths[index % cloths.length];
