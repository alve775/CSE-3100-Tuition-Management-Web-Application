import "./account.css";
import { IoMdLogOut } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { UserData } from "../../components/context/UserContext.jsx";

// App.jsx only shows this page to logged-in users, so "user" is always set here.
const Account = () => {
  const { user, logoutUser } = UserData();
  const navigate = useNavigate();

  return (
    <div className="profile">
      <h2>My Profile</h2>
      <div className="profile-info">
        <p>
          <strong>Name - {user.name}</strong>
        </p>

        <p>
          <strong>Email - {user.email}</strong>
        </p>

        <button
          onClick={() => logoutUser(navigate)}
          className="common-btn"
          style={{ background: "red" }}
        >
          <IoMdLogOut />
          Logout
        </button>
      </div>
    </div>
  );
};

export default Account;
