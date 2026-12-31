import { useId, useState } from "react";
import PropTypes from "prop-types";
import { Link, useNavigate } from "react-router-dom";
import "./libraryCard.css";
import { nameSize } from "../../components/book/fitTitle.js";
import OpenBook from "../../components/book/OpenBook.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { siteName } from "../../config.js";
import { formatDate } from "../../format.js";
import Endpaper from "../auth/Endpaper.jsx";

// What the card is good for, for each role
const uses = {
  user: "It opens the curtains on your shelf, and it remembers the lesson where you stopped.",
  instructor: "It opens the curtains on the courses you teach.",
  admin: "It opens the curtains on the whole library.",
};

const styleFor = (name) => ({ "--name-size": nameSize(name) });

// A date from a rubber stamp. The filter leaves small holes in it, where the ink did not take.
const Stamp = ({ children }) => {
  const id = useId();

  return (
    <>
      <svg className="card-ink" aria-hidden="true">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.05" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </svg>
      <span className="card-stamp" style={{ filter: `url("#${id}")` }}>{children}</span>
    </>
  );
};

Stamp.propTypes = { children: PropTypes.node.isRequired };

// The card in the pocket that is glued inside the back cover
const CardInPocket = ({ children }) => (
  <>
    <Endpaper />
    <div className="card-and-pocket">
      <div className="library-card">
        <p className="card-head"><strong>Library card</strong> {siteName}</p>
        {children}
      </div>
      <div className="card-pocket" aria-hidden="true">
        <svg viewBox="0 0 430 222" preserveAspectRatio="none">
          <path d="M0 0H138C150 0 152 34 215 34S280 0 292 0H430V216Q430 222 424 222H6Q0 222 0 216Z" />
          <path d="M10 10H131C143 12 148 44 215 44S287 12 299 10H420V212H10Z" />
        </svg>
        <p><strong>{siteName}</strong> Every student has a shelf here.</p>
      </div>
    </div>
  </>
);

CardInPocket.propTypes = { children: PropTypes.node.isRequired };

// A visitor writes a name on the card. The sign-up form starts with it.
const BlankCard = () => {
  const navigate = useNavigate();
  const id = useId();
  const [name, setName] = useState("");

  const createAccount = (event) => {
    event.preventDefault();
    navigate("/register", { state: { name: name.trim() } });
  };

  return (
    <form onSubmit={createAccount}>
      <OpenBook
        still
        left={
          <>
            <h2>Write your name on the card.</h2>
            <p>
              It is your library card. It opens the curtains on your own shelf, and it remembers the
              lesson where you stopped.
            </p>
            <div className="card-actions">
              <button type="submit" className="btn">Create account</button>
              <Link to="/login">Log in</Link>
            </div>
          </>
        }
        right={
          <CardInPocket>
            <label htmlFor={id}>Name</label>
            <input
              id={id}
              className="card-name"
              style={styleFor(name)}
              placeholder="Your name"
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {/* Only a picture of what the card will say */}
            <div className="card-since" aria-hidden="true">
              <span>Member since</span>
              {name.trim() && <Stamp>{formatDate(new Date())}</Stamp>}
            </div>
          </CardInPocket>
        }
      />
    </form>
  );
};

const OwnCard = ({ user }) => (
  <OpenBook
    still
    left={
      <>
        <h2>Your library card.</h2>
        <p>{uses[user.role] ?? uses.user}</p>
        <div className="card-actions">
          <Link to="/account" className="btn">Account</Link>
        </div>
      </>
    }
    right={
      <CardInPocket>
        <dl>
          <dt>Name</dt>
          <dd className="card-name" style={styleFor(user.name)}>{user.name}</dd>
          {user.createdAt && (
            <div className="card-since">
              <dt>Member since</dt>
              <dd><Stamp>{formatDate(user.createdAt)}</Stamp></dd>
            </div>
          )}
        </dl>
      </CardInPocket>
    }
  />
);

OwnCard.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string.isRequired,
    role: PropTypes.string.isRequired,
    createdAt: PropTypes.string,
  }).isRequired,
};

// The end of the home page: the inside of the back cover of a book, with the library card.
const LibraryCard = () => {
  const { user } = UserData();

  return (
    <section className="container card-section">
      {user ? <OwnCard user={user} /> : <BlankCard />}
    </section>
  );
};

export default LibraryCard;
