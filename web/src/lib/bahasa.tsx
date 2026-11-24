import { createContext, useContext, useState, type ReactNode } from 'react'
import { en, type Teks } from '../teks/en'
import { id } from '../teks/id'

export type KodeBahasa = 'en' | 'id'
const SEMUA: Record<KodeBahasa, Teks> = { en, id }
const KUNCI = 'cuaca-bahasa'

function bacaTersimpan(): KodeBahasa {
  try {
    const v = localStorage.getItem(KUNCI)
    return v === 'id' ? 'id' : 'en'
  } catch {
    return 'en'
  }
}

const Konteks = createContext<{ t: Teks; kode: KodeBahasa; ganti: (k: KodeBahasa) => void }>({
  t: en,
  kode: 'en',
  ganti: () => {},
})

export function PenyediaBahasa({ children, awal }: { children: ReactNode; awal?: KodeBahasa }) {
  const [kode, setKode] = useState<KodeBahasa>(awal ?? bacaTersimpan)
  const ganti = (k: KodeBahasa) => {
    setKode(k)
    try {
      localStorage.setItem(KUNCI, k)
    } catch {
      /* penyimpanan peramban tidak tersedia: abaikan */
    }
  }
  return <Konteks.Provider value={{ t: SEMUA[kode], kode, ganti }}>{children}</Konteks.Provider>
}

export const useBahasa = () => useContext(Konteks)
