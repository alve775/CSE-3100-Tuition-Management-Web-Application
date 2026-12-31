import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthPage from './AuthPage.jsx'
import { UserData } from '../../components/context/UserContext.jsx'

const Register = () => {
  const { registerUser, btnLoading } = UserData()
  const navigate = useNavigate()
  // Written on the library card at the end of the home page
  const { state } = useLocation()
  const [name, setName] = useState(state?.name ?? "")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const submitHandler = (e) => {
    e.preventDefault()
    registerUser(name, email, password, navigate)
  }

  return (
    <AuthPage title="Create account">
        <form className='form' onSubmit={submitHandler}>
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

            <button type='submit' className='btn' disabled={btnLoading}>
                {btnLoading ? "Please wait..." : "Create account"}
            </button>
        </form>
        <p>
            Already have an account? <Link to='/login'>Log in</Link>
        </p>
    </AuthPage>
  )
}

export default Register
