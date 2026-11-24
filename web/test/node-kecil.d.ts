// Deklarasi tipe SEKECIL MUNGKIN untuk tiga fungsi bawaan Node yang dipakai uji (membaca src/gaya.css apa adanya).
// Sengaja tidak memasang paket @types/node hanya untuk ini.
declare module 'node:fs' {
  export function readFileSync(berkas: string, penyandian: 'utf8'): string
}
declare module 'node:path' {
  export function dirname(jalur: string): string
  export function join(...bagian: string[]): string
}
declare module 'node:url' {
  export function fileURLToPath(url: string): string
}
