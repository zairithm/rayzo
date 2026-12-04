import { useState } from 'react'

/** Report language (en / hi), remembered across visits. */
export default function useLang() {
  const [lang, setLang] = useState(() => localStorage.getItem('rayzoLang') || 'en')
  const change = (l) => {
    localStorage.setItem('rayzoLang', l)
    setLang(l)
  }
  return [lang, change]
}
