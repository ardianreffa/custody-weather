import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Tema = 'terang' | 'gelap'
export const KUNCI_TEMA = 'cuaca-tema'

/** Pilihan tersimpan; kalau belum ada, ikuti pengaturan komputer pengguna. */
export function temaAwal(): Tema {
  try {
    const v = localStorage.getItem(KUNCI_TEMA)
    if (v === 'terang' || v === 'gelap') return v
  } catch {
    /* penyimpanan peramban tidak tersedia */
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang'
  } catch {
    return 'terang'
  }
}

const Konteks = createContext<{ tema: Tema; ganti: () => void }>({ tema: 'terang', ganti: () => {} })

export function PenyediaTema({ children, awal }: { children: ReactNode; awal?: Tema }) {
  const [tema, setTema] = useState<Tema>(awal ?? temaAwal)
  useEffect(() => {
    // CSS membaca atribut ini: :root[data-theme="dark"] / [data-theme="light"].
    document.documentElement.dataset.theme = tema === 'gelap' ? 'dark' : 'light'
  }, [tema])
  const ganti = () => {
    const baru: Tema = tema === 'gelap' ? 'terang' : 'gelap'
    setTema(baru)
    try {
      localStorage.setItem(KUNCI_TEMA, baru)
    } catch {
      /* abaikan */
    }
  }
  return <Konteks.Provider value={{ tema, ganti }}>{children}</Konteks.Provider>
}

export const useTema = () => useContext(Konteks)
