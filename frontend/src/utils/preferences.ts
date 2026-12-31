// Preferences are optional. A browser can restrict storage independently of cookies.
export function preference(key: string) {
  try {
    return window.localStorage.getItem('briefready-' + key)
  } catch {
    return null
  }
}
export function remember(key: string, value: string) {
  try {
    window.localStorage.setItem('briefready-' + key, value)
  } catch {
    /* Keep the in-memory choice. */
  }
}
