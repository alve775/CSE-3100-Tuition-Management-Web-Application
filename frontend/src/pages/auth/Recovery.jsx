import { useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api.js";
import { UserData } from "../../components/context/UserContext.jsx";
import AuthPage from "./AuthPage.jsx";

// Opening this page from Account creates a backup. Logged-out visitors redeem it.
const Recovery = () => {
  const { isAuth } = UserData();
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      setResult(await api.post(isAuth ? "/api/user/recovery-code" : "/api/user/reset-password", fields));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title={isAuth ? "Recovery code" : "Reset password"}>
      {result ? (
        result.code ? (
          <>
            <p>Save this one-time code somewhere private. You won’t see it here again.</p>
            <p className="recovery-code"><code>{result.code}</code></p>
          </>
        ) : <p role="status">{result.message}</p>
      ) : (
        <>
          <p>{isAuth
            ? "Save a code to reset your password without email. Creating a code replaces your previous one."
            : "Enter the code you saved from Account. Resetting your password signs you out on all devices."}</p>
          <form className="form" onSubmit={submit}>
            {!isAuth && (
              <>
                <label htmlFor="email">Email</label>
                <input id="email" name="email" type="email" autoComplete="email" required />
                <label htmlFor="code">Recovery code</label>
                <input id="code" name="code" autoComplete="off" maxLength={64} required />
              </>
            )}
            <label htmlFor="password">{isAuth ? "Current password" : "New password"}</label>
            <input id="password" name="password" type="password" required minLength={isAuth ? 1 : 8}
              autoComplete={isAuth ? "current-password" : "new-password"} />
            {!isAuth && <p className="form-hint">Use at least 8 characters</p>}
            {error && <p role="alert" className="form-error">{error}</p>}
            <button className="btn" disabled={busy}>
              {busy ? "Please wait..." : isAuth ? "Create recovery code" : "Reset password"}
            </button>
          </form>
        </>
      )}
      <p>{isAuth ? <Link to="/account">Back to account</Link> : <Link to="/login">Log in</Link>}</p>
    </AuthPage>
  );
};

export default Recovery;
