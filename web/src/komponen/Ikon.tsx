// Ikon sederhana buatan sendiri (garis, warna mengikuti teks). Tidak meniru ikon merek mana pun.
import type { Varian } from '../lib/indeks'

type P = { ukuran?: number; judul?: string }

function Bingkai({ ukuran = 24, judul, children }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={judul ? 'img' : undefined}
      aria-hidden={judul ? undefined : true}
      aria-label={judul}
    >
      {children}
    </svg>
  )
}

/** Logo proyek (bentuk sama dengan public/logo.svg): piringan tinta, garis kertas, jarum jingga.
 *  Warnanya memakai token, sehingga ikut mode terang/gelap. */
export function Logo({ ukuran = 40 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="var(--teks)" />
      <path d="M13 38 A19 19 0 0 1 51 38" fill="none" stroke="var(--latar)" strokeWidth="4" strokeLinecap="round" />
      <path d="M18 31 L21.5 33" stroke="var(--latar)" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 19.5 L32 23.5" stroke="var(--latar)" strokeWidth="3" strokeLinecap="round" />
      <path d="M46 31 L42.5 33" stroke="var(--latar)" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 38 L41 25" stroke="var(--aksen)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="38" r="3.5" fill="var(--latar)" />
      <path
        d="M22 51 h20 a4.5 4.5 0 0 0 0 -9 a6.5 6.5 0 0 0 -12.5 -1.2 a4.6 4.6 0 0 0 -7.5 10.2 z"
        fill="var(--latar)"
      />
    </svg>
  )
}

const AWAN = 'M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 9.5 4.25 4.25 0 0 0 7 18z'

/** Ikon cuaca untuk tiap tampilan status. */
export function IkonCuaca({ varian, ukuran = 44 }: { varian: Varian; ukuran?: number }) {
  switch (varian) {
    case 'cerah':
      return (
        <Bingkai ukuran={ukuran}>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </Bingkai>
      )
    case 'cerah-lemah':
    case 'waspada-lemah':
      // matahari/awan di balik kabut: garis putus-putus = sebagian alat ukur tidak terbaca
      return (
        <Bingkai ukuran={ukuran}>
          {varian === 'cerah-lemah' ? (
            <>
              <circle cx="12" cy="9" r="3.6" />
              <path d="M12 2v1.8M5 9h1.8M17.2 9H19M7 4l1.3 1.3M17 4l-1.3 1.3" />
            </>
          ) : (
            <path d="M7 13h10a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 8.2 5.4 3.8 3.8 0 0 0 7 13z" />
          )}
          <path d="M3 16.5h18M5 20h14" strokeDasharray="2.5 2.5" />
        </Bingkai>
      )
    case 'waspada':
      return (
        <Bingkai ukuran={ukuran}>
          <path d={AWAN} />
        </Bingkai>
      )
    case 'siaga':
      return (
        <Bingkai ukuran={ukuran}>
          <path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 6.5 4.25 4.25 0 0 0 7 15z" />
          <path d="M12.5 15.5l-2 3.5h3l-2 3.5" />
        </Bingkai>
      )
    default:
      // tidak diketahui: awan dengan tanda tanya
      return (
        <Bingkai ukuran={ukuran}>
          <path d={AWAN} strokeDasharray="3 2" />
          <path d="M10.5 11.2a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.6-.7 1v.3" />
          <path d="M12 16.2v.1" />
        </Bingkai>
      )
  }
}

/** Ikon wallet umum (untuk wallet selain Base Account). */
export function IkonWallet({ ukuran = 22 }: P) {
  return (
    <Bingkai ukuran={ukuran}>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 9.5h13.5M16 13.5h2" />
      <path d="M6 6l9-3 1 3" />
    </Bingkai>
  )
}

/** Bola dunia (menu bahasa): lingkaran, garis khatulistiwa, dan dua garis bujur. Buatan sendiri. */
export function IkonBolaDunia({ ukuran = 20 }: P) {
  return (
    <Bingkai ukuran={ukuran}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </Bingkai>
  )
}

export function IkonCentang({ ukuran = 16 }: P) {
  return (
    <Bingkai ukuran={ukuran}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Bingkai>
  )
}

export function IkonMatahari({ ukuran = 20 }: P) {
  return (
    <Bingkai ukuran={ukuran}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
    </Bingkai>
  )
}

export function IkonBulan({ ukuran = 20 }: P) {
  return (
    <Bingkai ukuran={ukuran}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </Bingkai>
  )
}
