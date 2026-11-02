const themeToggle = document.querySelector<HTMLButtonElement>('[data-theme-toggle]')
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

const syncTheme = () => {
  const isDark = document.documentElement.dataset.theme !== 'light'
  themeToggle?.setAttribute('aria-pressed', String(isDark))
  themeToggle?.setAttribute('aria-label', isDark ? '切換為淺色模式' : '切換為深色模式')
  themeColor?.setAttribute('content', isDark ? '#0b1726' : '#f7f8f3')
}

themeToggle?.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'light' ? 'blue-night' : 'light'
  document.documentElement.dataset.theme = nextTheme
  try {
    localStorage.setItem('jp-ski-theme', nextTheme)
  } catch {
    // The toggle still works for this page if storage is unavailable.
  }
  syncTheme()
})

syncTheme()
