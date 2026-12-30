import { Link } from "react-router-dom";
import "./about.css";
import BookCover from "../../components/book/BookCover.jsx";
import { cloths } from "../../components/book/cloths.js";
import { siteName } from "../../config.js";
import { usePageTitle } from "../../usePageTitle.js";

// The site itself as a book. It is not a course, so it does not need the course list
// and the page looks the same while the list loads or when that fails.
const siteBook = { title: siteName, category: "", cloth: cloths[0] };

const About = () => {
  usePageTitle("About");

  return (
    <div className="container about">
      <div className="about-text">
        <h1>About</h1>
        <p>
          {siteName} offers high quality online courses. They are here to help students learn
          and grow in the subjects they choose.
        </p>
        <p>
          The courses are taught by experienced teachers. Every course is made for effective
          learning, and for putting what you learn to practical use.
        </p>
        <Link to="/courses" className="btn">Browse courses</Link>
      </div>
      {/* Only a picture: the name on the cover is already in the text */}
      <div className="about-book" aria-hidden="true">
        <BookCover course={siteBook} titleAs="span" />
      </div>
    </div>
  );
};

export default About;
