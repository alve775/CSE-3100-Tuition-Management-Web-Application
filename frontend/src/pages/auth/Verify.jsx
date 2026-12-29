import { useState } from 'react'
import "./auth.css"
import { Link, useNavigate } from 'react-router-dom'
import { UserData } from '../../components/context/UserContext.jsx'

const Verify = () => {
  const { verifyOtp, btnLoading } = UserData()
  const navigate = useNavigate()
  const [otp, setOtp] = useState("")
  // Registering saves this token. It is read only once, when the page opens,
  // because verifyOtp removes it just before leaving this page.
  const [hasActivationToken] = useState(
    () => localStorage.getItem("activationToken") !== null
  )

  const submitHandler = (e) => {
    e.preventDefault()
    verifyOtp(otp, navigate)
  }

  return (
    <div className="auth-page">
        <div className="auth-form">
            <h2>Verify Account</h2>
            {hasActivationToken ? (
                <form onSubmit={submitHandler}>
                    <label htmlFor='otp'>Verification Code</label>
                    <input
                        id='otp'
                        type='text'
                        inputMode='numeric'
                        autoComplete='one-time-code'
                        pattern='[0-9]{6}'
                        maxLength={6}
                        title='Enter the 6-digit code from your email'
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        required
                    />
                    <button type='submit' className='common-btn' disabled={btnLoading}>
                        {btnLoading ? "Please wait..." : "Verify"}
                    </button>
                </form>
            ) : (
                <p>
                    There is no account waiting to be verified in this browser.
                    Please <Link to='/register'>register</Link> first and we will
                    email you a code.
                </p>
            )}
            {hasActivationToken && (
                <p>
                    Code expired or not received?{" "}
                    <Link to='/register'>Register again</Link>
                </p>
            )}
            <p>
                Go to <Link to='/login'>Login</Link> Page
            </p>
        </div>
    </div>
  )
}

export default Verify
