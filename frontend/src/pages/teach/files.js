// The files that the server accepts, see server/middlewares/multer.js. We check them here too,
// because nobody wants to upload for ten minutes and then hear that the type is wrong.

const MB = 1024 * 1024;

const typeByEnding = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};
const knownTypes = Object.values(typeByEnding);

const endingOf = (file) => file.name.split(".").pop().toLowerCase();

// Some computers do not tell the browser what type a file has. Then its ending says it.
const typeOf = (file) =>
  knownTypes.includes(file.type) ? file.type : typeByEnding[endingOf(file)] ?? "";

const sizeOf = (file) => `${Math.ceil(file.size / MB)} MB`;

// Both checks give back what is wrong with the file and what to do, or undefined if it is fine.

export function checkPicture(file) {
  if (!typeOf(file).startsWith("image/")) {
    return `${file.name} is not a jpg, png or webp picture. Choose another file.`;
  }
  if (file.size > 5 * MB) {
    return `${file.name} has ${sizeOf(file)}, and the limit is 5 MB. Choose a smaller picture.`;
  }
}

export function checkVideo(file) {
  if (endingOf(file) === "mov") {
    return `${file.name} is a .mov file, as iPhones make them. Save it as mp4 first, then choose the new file.`;
  }
  if (!typeOf(file).startsWith("video/")) {
    return `${file.name} is not an mp4 or webm video. Choose another file.`;
  }
  if (file.size > 500 * MB) {
    return `${file.name} has ${sizeOf(file)}, and the limit is 500 MB. Make the video smaller, or split it into two lessons.`;
  }
}

// Everything in a form, ready to send. Its file field has to be called "file".
export function readForm(form) {
  const body = new FormData(form);
  const [file] = form.elements.file.files;

  // When nothing is chosen, the browser puts an empty file here, which the server refuses.
  body.delete("file");
  // The server only looks at the type, so send the one that we found.
  if (file) body.set("file", new File([file], file.name, { type: typeOf(file) }));
  return body;
}
