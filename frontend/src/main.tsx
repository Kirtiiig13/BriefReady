import { Suspense, lazy, StrictMode, useState, useEffect, useCallback, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Route, Routes, useLocation, Link } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { CheckCircle2 } from 'lucide-react'
import { Theme, Toast } from './components/UI'
import Review from './scope/Review'
import Cursor from './animations/Cursor'
import Landing from './pages/Landing'
const Workspace = lazy(() => import('./layouts/Workspace'))
import './styles/base.css'
import './styles/landing.css'
import './styles/showcase.css'
import './styles/app.css'
import './styles/studio.css'

function App() {
  const location = useLocation()
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [message, show] = useState('')
  const timer = useRef<number>(0)
  const toast = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    show(text)
    timer.current = window.setTimeout(() => show(''), 2800)
  }, [])
  const reduced = useReducedMotion()
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('briefready-theme', dark ? 'dark' : 'light')
    } catch {
      /* Restricted storage */
    }
  }, [dark])
  useEffect(() => {
    const anchor = location.hash.slice(1)
    const frame = requestAnimationFrame(() => {
      if (anchor) document.getElementById(anchor)?.scrollIntoView()
      else {
        window.scrollTo({ top: 0, behavior: 'instant' })
        document.getElementById('main')?.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [location.pathname, location.hash])
  return (
    <Theme.Provider value={{ dark, toggle: () => setDark(!dark) }}>
      <Toast.Provider value={toast}>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Cursor />
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={location.pathname.startsWith('/app') ? 'app' : 'site'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, pointerEvents: 'auto' }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: reduced ? 0 : 0.2 }}
          >
            <Routes location={location}>
              <Route path="/review" element={<Review token={reviewToken} />} />
              <Route path="/" element={<Landing />} />
              <Route
                path="/app/*"
                element={
                  <Suspense
                    fallback={
                      <main className="wrap py-20" role="status">
                        Opening workspace…
                      </main>
                    }
                  >
                    <Workspace />
                  </Suspense>
                }
              />
              <Route
                path="*"
                element={
                  <main className="wrap py-20">
                    <h1 className="text-4xl">Page not found</h1>
                    <Link className="underline" to="/">
                      Back to BriefReady
                    </Link>
                  </main>
                }
              />
            </Routes>
          </motion.div>
        </AnimatePresence>
        <div role="status" className="toasts">
          <AnimatePresence>
            {message && (
              <motion.div
                initial={{ y: 22, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 10, opacity: 0 }}
              >
                <CheckCircle2 size={19} />
                {message}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Toast.Provider>
    </Theme.Provider>
  )
}

const reviewToken = location.pathname === '/review' ? location.hash.slice(1) : ''
if (reviewToken) history.replaceState(null, '', '/review')
function RouteProblem() {
  return (
    <main id="main" className="wrap py-20" role="alert">
      <h1>This view could not open</h1>
      <p>
        A new release may be available. Reload the page to fetch the latest files. For a private review,
        reopen the original link.
      </p>
      <button className="btn primary" onClick={() => location.reload()}>
        Reload page
      </button>
    </main>
  )
}
const router = createBrowserRouter([{ path: '*', element: <App />, errorElement: <RouteProblem /> }])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
    </MotionConfig>
  </StrictMode>,
)
