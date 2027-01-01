import { createContext, startTransition, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { api, getErrorMessage, whenLoginEnds } from "../../api.js";
import { server } from "../../config.js";
import { closeCurtains } from "../book/useCurtains.js";
import { cancelLessonSaves } from "../../pages/teach/lessonSaves.js";

const UserContext = createContext();

export const UserContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [btnLoading, setBtnLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [signedOutElsewhere, setSignedOutElsewhere] = useState(false);

  const isAuth = user !== null;

  // This does not change the page. App.jsx does, as soon as there is a user.
  async function loginUser(email, password) {
    setBtnLoading(true);
    try {
      const { data } = await axios.post(`${server}/api/user/login`, {
        email,
        password,
      });

      localStorage.setItem("token", data.token);
      closeCurtains();
      setSignedOutElsewhere(false);
      setUser(data.user);
      toast.success(data.message);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBtnLoading(false);
    }
  }

  async function registerUser(name, email, password, navigate) {
    setBtnLoading(true);
    try {
      const { data } = await axios.post(`${server}/api/user/register`, {
        name,
        email,
        password,
      });

      // The verify page sends this token back together with the emailed code
      localStorage.setItem("activationToken", data.activationToken);
      toast.success(data.message);
      const options = import.meta.env.MODE === "demo" ? { state: { demoCode: data.demoCode } } : undefined;
      navigate("/verify", options);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBtnLoading(false);
    }
  }

  // otp stays a string, because a number would lose a zero at the start
  async function verifyOtp(otp, navigate) {
    setBtnLoading(true);
    try {
      const { data } = await axios.post(`${server}/api/user/verify`, {
        otp,
        activationToken: localStorage.getItem("activationToken"),
      });

      localStorage.removeItem("activationToken");
      toast.success(data.message);
      navigate("/login");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBtnLoading(false);
    }
  }

  function logoutUser(navigate) {
    cancelLessonSaves();
    localStorage.removeItem("token");
    toast.success("Logged out");
    // React Router changes the page in a transition. In one too, the user is gone in the same
    // moment as the page. Otherwise the old page would first notice that nobody is logged in,
    // and the next person to log in here would be sent back to it.
    startTransition(() => setUser(null));
    navigate("/login");
  }

  // The server does not accept the token any more, for example because it is too old.
  function endLogin(error, token) {
    // True if the user logged out, or in again, while we were waiting for the reply.
    // The reply is then about an old token, so we ignore it.
    if (!token || localStorage.getItem("token") !== token) return;

    cancelLessonSaves();
    localStorage.removeItem("token");
    setUser(null);
    toast.error(getErrorMessage(error), { id: "login-ended" });
  }

  // Loads the user who belongs to the token saved by an earlier login.
  async function fetchUser() {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    // True if the user logged in or out while we were waiting. The reply is then about an old
    // token, so we ignore it. Also true after a 401: endLogin has already dealt with that.
    const tokenChanged = () => localStorage.getItem("token") !== token;

    try {
      const data = await api.get("/api/user/me");

      if (!tokenChanged()) {
        setUser(data.user);
      }
    } catch (error) {
      // The token may still be good, so keep it for the next try.
      // The id stops the same message from showing twice.
      if (!tokenChanged()) {
        toast.error(getErrorMessage(error), { id: "fetch-user" });
      }
    } finally {
      if (!tokenChanged() || !localStorage.getItem("token")) setLoading(false);
    }
  }

  useEffect(() => {
    whenLoginEnds(endLogin);
    fetchUser();

    // Another tab can replace the login while this tab still shows private pages.
    function syncLogin(event) {
      if (event.key !== "token" && event.key !== null) return;
      cancelLessonSaves();
      setSignedOutElsewhere(!localStorage.getItem("token"));
      setUser(null);
      setLoading(true);
      fetchUser();
    }
    window.addEventListener("storage", syncLogin);
    return () => window.removeEventListener("storage", syncLogin);
  }, []);

  return (
    <UserContext.Provider
      value={{
        user,
        isAuth,
        signedOutElsewhere,
        loading,
        btnLoading,
        loginUser,
        registerUser,
        verifyOtp,
        logoutUser,
        fetchUser,
      }}
    >
      {children}
      <Toaster
        toastOptions={{
          style: { background: "var(--paper)", color: "var(--ink)", borderRadius: 2 },
          success: { iconTheme: { primary: "#1c2a4a", secondary: "#fbfbf9" } },
        }}
      />
    </UserContext.Provider>
  );
};

UserContextProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const UserData = () => useContext(UserContext);
