import './header.css'
import { Link, NavLink } from 'react-router-dom'
import { siteName } from '../../config.js'
import { canTeach } from '../../roles.js'
import { UserData } from '../context/UserContext.jsx'

const Header = () => {
  const { user, isAuth, loading } = UserData();

  // A phone has no room for every link of a logged-in user. The account page has the ones
  // that are missing there, and the name of the site leads to the courses.
  return (
    <header className="site-header container">
      <Link to="/" className="site-name">{siteName}</Link>
      <nav aria-label="Main">
        <NavLink to="/courses" className={isAuth ? "not-on-small-phones" : undefined}>Courses</NavLink>
        {isAuth && <NavLink to="/my-courses">My courses</NavLink>}
        {isAuth && <NavLink to="/classes" className="not-on-phones">Classes</NavLink>}
        {canTeach(user) && <NavLink to="/teach" className="not-on-phones">Teach</NavLink>}
        {user?.role === "admin" && <NavLink to="/people" className="not-on-phones">People</NavLink>}
        <NavLink to="/about" className={isAuth ? "not-on-phones" : undefined}>About</NavLink>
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
