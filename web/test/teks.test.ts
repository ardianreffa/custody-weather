import { describe, expect, it } from 'vitest'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

/** Semua jalur kunci (a.b.c) dari sebuah objek teks. */
function kunci(o: object, awalan = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null && !Array.isArray(v) ? kunci(v, `${awalan}${k}.`) : [`${awalan}${k}`],
  )
}

/** Semua kalimat Inggris, termasuk hasil fungsi dengan angka contoh. */
function semuaKalimat(o: object): string[] {
  return Object.values(o).flatMap((v): string[] => {
    if (typeof v === 'string') return [v]
    if (typeof v === 'function') return [String(v(1, 2)), String(v(3, 10))]
    if (Array.isArray(v)) return v
    if (typeof v === 'object' && v !== null) return semuaKalimat(v)
    return []
  })
}

describe('dua bahasa', () => {
  it('setiap kunci Inggris punya terjemahan Indonesia, dan sebaliknya', () => {
    expect(kunci(id).sort()).toEqual(kunci(en).sort())
  })
  it('daftar kelemahan sama panjang', () => {
    expect(id.tentang.kelemahan.length).toBe(en.tentang.kelemahan.length)
  })
})

describe('ringkasan kelemahan di halaman (perbaikan dari pemeriksaan pemilik)', () => {
  it('butir 1: mencegah sirene menyala LEBIH MURAH daripada membuat Siaga palsu (S-1), 1 dari tiap 4 update', () => {
    expect(en.tentang.kelemahan[0]).toMatch(/Preventing a real Alert is CHEAPER than creating a false one/)
    expect(en.tentang.kelemahan[0]).toMatch(/1 of every 4 updates/)
    expect(en.tentang.kelemahan[0]).toMatch(/S-1/)
    expect(id.tentang.kelemahan[0]).toMatch(/LEBIH MURAH daripada membuat Siaga palsu/)
    expect(id.tentang.kelemahan[0]).toMatch(/1 dari tiap 4 update/)
  })
  it('butir 2: "stocks", bukan "markets"; versi Indonesia "saham"', () => {
    expect(en.tentang.kelemahan[1]).toMatch(/worst-hit stocks/)
    expect(en.tentang.kelemahan[1]).not.toMatch(/markets/)
    expect(id.tentang.kelemahan[1]).toMatch(/saham yang paling parah/)
    expect(id.tentang.kelemahan[1]).not.toMatch(/pasar terparah/)
  })
})

describe('aturan kejujuran', () => {
  const inggris = semuaKalimat(en).join('\n').toLowerCase()

  it('teks wajib ada di dua bahasa', () => {
    expect(en.kaki.bukanNasihat).toMatch(/not financial advice/i)
    expect(id.kaki.bukanNasihat).toMatch(/bukan nasihat keuangan/i)
    for (const nama of ['Coinbase', 'Base', 'Aave', 'Chainlink', 'Aerodrome']) {
      expect(en.kaki.independen).toContain(nama)
      expect(id.kaki.independen).toContain(nama)
    }
    expect(en.kaki.independen).toMatch(/not affiliated with, endorsed by, or sponsored by/i)
  })

  it('tidak ada kata yang menjanjikan keamanan atau dukungan resmi', () => {
    // "safe" hanya boleh muncul dalam kalimat penyangkalan ("does not mean ... safe", "not a guarantee of safety").
    // Sesi 9E: "was not approved" (penolakan pindah jaringan oleh pengguna) boleh; "approved" sebagai klaim tetap dilarang.
    const terlarang = [/\bguarantee(d|s)?\b(?! of safety)/, /\bofficial\b/, /(?<!not )\bapproved\b/, /\bprotected\b/, /\bendorsed\b(?! by, or sponsored)/, /\brisk[- ]free\b/]
    for (const pola of terlarang) expect(inggris).not.toMatch(pola)
    const kalimatSafe = inggris.split('\n').filter((k) => /\bsafe(ty)?\b/.test(k))
    for (const k of kalimatSafe) expect(k).toMatch(/does not mean|not a guarantee|bukan/)
  })
})
