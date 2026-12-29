import { useState } from 'react'
import "./auth.css"
import { Link, useNavigate } from 'react-router-dom'
import { UserData } from '../../components/context/UserContext.jsx'

const Login = () => {
  const { loginUser, btnLoading } = UserData()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const submitHandler = (e) => {
    e.preventDefault()
    loginUser(email, password, navigate)
  }

  return (
    <div className="auth-page">
        <div className="auth-form">
            <h2>Login</h2>
            <form onSubmit={submitHandler}>
                <label htmlFor='email'>Email</label>
                <input
                    id='email'
                    type='email'
                    autoComplete='email'
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                />

                <label htmlFor='password'>Password</label>
                <input
                    id='password'
                    type='password'
                    autoComplete='current-password'
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />

                <button type='submit' className='common-btn' disabled={btnLoading}>
                    {btnLoading ? "Please wait..." : "Login"}
                </button>
            </form>
            <p>
                Don&apos;t have an account? <Link to='/register'>Register</Link>
            </p>
        </div>
    </div>
  )
}

export default Login
