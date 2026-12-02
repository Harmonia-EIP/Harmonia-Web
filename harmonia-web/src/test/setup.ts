import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { setPrefs } from '../components/preferences'

// jsdom n'implémente pas le défilement (appelé par le routeur au changement de page).
window.scrollTo = () => {}

afterEach(() => {
  cleanup()
  // Les préférences vivent en mémoire : on repart des valeurs par défaut
  setPrefs({ tooltips: 'all', palette: null, active: 1 })
  document.documentElement.removeAttribute('style')
  localStorage.clear()
  window.location.hash = ''
})
