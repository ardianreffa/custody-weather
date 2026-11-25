import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { en, type InfoBahasa, type Teks } from '../teks/en'

/**
 * DAFTAR BAHASA dibuat otomatis dari berkas di src/teks/: setiap berkas yang mengekspor `bahasa` ({ kode, nama, teks })
 * menjadi satu pilihan di menu bahasa. Menambah bahasa = menambah SATU berkas terjemahan; tidak ada daftar lain
 * yang perlu diubah. Hanya bahasa yang terjemahannya LENGKAP (semua kunci bahasa Inggris ada) yang ditampilkan.
 */
export type KodeBahasa = string
const BAWAAN = 'en'
const KUNCI = 'cuaca-bahasa'

/** Semua jalur kunci (a.b.c) dari sebuah objek teks. */
function jalurKunci(o: object, awalan = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null && !Array.isArray(v) ? jalurKunci(v, `${awalan}${k}.`) : [`${awalan}${k}`],
  )
}

/** Terjemahan lengkap = punya setiap kunci yang ada di bahasa Inggris. */
export function terjemahanLengkap(teks: object): boolean {
  const punya = new Set(jalurKunci(teks))
  return jalurKunci(en).every((k) => punya.has(k))
}

/** Menyusun daftar dari modul-modul terjemahan: hanya yang lengkap; bahasa Inggris dulu, lalu menurut nama. */
export function susunDaftarBahasa(modul: Record<string, { bahasa?: InfoBahasa }>): InfoBahasa[] {
  return Object.values(modul)
    .flatMap((m) => (m.bahasa && terjemahanLengkap(m.bahasa.teks) ? [m.bahasa] : []))
    .sort((a, b) => (a.kode === BAWAAN ? -1 : b.kode === BAWAAN ? 1 : a.nama.localeCompare(b.nama)))
}

export const DAFTAR_BAHASA: InfoBahasa[] = susunDaftarBahasa(
  import.meta.glob<{ bahasa?: InfoBahasa }>('../teks/*.ts', { eager: true }),
)
const teksUntuk = (kode: KodeBahasa): Teks => DAFTAR_BAHASA.find((b) => b.kode === kode)?.teks ?? en
const dikenal = (kode: string | null | undefined): kode is string => DAFTAR_BAHASA.some((b) => b.kode === kode)

function bacaTersimpan(): KodeBahasa {
  try {
    const v = localStorage.getItem(KUNCI)
    return dikenal(v) ? v : BAWAAN
  } catch {
    return BAWAAN
  }
}

const Konteks = createContext<{ t: Teks; kode: KodeBahasa; ganti: (k: KodeBahasa) => void }>({
  t: en,
  kode: BAWAAN,
  ganti: () => {},
})

export function PenyediaBahasa({ children, awal }: { children: ReactNode; awal?: KodeBahasa }) {
  const [kode, setKode] = useState<KodeBahasa>(awal ?? bacaTersimpan)
  // Beri tahu peramban dan pembaca layar bahasa halaman yang sedang dipakai.
  useEffect(() => {
    document.documentElement.lang = kode
  }, [kode])
  const ganti = (k: KodeBahasa) => {
    if (!dikenal(k)) return
    setKode(k)
    try {
      localStorage.setItem(KUNCI, k)
    } catch {
      /* penyimpanan peramban tidak tersedia: abaikan */
    }
  }
  return <Konteks.Provider value={{ t: teksUntuk(kode), kode, ganti }}>{children}</Konteks.Provider>
}

export const useBahasa = () => useContext(Konteks)
