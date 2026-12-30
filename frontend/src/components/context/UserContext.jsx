import { createContext, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { server } from "../../config.js";

const UserContext = createContext();

// Turns a failed request into a message we can show to the user.
function getErrorMessage(error) {
  // The server replied with an error, for example "Wrong password"
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  // There was no reply at all
  if (error.code === "ERR_NETWORK") {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}

export const UserContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [btnLoading, setBtnLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const isAuth = user !== null;

  async function loginUser(email, password, navigate) {
    setBtnLoading(true);
    try {
      const { data } = await axios.post(`${server}/api/user/login`, {
        email,
        password,
      });

      localStorage.setItem("token", data.token);
      setUser(data.user);
      toast.success(data.message);
      navigate("/");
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
      navigate("/verify");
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
    localStorage.removeItem("token");
    setUser(null);
    toast.success("Logged out");
    navigate("/login");
  }

  // Loads the user who belongs to the token saved by an earlier login.
  async function fetchUser() {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    // True if the user logged in or out while we were waiting for the reply.
    // The reply is then about an old token, so we ignore it.
    const tokenChanged = () => localStorage.getItem("token") !== token;

    try {
      const { data } = await axios.get(`${server}/api/user/me`, {
        headers: { token },
      });

      if (!tokenChanged()) {
        setUser(data.user);
      }
    } catch (error) {
      if (tokenChanged()) return;

      const status = error.response?.status;
      if (status === 401 || status === 403) {
        // The server rejected the token, so it is no use any more
        localStorage.removeItem("token");
        setUser(null);
      } else {
        // The token may still be good, so keep it for the next try.
        // The id stops the same message from showing twice.
        toast.error(getErrorMessage(error), { id: "fetch-user" });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUser();
  }, []);

  return (
    <UserContext.Provider
      value={{
        user,
        isAuth,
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
        }}
      />
    </UserContext.Provider>
  );
};

UserContextProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const UserData = () => useContext(UserContext);
