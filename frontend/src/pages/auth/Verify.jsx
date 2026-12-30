import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthPage from './AuthPage.jsx'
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
    <AuthPage title="Confirm your email">
        {hasActivationToken ? (
            <>
                <p>We sent six digits to your email. Write them here.</p>
                <form className='form' onSubmit={submitHandler}>
                    <label htmlFor='otp'>Code</label>
                    <input
                        id='otp'
                        className='code-input'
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
                    <button type='submit' className='btn' disabled={btnLoading}>
                        {btnLoading ? "Please wait..." : "Confirm"}
                    </button>
                </form>
                <p>
                    No code, or is it too old?{" "}
                    <Link to='/register'>Create account</Link> again
                </p>
            </>
        ) : (
            <p>
                No account is waiting to be confirmed in this browser.{" "}
                <Link to='/register'>Create account</Link> first, and we will
                email you a code.
            </p>
        )}
        <p>
            Already confirmed? <Link to='/login'>Log in</Link>
        </p>
    </AuthPage>
  )
}

export default Verify
