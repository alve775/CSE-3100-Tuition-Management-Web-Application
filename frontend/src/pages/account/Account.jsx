import "./account.css";
import { Link, useNavigate } from "react-router-dom";
import Endpaper from "../auth/Endpaper.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { canTeach, roleName } from "../../roles.js";
import { usePageTitle } from "../../usePageTitle.js";

// App.jsx only shows this page to logged-in users, so "user" is always set here.
const Account = () => {
  const { user, logoutUser } = UserData();
  const navigate = useNavigate();
  usePageTitle("Account");
  const [mailbox, domain] = user.email.split("@");

  // On a phone this is the only way to Teach and People, because the header has no room.
  const contents = [
    { to: "/my-courses", name: "My courses", about: "Go on where you stopped" },
    { to: "/passport", name: "Reading passport", about: "View your stamps and certificates" },
    { to: "/classes", name: "Classes", about: "Schedule, attendance and family access" },
    canTeach(user) && { to: "/teach", name: "Teach", about: "Add courses and lesson videos" },
    user.role === "admin" && { to: "/people", name: "People", about: "Choose who can teach" },
    { to: "/recovery", name: "Recovery code", about: "Prepare for a forgotten password" },
  ].filter(Boolean);

  return (
    <div className="container account-page">
      <OpenBook
        left={
          <>
            <Endpaper />
            {/* The label with the owner's name that readers glue inside a cover */}
            <div className="bookplate">
              <h1>Account</h1>
              <dl>
                <dt>This library card belongs to</dt>
                <dd className="bookplate-name">{user.name}</dd>
                <dt>Email</dt>
                {/* <wbr> lets a long address continue on a new line after the @ */}
                <dd>{mailbox}@<wbr />{domain}</dd>
                <dt>Role</dt>
                <dd>{roleName(user.role)}</dd>
              </dl>
            </div>
          </>
        }
        right={
          <>
            <ul className="account-contents">
              {contents.map(({ to, name, about }) => (
                <li key={to}>
                  <Link to={to} aria-label={name} aria-describedby={`about-${to.slice(1)}`}>
                    <span>{name}</span>
                    <p id={`about-${to.slice(1)}`}>{about}</p>
                  </Link>
                </li>
              ))}
            </ul>
            <h2>Back to the shelf</h2>
            <p>Pick a course, or log out if other people use this device.</p>
            <div className="account-actions">
              <Link to="/courses" className="btn">Browse courses</Link>
              <button type="button" className="btn btn-plain" onClick={() => logoutUser(navigate)}>
                Log out
              </button>
            </div>
          </>
        }
      />
    </div>
  );
};

export default Account;
