// Where the books stand in shelf.webp, in the order in which courses fill them.
// The numbers come from the 3D scene that the picture was made with, so they are
// not meant to be changed by hand.
//
// width and height are the size of the spine. matrix is an SVG transform that puts the
// top left corner of the spine at 0,0, so that we can draw as if every book stood
// straight and flat in front of us.
export const slots = [
  { width: 100, height: 524, matrix: "1.0912 0 -0.0001 1.0865 804.36 210.32" },
  { width: 84, height: 480, matrix: "1.0906 0 -0.0015 1.0859 916.04 258.43" },
  { width: 112, height: 544, matrix: "1.1431 0 -0.003 1.138 1020.39 178.42" },
  { width: 76, height: 460, matrix: "1.0903 0 -0.0044 1.0856 1134.93 280.28" },
  { width: 92, height: 510, matrix: "1.091 0 -0.0055 1.0863 1220.69 225.64" },
  { width: 80, height: 476, matrix: "1.0905 0 -0.0068 1.0858 1323.44 262.8" },
  // The leaning book at the front of the row
  { width: 72, height: 450, matrix: "1.0745 0.1847 -0.1826 1.0701 737.9 284.99" },
  { width: 100, height: 532, matrix: "1.0913 0 -0.008 1.0866 1413.75 201.57" },
  { width: 76, height: 468, matrix: "1.0904 0 -0.0095 1.0857 1524.89 271.54" },
];
