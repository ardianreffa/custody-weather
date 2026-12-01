// =====================================================================================
// SIMULASI SIRENE UNTUK VIDEO DEMO (sesi 9G) — HANYA FORK LOKAL DI KOMPUTER INI.
//
// Satu perintah per tahap (dijalankan dari folder web/):
//   npm run sim:status   -> hanya membaca: tabel 10 saham, skor, lampu, sirene, sisa waktu aman
//   npm run sim:dorong   -> menjual 6 saham ke pool Aerodrome sampai 4% di bawah harga Chainlink,
//                           memajukan waktu fork 30 menit, lalu update #1
//   npm run sim:update   -> memajukan waktu fork 30 menit, lalu update berikutnya (#2, #3, #4)
//   npm run sim:maju60   -> memajukan waktu fork 60 detik (masa tunggu pernyataan paham risiko)
//   npm run sim:reset    -> kembali ke keadaan awal fork (sama dengan tombol Reset di panel simulasi)
//
// PENJAGA sebelum mengirim apa pun:
//   1. alamat RPC DIKUNCI ke http://127.0.0.1:<PORT> (tidak bisa diganti ke alamat lain);
//   2. server di alamat itu harus anvil (web3_clientVersion), dengan nomor jaringan 8453;
//   3. "buku catatan" fork (alamat 0x…De92, dibuat web/scripts/fork-lokal.sh) harus ada isinya.
//   Kalau salah satu tidak terpenuhi, skrip berhenti SEBELUM mengirim transaksi.
// Tidak ada kunci wallet di berkas ini: pengirim "dipinjam" tanpa kunci (anvil --auto-impersonate),
// yang hanya mungkin di fork lokal.
//
// CARA MEMBUAT HARGA POOL TURUN (yang asli dan yang dipinjam):
//   ASLI   : kontrak IndeksCuaca dan PintuCuaca yang dikunci, token saham B20, feed Chainlink, dan
//            pool Aerodrome seperti pada blok patokan. Harga turun karena PENJUALAN SUNGGUHAN ke
//            pool (fungsi swap pool itu sendiri), bukan karena angka diganti.
//   DIPINJAM: token yang dijual berasal dari saldo Hub Aave (pemegang besar token saham). Di fork,
//            alamat itu dipinjam tanpa kunci untuk memindahkan token ke alamat penjual khusus fork;
//            sisanya dikembalikan. Hal ini mustahil di mainnet.
//   TIDAK ADA di fork: pedagang lain. Di pasar sungguhan, selisih 4% biasanya segera dibeli orang
//            (arbitrase). Di fork harga tetap di sana karena tidak ada orang lain.
// =====================================================================================
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { decodeFunctionResult, encodeFunctionData, numberToHex, pad, parseAbi, toHex } from 'viem'

const PORT = Number(process.env.PORT ?? 8545)
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT tidak sah')
/** Alamat RPC dikunci ke komputer ini. Hanya nomor port yang bisa diatur. */
export const RPC = `http://127.0.0.1:${PORT}`

export const INDEKS = '0xe7043B8095D51285734643E7a7811aDE60eF5F1D'
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const PEMASANG ='0x000000000000000000000000000000000000De91' // pemanggil update() di fork (tanpa kunci)
const PENCATAT = '0x000000000000000000000000000000000000De92' // buku catatan foto awal fork
const PENJUAL = '0x000000000000000000000000000000000000De93' // alamat penjual khusus fork (tanpa kunci)
/** Hub Aave V4 (Equities) di Base: pemegang besar token saham. Di fork dipinjam tanpa kunci. */
const PEMEGANG_BESAR = '0xa4d5947Eb727A052bae69C593FfC84247EC9864E'

export const SIMBOL = ['AAPLc', 'AMZNc', 'GOOGLc', 'METAc', 'MSFTc', 'MSTRc', 'NVDAc', 'SNDKc', 'SPCXc', 'TSLAc']
/** Enam saham yang didorong turun (nomor urut di daftar kontrak). AAPLc tidak dipilih: di blok
 *  patokan harga resminya sudah lebih dari 12 jam, jadi kontrak tidak menghitungnya. */
export const DIDORONG = [1, 2, 3, 4, 6, 9] // AMZNc, GOOGLc, METAc, MSFTc, NVDAc, TSLAc
/** Sasaran: harga pool 4,00% di bawah harga Chainlink (aturan kontrak: 3% atau lebih = bermasalah). */
export const DISKON_SASARAN_BPS = 400n

const JEDA_UPDATE = 1800
const JENDELA_FEED_BARU = 4 * 3600
const BATAS_UMUR_FEED = 12 * 3600
const NAMA_STATUS = ['Unknown (Tidak diketahui)', 'Clear (Cerah)', 'Caution (Waspada)', 'Alert (Siaga)']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

const abi = parseAbi([
  'function update()',
  'function ringkasan() view returns (uint8 skor, uint8 status, uint64 waktuUpdateTerakhir, uint8 jumlahBermasalah, uint8 jumlahSegar, uint32 tinggi, uint32 rendah, bool siagaAktif, uint8 jumlahPoolLemah, bool pasarBuka)',
  'function semuaRincian() view returns ((address token, address feed, address pool)[] daftar, (int256 hargaChainlink, uint64 waktuChainlink, uint256 hargaTwap, uint256 kedalamanPool, uint256 totalPasokan, bool segar, bool murah, bool dijeda, bool bermasalah, bool poolLemah)[] hasil)',
  'function dataPool(uint256 i) view returns (bool hargaOk, uint256 harga, uint256 kedalaman, bool kuat)',
  'function bursaTutup(uint256 t) view returns (bool)',
  'function nomorUpdate() view returns (uint32)',
  'function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)',
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address ke, uint256 jumlah) returns (bool)',
  'function approve(address siapa, uint256 jumlah) returns (bool)',
  'function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16, uint16, uint16, bool)',
  'function jual(address pool, uint256 maksToken, uint160 batasSqrtHargaX96) returns (uint256 tokenMasuk, uint256 usdcKeluar)',
])

let nomorPermintaan = 1
export async function rpc(method, params = []) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: nomorPermintaan++, method, params }),
  })
  const hasil = await res.json()
  if (hasil.error) throw new Error(`${method}: ${hasil.error.message}`)
  return hasil.result
}

/** Penjaga: berhenti kalau yang menjawab bukan fork lokal buatan fork-lokal.sh. */
export async function pastikanForkLokal() {
  let versi
  try {
    versi = await rpc('web3_clientVersion')
  } catch {
    throw new Error(`Fork lokal tidak menjawab di ${RPC}. Nyalakan dulu: ./web/scripts/fork-lokal.sh`)
  }
  if (!/^anvil/i.test(String(versi))) throw new Error(`BERHENTI: ${RPC} bukan anvil (${versi}). Tidak ada yang dikirim.`)
  if (BigInt(await rpc('eth_chainId')) !== 8453n) throw new Error('BERHENTI: nomor jaringan fork bukan 8453.')
  if ((await rpc('eth_getCode', [INDEKS, 'latest'])) === '0x') throw new Error('BERHENTI: IndeksCuaca fork tidak ditemukan. Nyalakan ulang fork-lokal.sh.')
  if (BigInt(await rpc('eth_getStorageAt', [PENCATAT, '0x0', 'latest'])) === 0n)
    throw new Error('BERHENTI: buku catatan fork kosong. Nyalakan ulang ./web/scripts/fork-lokal.sh.')
}

async function baca(to, functionName, args = []) {
  const data = encodeFunctionData({ abi, functionName, args })
  const hasil = await rpc('eth_call', [{ to, data }, 'latest'])
  return decodeFunctionResult({ abi, functionName, data: hasil })
}

async function kirim(from, to, data) {
  const tx = { from, data, gas: numberToHex(30_000_000) }
  if (to) tx.to = to
  const hash = await rpc('eth_sendTransaction', [tx])
  for (let i = 0; i < 3000; i++) {
    const r = await rpc('eth_getTransactionReceipt', [hash])
    if (r) return r
    await new Promise((s) => setTimeout(s, 200))
  }
  throw new Error('Transaksi fork tidak selesai dalam 10 menit.')
}

async function panggil(from, to, functionName, args = []) {
  const r = await kirim(from, to, encodeFunctionData({ abi, functionName, args }))
  if (r.status !== '0x1') throw new Error(`${functionName} gagal di fork.`)
  return r
}

export async function waktuFork() {
  return Number((await rpc('eth_getBlockByNumber', ['latest', false])).timestamp)
}

export async function majukanWaktu(detik) {
  await rpc('evm_increaseTime', [detik])
  await rpc('evm_mine')
}

function teksWaktu(t) {
  const d = new Date(t * 1000)
  return `${HARI[d.getUTCDay()]} ${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

/** Akar kuadrat bilangan bulat (dibulatkan ke bawah). */
function akar(n) {
  if (n < 2n) return n
  let x = BigInt(Math.floor(Math.sqrt(Number(n))))
  for (;;) {
    const y = (x + n / x) >> 1n
    if (y === x || y === x + 1n || y === x - 1n) {
      let z = y
      while (z * z > n) z--
      while ((z + 1n) * (z + 1n) <= n) z++
      return z
    }
    x = y
  }
}

/**
 * Batas harga pool (sqrtPriceX96) untuk harga sasaran = harga Chainlink × (1 − diskon).
 * Pool: token0 = USDC (6 desimal), token1 = saham (8 desimal). Harga pool = token1 per token0.
 * USDC mentah per saham mentah = hargaCL(8 desimal) × 10^6 / 10^8 / 10^8.
 */
export function batasSqrtHarga(hargaChainlink, diskonBps) {
  const pembilang = 10n ** 16n * 10_000n // 10^8 × 10^8 × 10.000
  const penyebut = hargaChainlink * 10n ** 6n * (10_000n - diskonBps)
  return akar((pembilang << 192n) / penyebut)
}

/** Membaca seluruh keadaan indeks (tanpa mengirim apa pun). */
export async function bacaKeadaan() {
  const [skor, status, waktuUpdate, bermasalah, segar, tinggi, rendah, siaga, lemah, buka] = await baca(INDEKS, 'ringkasan')
  const [daftar, rincian] = await baca(INDEKS, 'semuaRincian')
  const sekarang = await waktuFork()
  const saham = []
  for (let i = 0; i < daftar.length; i++) {
    const [, hargaCl, , waktuCl] = await baca(daftar[i].feed, 'latestRoundData')
    const [hargaOk, hargaPool, kedalaman, kuat] = await baca(INDEKS, 'dataPool', [BigInt(i)])
    const selisihBps = hargaOk && hargaCl > 0n ? Number(((hargaPool - hargaCl) * 100_000n) / hargaCl) / 10 : null
    saham.push({
      i,
      simbol: SIMBOL[i],
      ...daftar[i],
      hargaCl,
      umurFeed: sekarang - Number(waktuCl),
      hargaPool,
      selisihBps, // selisih harga pool 30 menit SAAT INI terhadap Chainlink, dalam bps
      kedalamanUsd: Number(kedalaman / 10n ** 6n),
      kuat,
      tercatat: rincian[i], // hasil update terakhir (yang tampil di situs)
    })
  }
  return {
    sekarang,
    nomorUpdate: Number(await baca(INDEKS, 'nomorUpdate')),
    skor: Number(skor),
    status: Number(status),
    waktuUpdate: Number(waktuUpdate),
    bermasalah: Number(bermasalah),
    segar: Number(segar),
    lampu: Number(tinggi),
    rendah: Number(rendah),
    siaga,
    lemah: Number(lemah),
    buka,
    saham,
  }
}

export function ringkas(k) {
  return {
    update: k.nomorUpdate,
    waktuFork: teksWaktu(k.sekarang),
    skor: k.skor,
    bermasalah: k.bermasalah,
    dihitung: k.segar,
    status: NAMA_STATUS[k.status],
    lampuMenujuSirene: k.lampu,
    sirene: k.siaga,
    pasarBuka: k.buka,
    ditandai: k.saham.filter((s) => s.tercatat.bermasalah).map((s) => s.simbol),
  }
}

function cetak(k) {
  console.log(`\nWaktu fork : ${teksWaktu(k.sekarang)}`)
  console.log(`Update simulasi: #${k.nomorUpdate - 1}   (nomor di kontrak dan di riwayat situs: ${k.nomorUpdate}, karena update pertama dibuat saat fork dinyalakan; update terakhir ${Math.round((k.sekarang - k.waktuUpdate) / 60)} menit lalu menurut waktu fork)`)
  console.log('Saham    Chainlink   Pool 30 mnt   Selisih   Umur harga resmi   Kedalaman   Catatan update terakhir')
  for (const s of k.saham) {
    const t = s.tercatat
    const catatan = !t.segar ? 'tidak dihitung' : t.bermasalah ? 'DITANDAI (murah 3% atau lebih)' : t.poolLemah ? 'pool lemah' : 'dihitung, normal'
    console.log(
      `${s.simbol.padEnd(7)} ${(Number(s.hargaCl) / 1e8).toFixed(2).padStart(10)} ${(Number(s.hargaPool) / 1e8).toFixed(2).padStart(13)} ${(s.selisihBps === null ? '-' : (s.selisihBps / 100).toFixed(2) + '%').padStart(9)} ${((s.umurFeed / 3600).toFixed(1) + ' jam').padStart(18)} ${('$' + s.kedalamanUsd.toLocaleString('en-US')).padStart(11)}   ${catatan}`,
    )
  }
  console.log(`\nSkor ${k.skor}  |  ditandai ${k.bermasalah} dari ${k.segar} yang dihitung  |  status: ${NAMA_STATUS[k.status]}`)
  console.log(`Lampu "Toward alert": ${k.lampu} dari 4  |  sirene: ${k.siaga ? 'MENYALA' : 'padam'}  |  pasar buka: ${k.buka ? 'ya' : 'tidak'}`)
  const sisa = sisaWaktuAman(k)
  console.log(`Sisa waktu fork yang aman untuk update: ${sisa.teks}`)
}

/** Berapa lama lagi waktu fork boleh dimajukan sebelum kontrak menganggap pasar tutup (kurang dari 2 harga
 *  resmi yang berumur 4 jam atau kurang) atau jumlah saham yang dihitung turun (harga resmi lebih dari 12 jam). */
export function sisaWaktuAman(k) {
  const umur = k.saham.map((s) => s.umurFeed).sort((a, b) => a - b)
  const sampaiTutup = JENDELA_FEED_BARU - umur[1] // feed termuda kedua melewati 4 jam
  const dihitung = k.saham.filter((s) => s.umurFeed <= BATAS_UMUR_FEED)
  const sampaiBasi = Math.min(...dihitung.map((s) => BATAS_UMUR_FEED - s.umurFeed))
  const detik = Math.min(sampaiTutup, sampaiBasi)
  return { detik, teks: detik <= 0 ? 'HABIS (jalankan npm run sim:reset)' : `${Math.floor(detik / 60)} menit (${Math.floor(detik / JEDA_UPDATE)} kali update)` }
}

/** Majukan 30 menit lalu update(). Menolak lebih dulu kalau waktu barunya jatuh di jendela yang salah. */
export async function majuDanUpdate() {
  const k = await bacaKeadaan()
  const nanti = k.sekarang + JEDA_UPDATE
  if (await baca(INDEKS, 'bursaTutup', [BigInt(nanti)]))
    throw new Error(`Waktu fork sesudah maju (${teksWaktu(nanti)}) jatuh di akhir pekan kontrak (Sabtu 00:00 sampai Senin 01:30 UTC). Jalankan npm run sim:reset.`)
  const feedBaru = k.saham.filter((s) => s.umurFeed + JEDA_UPDATE <= JENDELA_FEED_BARU).length
  if (feedBaru < 2)
    throw new Error('Harga resmi di fork sudah terlalu tua (kurang dari 2 yang berumur 4 jam atau kurang): kontrak akan menganggap pasar tutup. Jalankan npm run sim:reset.')
  await majukanWaktu(JEDA_UPDATE)
  await panggil(PEMASANG, INDEKS, 'update')
  return bacaKeadaan()
}

/** Tahap "dorong": jual 6 saham ke pool sampai 4% di bawah Chainlink, tunggu 30 menit (waktu fork), update #1. */
export async function dorong(lapor = console.log) {
  const awal = await bacaKeadaan()
  if (awal.siaga) throw new Error('Sirene sudah menyala. Jalankan npm run sim:reset dulu.')
  const sudah = awal.saham.filter((s) => DIDORONG.includes(s.i) && s.selisihBps !== null && s.selisihBps <= -300)
  if (sudah.length > 0) throw new Error(`Sudah didorong (${sudah.map((s) => s.simbol).join(', ')}). Lanjutkan dengan npm run sim:update, atau npm run sim:reset.`)

  const artefak = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'out', 'PenjualFork.sol', 'PenjualFork.json')
  let kode
  try {
    kode = JSON.parse(readFileSync(artefak, 'utf8')).bytecode.object
  } catch {
    throw new Error('Kontrak pembantu belum dibangun. Nyalakan ulang ./web/scripts/fork-lokal.sh (skrip itu menjalankan forge build).')
  }
  await rpc('anvil_setBalance', [PENJUAL, numberToHex(10n ** 19n)])
  await rpc('anvil_setBalance', [PEMEGANG_BESAR, numberToHex(10n ** 19n)])
  await rpc('anvil_impersonateAccount', [PENJUAL])
  await rpc('anvil_impersonateAccount', [PEMEGANG_BESAR])
  const pasang = await kirim(PENJUAL, null, kode)
  if (pasang.status !== '0x1' || !pasang.contractAddress) throw new Error('Kontrak pembantu gagal dipasang di fork.')
  const pembantu = pasang.contractAddress

  const penjualan = []
  for (const i of DIDORONG) {
    const s = awal.saham[i]
    const pinjam = (await baca(s.token, 'balanceOf', [PEMEGANG_BESAR])) / 2n
    if (pinjam === 0n) throw new Error(`${s.simbol}: pemegang besar tidak punya token di fork ini.`)
    const usdcSebelum = await baca(USDC, 'balanceOf', [PENJUAL])
    await panggil(PEMEGANG_BESAR, s.token, 'transfer', [PENJUAL, pinjam])
    await panggil(PENJUAL, s.token, 'approve', [pembantu, pinjam])
    await panggil(PENJUAL, pembantu, 'jual', [s.pool, pinjam, batasSqrtHarga(s.hargaCl, DISKON_SASARAN_BPS)])
    const sisa = await baca(s.token, 'balanceOf', [PENJUAL])
    if (sisa > 0n) await panggil(PENJUAL, s.token, 'transfer', [PEMEGANG_BESAR, sisa]) // kembalikan yang tidak terjual
    const usdc = (await baca(USDC, 'balanceOf', [PENJUAL])) - usdcSebelum
    const terjual = pinjam - sisa
    penjualan.push({ simbol: s.simbol, tokenTerjual: Number(terjual) / 1e8, usdcDiterima: Number(usdc) / 1e6 })
    lapor(`${s.simbol}: terjual ${(Number(terjual) / 1e8).toFixed(4)} token ke pool, diterima ${(Number(usdc) / 1e6).toFixed(2)} USDC`)
  }
  lapor('Menunggu 30 menit waktu fork (kontrak memakai nilai tengah harga pool 30 menit), lalu update #1…')
  const sesudah = await majuDanUpdate()
  return { penjualan, sesudah }
}

/** Kembali ke foto keadaan awal (sama dengan kembalikanAwal di src/simulasi/kendali.ts). */
export async function reset() {
  const catatan = BigInt(await rpc('eth_getStorageAt', [PENCATAT, '0x0', 'latest']))
  if (catatan === 0n || !(await rpc('evm_revert', [toHex(catatan - 1n)]))) throw new Error('Tidak ada foto keadaan awal. Nyalakan ulang ./web/scripts/fork-lokal.sh.')
  const foto = BigInt(await rpc('evm_snapshot'))
  await rpc('anvil_setStorageAt', [PENCATAT, '0x0', pad(toHex(foto + 1n), { size: 32 })])
}

async function utama(tahap) {
  await pastikanForkLokal()
  if (tahap === 'status') {
    cetak(await bacaKeadaan())
  } else if (tahap === 'dorong') {
    const { sesudah } = await dorong()
    cetak(sesudah)
    console.log('\nSELESAI tahap dorong + update #1. Di situs: 6 saham ditandai, lampu "Toward alert" 1 dari 4.')
  } else if (tahap === 'update') {
    const k = await majuDanUpdate()
    cetak(k)
    console.log(k.siaga ? '\nSIRENE MENYALA. Di situs: status Alert.' : `\nSELESAI update. Lampu "Toward alert" ${k.lampu} dari 4.`)
  } else if (tahap === 'maju60') {
    await majukanWaktu(60)
    console.log(`Waktu fork dimajukan 60 detik: ${teksWaktu(await waktuFork())}`)
  } else if (tahap === 'reset') {
    await reset()
    cetak(await bacaKeadaan())
    console.log('\nKEMBALI KE AWAL. Muat ulang halaman situs, lalu sambungkan wallet simulasi lagi.')
  } else {
    console.log('Pemakaian (dari folder web/): npm run sim:status | sim:dorong | sim:update | sim:maju60 | sim:reset')
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  utama(process.argv[2]).catch((e) => {
    console.error(`\nGAGAL: ${e.message}`)
    process.exitCode = 1
  })
}
