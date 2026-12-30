import "./account.css";
import { Link, useNavigate } from "react-router-dom";
import Endpaper from "../auth/Endpaper.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";

// App.jsx only shows this page to logged-in users, so "user" is always set here.
const Account = () => {
  const { user, logoutUser } = UserData();
  const navigate = useNavigate();
  usePageTitle("Account");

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
                <dd>{user.email}</dd>
              </dl>
            </div>
          </>
        }
        right={
          <>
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
