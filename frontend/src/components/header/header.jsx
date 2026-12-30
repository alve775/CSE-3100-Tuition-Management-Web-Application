import './header.css'
import { Link, NavLink } from 'react-router-dom'
import { siteName } from '../../config.js'
import { UserData } from '../context/UserContext.jsx'

const Header = () => {
  const { isAuth, loading } = UserData();

  return (
    <header className="site-header container">
      <Link to="/" className="site-name">{siteName}</Link>
      <nav aria-label="Main">
        <NavLink to="/courses">Courses</NavLink>
        <NavLink to="/about">About</NavLink>
        {/* Wait for the login check, so the wrong link never flashes */}
        {!loading && (isAuth
          ? <NavLink to="/account">Account</NavLink>
          : <NavLink to="/login">Log in</NavLink>
        )}
      </nav>
    </header>
  )
}

export default Header
