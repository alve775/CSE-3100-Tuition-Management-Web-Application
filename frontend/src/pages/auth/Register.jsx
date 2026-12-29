import { useState } from 'react'
import "./auth.css"
import { Link, useNavigate } from 'react-router-dom'
import { UserData } from '../../components/context/UserContext.jsx'

const Register = () => {
  const { registerUser, btnLoading } = UserData()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const submitHandler = (e) => {
    e.preventDefault()
    registerUser(name, email, password, navigate)
  }

  return (
    <div className="auth-page">
        <div className="auth-form">
            <h2>Register</h2>
            <form onSubmit={submitHandler}>
                <label htmlFor='name'>Name</label>
                <input
                    id='name'
                    type='text'
                    autoComplete='name'
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                />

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
                    autoComplete='new-password'
                    minLength={8}
                    aria-describedby='password-hint'
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
                <p id='password-hint' className='form-hint'>Use at least 8 characters</p>

                <button type='submit' className='common-btn' disabled={btnLoading}>
                    {btnLoading ? "Please wait..." : "Register"}
                </button>
            </form>
            <p>
                Have an account? <Link to='/login'>Login</Link>
            </p>
        </div>
    </div>
  )
}

export default Register
