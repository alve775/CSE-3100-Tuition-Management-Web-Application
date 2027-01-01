import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom'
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
import NotLoaded from './pages/notLoaded/NotLoaded.jsx'
import WrongRole from './pages/wrongRole/WrongRole.jsx'
import { UserData } from './components/context/UserContext.jsx'
import { CoursesProvider } from './components/context/CoursesContext.jsx'
import { MyCoursesProvider } from './components/context/MyCoursesContext.jsx'
import ScrollToTop from './components/ScrollToTop.jsx'
import { canTeach } from './roles.js'

// These pages are separate files, which the browser downloads when somebody opens them.
// So a visitor does not wait for pages that only teachers can use. If a download fails,
// only that page is missing. Without the catch, the whole site would turn blank.
const lazyPage = (download) => lazy(() => download().catch(() => ({ default: NotLoaded })));

const MyCourses = lazyPage(() => import('./pages/myCourses/MyCourses.jsx'))
const Lesson = lazyPage(() => import('./pages/lesson/Lesson.jsx'))
const Teach = lazyPage(() => import('./pages/teach/Teach.jsx'))
const NewCourse = lazyPage(() => import('./pages/teach/NewCourse.jsx'))
const EditCourse = lazyPage(() => import('./pages/teach/EditCourse.jsx'))
const People = lazyPage(() => import('./pages/people/People.jsx'))
const Recovery = lazyPage(() => import('./pages/auth/Recovery.jsx'))
const Passport = lazyPage(() => import('./pages/records/Passport.jsx'))
const Certificate = lazyPage(() => import('./pages/records/Certificate.jsx'))
const Analytics = lazyPage(() => import('./pages/records/Analytics.jsx'))
const Work = lazyPage(() => import('./pages/work/Work.jsx'))
const Discussion = lazyPage(() => import('./pages/work/Discussion.jsx'))
const Classes = lazyPage(() => import('./pages/classes/Classes.jsx'))

// Goes to the login page, which gets the address of this page to come back to.
// It travels in the "state" of the browser history, which only this site can write. In the
// URL, a stranger could make a login link that leads to somewhere else.
const ToLogin = () => {
  const { pathname, search } = useLocation();
  const { signedOutElsewhere } = UserData();
  // A different person may log in on this device after an explicit logout.
  if (signedOutElsewhere) return <Navigate to="/login" replace />;
  return <Navigate to="/login" state={{ from: pathname + search }} replace />;
};

// Goes to the page that somebody wanted before logging in, or home.
const FromLogin = () => {
  const { state } = useLocation();
  return <Navigate to={state?.from ?? "/"} replace />;
};

const App = () => {
  const { user, isAuth, loading } = UserData();

  // While the login check is running we do not know yet if the user is logged in,
  // so these functions wait for it instead of redirecting too early.
  const loadingMessage = <p className="page-message" role="status">Loading...</p>;

  const onlyLoggedIn = (page) => {
    if (loading) return loadingMessage;
    return isAuth ? page : <ToLogin />;
  };

  const onlyLoggedOut = (page) => {
    if (loading) return loadingMessage;
    return isAuth ? <FromLogin /> : page;
  };

  const onlyTeachers = (page) =>
    onlyLoggedIn(canTeach(user) ? page : <WrongRole title="This page is for instructors" />);

  const onlyAdmins = (page) =>
    onlyLoggedIn(user?.role === "admin" ? page : <WrongRole title="This page is for admins" />);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <CoursesProvider>
        <MyCoursesProvider>
          <Header />
          <main>
            <Suspense fallback={loadingMessage}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/courses" element={<Courses />} />
                <Route path="/courses/:id" element={<Course />} />
                <Route path="/courses/:id/lessons/:lessonId" element={onlyLoggedIn(<Lesson />)} />
                <Route path="/courses/:id/work" element={onlyLoggedIn(<Work />)} />
                <Route path="/courses/:id/lessons/:lessonId/discussion" element={onlyLoggedIn(<Discussion />)} />
                <Route path="/my-courses" element={onlyLoggedIn(<MyCourses />)} />
                <Route path="/passport" element={onlyLoggedIn(<Passport />)} />
                <Route path="/classes" element={onlyLoggedIn(<Classes />)} />
                <Route path="/certificates/:code?" element={<Certificate />} />
                <Route path="/teach/:id/analytics" element={onlyTeachers(<Analytics />)} />
                <Route path="/teach" element={onlyTeachers(<Teach />)} />
                <Route path="/teach/new" element={onlyTeachers(<NewCourse />)} />
                <Route path="/teach/:id" element={onlyTeachers(<EditCourse />)} />
                <Route path="/people" element={onlyAdmins(<People />)} />
                <Route path="/account" element={onlyLoggedIn(<Account />)} />
                <Route path="/recovery" element={loading ? loadingMessage : <Recovery key={user?._id ?? "guest"} />} />
                <Route path="/login" element={onlyLoggedOut(<Login />)} />
                <Route path="/register" element={onlyLoggedOut(<Register />)} />
                <Route path="/verify" element={<Verify />} />
                {/* "*" matches every URL that no route above matches */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
        </MyCoursesProvider>
      </CoursesProvider>
    </BrowserRouter>
  )
}

export default App
