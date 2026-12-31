try {
  document.documentElement.dataset.theme = localStorage.getItem('briefready-theme') || 'light'
} catch {}
