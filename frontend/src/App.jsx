import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import Home from './pages/home/home.jsx'
import Header from './components/header/header.jsx'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import Verify from './pages/auth/Verify.jsx'
import Footer from './components/footer/Footer.jsx'
import About from './pages/about/About.jsx'
import Account from './pages/account/Account.jsx'
import Courses from './pages/courses/Courses.jsx'
import Course from './pages/course/Course.jsx'
import NotFound from './pages/notFound/NotFound.jsx'
import { UserData } from './components/context/UserContext.jsx'
import { CoursesProvider } from './components/context/CoursesContext.jsx'
import ScrollToTop from './components/ScrollToTop.jsx'

const App = () => {
  const { isAuth, loading } = UserData();

  // While the login check is running we do not know yet if the user is logged in,
  // so both functions wait for it instead of redirecting too early.
  const loadingMessage = <p className="page-message" role="status">Loading...</p>;

  const onlyLoggedIn = (page) => {
    if (loading) return loadingMessage;
    return isAuth ? page : <Navigate to="/login" replace />;
  };

  const onlyLoggedOut = (page) => {
    if (loading) return loadingMessage;
    return isAuth ? <Navigate to="/" replace /> : page;
  };

  return (
    <BrowserRouter>
      <ScrollToTop />
      <CoursesProvider>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:id" element={<Course />} />
            <Route path="/account" element={onlyLoggedIn(<Account />)} />
            <Route path="/login" element={onlyLoggedOut(<Login />)} />
            <Route path="/register" element={onlyLoggedOut(<Register />)} />
            <Route path="/verify" element={<Verify />} />
            {/* "*" matches every URL that no route above matches */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </CoursesProvider>
    </BrowserRouter>
  )
}

export default App
