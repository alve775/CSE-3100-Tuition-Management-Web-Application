import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "@fontsource-variable/albert-sans"
import "@fontsource/libre-caslon-display"
import "@fontsource/libre-caslon-text"
import "@fontsource/la-belle-aurore"
// Keep this above App.jsx. App.jsx loads the CSS of every page, and when two rules are
// equally specific the later one wins. So this way a page can change a shared style.
import "./App.css"
import App from './App.jsx'
import { UserContextProvider } from './components/context/UserContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UserContextProvider>
      <App />
    </UserContextProvider>
  </StrictMode>
)
