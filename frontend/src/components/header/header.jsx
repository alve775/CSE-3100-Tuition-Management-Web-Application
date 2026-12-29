import './header.css'
import { Link } from 'react-router-dom'
import { UserData } from '../context/UserContext.jsx'

const Header = () => {
  const { isAuth, loading } = UserData();

  return (
    <header>
        <div className="logo">E-learning</div>
        <div className="link">
          <Link to={"/"}>Home</Link>
          <Link to={"/courses"}>Courses</Link>
          <Link to={"/about"}>About</Link>
          {/* Wait for the login check, so the wrong link never flashes */}
          {!loading && (isAuth
            ? <Link to={"/account"}>Account</Link>
            : <Link to={"/login"}>Login</Link>
          )}
        </div>
    </header>
  )
}

export default Header
