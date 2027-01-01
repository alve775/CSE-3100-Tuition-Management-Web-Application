import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthPage from './AuthPage.jsx'
import { UserData } from '../../components/context/UserContext.jsx'

const Login = () => {
  const { loginUser, btnLoading } = UserData()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const submitHandler = (e) => {
    e.preventDefault()
    loginUser(email, password)
  }

  return (
    <AuthPage title="Log in">
        {import.meta.env.MODE === "demo" && (
          <div className="demo-accounts">
            <p>Local demo · Choose a sample account</p>
            {["Student", "Teacher", "Guardian", "Admin"].map((name) => (
              <button key={name} type="button" disabled={btnLoading}
                onClick={() => loginUser(name.toLowerCase() + "@example.test", "library-demo")}>
                {name}
              </button>
            ))}
          </div>
        )}
        <form className='form' onSubmit={submitHandler}>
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

            <button type='submit' className='btn' disabled={btnLoading}>
                {btnLoading ? "Please wait..." : "Log in"}
            </button>
        </form>
        <p><Link to="/recovery">Forgot your password?</Link></p>
        <p>
            New here? <Link to='/register'>Create account</Link>
        </p>
    </AuthPage>
  )
}

export default Login
