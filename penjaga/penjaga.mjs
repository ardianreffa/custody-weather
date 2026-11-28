// =====================================================================================================
// BOT PENJAGA IndeksCuaca — satu putaran per panggilan. Dijalankan cron tiap 5 menit (lihat README.md).
//
// Ibarat petugas jaga yang lewat tiap 5 menit: ia melihat jam dan papan pengumuman dulu (membaca, gratis),
// dan baru menekan tombol update() (transaksi, bayar gas) kalau tombol itu PASTI boleh ditekan.
//
// - Kunci wallet bot dibaca HANYA dari variabel lingkungan PENJAGA_KUNCI. Tidak pernah ditulis ke log/layar.
// - Tidak menempelkan builder code (update dari bot adalah aktivitas pemilik, bukan pengguna).
// - Tidak mengulang transaksi gagal: sesudah gagal, tunggu 30 menit; 3 kali gagal berturut-turut = berhenti
//   total (berkas penjaga.berhenti) sampai pemilik memeriksa dan menghapus berkas itu.
// =====================================================================================================
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, formatEther, formatGwei, http, parseEther, parseGwei } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { base } from 'viem/chains'

const env = process.env
const FOLDER = env.PENJAGA_FOLDER || dirname(fileURLToPath(import.meta.url))
const RPC = env.PENJAGA_RPC || 'https://mainnet.base.org'
const INDEKS = env.PENJAGA_INDEKS
const SALDO_MIN = parseEther(env.PENJAGA_SALDO_MIN_ETH || '0.002') // di bawah ini: berhenti mengirim
const MAKS_GWEI = parseGwei(env.PENJAGA_MAKS_GWEI || '0.05') // harga gas dasar di atas ini: lewati putaran
const MAKS_GAS = BigInt(env.PENJAGA_MAKS_GAS || '15000000') // batas gas satu update (terukur ±9,6 juta)
const HEMAT = (env.PENJAGA_HEMAT ?? '1') === '1' // lewati update yang pasti "pasar tutup"
const JEDA_GAGAL = 30 * 60 // detik menunggu sesudah transaksi gagal
const MAKS_GAGAL = 3

const LOG = join(FOLDER, 'log', 'penjaga.log')
const BERKAS_BERHENTI = join(FOLDER, 'penjaga.berhenti')
const BERKAS_HITUNG = join(FOLDER, 'penjaga.hitung')

function catat(pesan) {
  const baris = `${new Date().toISOString()} ${pesan}`
  console.log(baris)
  mkdirSync(dirname(LOG), { recursive: true })
  appendFileSync(LOG, baris + '\n')
}

const abi = [
  { type: 'function', name: 'update', stateMutability: 'nonpayable', inputs: [], outputs: [] },
  { type: 'function', name: 'waktuUpdateTerakhir', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint64' }] },
  { type: 'function', name: 'JEDA_UPDATE', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'bursaTutup', stateMutability: 'pure', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'pasarBuka', stateMutability: 'view', inputs: [], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'nomorUpdate', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint32' }] },
  { type: 'function', name: 'jumlahSaham', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'MIN_FEED_BARU', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'JENDELA_FEED_BARU', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  {
    type: 'function', name: 'saham', stateMutability: 'view', inputs: [{ type: 'uint256' }],
    outputs: [{ type: 'tuple', components: [{ name: 'token', type: 'address' }, { name: 'feed', type: 'address' }, { name: 'pool', type: 'address' }] }],
  },
  { type: 'error', name: 'TerlaluCepat', inputs: [{ type: 'uint256' }] },
  { type: 'error', name: 'BursaTutup', inputs: [{ type: 'uint256' }] },
  { type: 'error', name: 'GasKurang', inputs: [] },
]
const feedAbi = [
  {
    type: 'function', name: 'latestRoundData', stateMutability: 'view', inputs: [],
    outputs: [{ type: 'uint80' }, { type: 'int256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint80' }],
  },
]

const jam = (t) => new Date(Number(t) * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const bacaHitung = () => (existsSync(BERKAS_HITUNG) ? JSON.parse(readFileSync(BERKAS_HITUNG, 'utf8')) : { gagalBeruntun: 0, terakhirGagal: 0 })
const tulisHitung = (h) => writeFileSync(BERKAS_HITUNG, JSON.stringify(h))

function alasanTolak(e) {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError)
    if (r instanceof ContractFunctionRevertedError) return `${r.data?.errorName ?? 'revert'}(${(r.data?.args ?? []).join(',')})`
    return e.shortMessage
  }
  return String(e?.message ?? e)
}

async function putaran() {
  // 0. Berhenti total?
  if (existsSync(BERKAS_BERHENTI)) {
    catat(`BERHENTI: ${readFileSync(BERKAS_BERHENTI, 'utf8').trim()} — periksa log, lalu hapus berkas penjaga.berhenti untuk melanjutkan.`)
    return
  }
  // 1. Pengaturan
  if (!/^0x[0-9a-fA-F]{64}$/.test(env.PENJAGA_KUNCI || '')) throw new Error('PENJAGA_KUNCI belum diisi atau bentuknya salah (isi lewat isi-rahasia.sh).')
  if (!/^0x[0-9a-fA-F]{40}$/.test(INDEKS || '')) throw new Error('PENJAGA_INDEKS (alamat IndeksCuaca) belum diisi.')
  const akun = privateKeyToAccount(env.PENJAGA_KUNCI)
  const baca = createPublicClient({ chain: base, transport: http(RPC, { timeout: 60_000, retryCount: 2 }) })
  const tulis = createWalletClient({ account: akun, chain: base, transport: http(RPC, { timeout: 60_000, retryCount: 0 }) })
  const chainId = await baca.getChainId()
  if (chainId !== 8453) throw new Error(`jaringan bukan Base (chainId ${chainId}).`)
  const k = { address: INDEKS, abi }

  // 2. Masih ada transaksi bot yang menunggu? Jangan kirim yang baru.
  const [nonceAkhir, nonceTunggu] = await Promise.all([
    baca.getTransactionCount({ address: akun.address, blockTag: 'latest' }),
    baca.getTransactionCount({ address: akun.address, blockTag: 'pending' }),
  ])
  if (nonceTunggu > nonceAkhir) return catat(`LEWATI: transaksi sebelumnya masih menunggu (nonce ${nonceAkhir}→${nonceTunggu}).`)

  // 3. Saldo
  const saldo = await baca.getBalance({ address: akun.address })
  if (saldo < SALDO_MIN) {
    return catat(`PERINGATAN SALDO: ${formatEther(saldo)} ETH < ambang ${formatEther(SALDO_MIN)} ETH. Bot BERHENTI mengirim sampai wallet ${akun.address} diisi.`)
  }
  const hampirHabis = saldo < SALDO_MIN * 3n ? ` (PERINGATAN: saldo menipis ${formatEther(saldo)} ETH)` : ''

  // 4. Jam dan aturan kontrak (semua membaca, gratis)
  const blok = await baca.getBlock({ blockTag: 'latest' })
  const sekarang = blok.timestamp
  const [terakhir, jeda] = await Promise.all([
    baca.readContract({ ...k, functionName: 'waktuUpdateTerakhir' }),
    baca.readContract({ ...k, functionName: 'JEDA_UPDATE' }),
  ])
  if (terakhir !== 0n && sekarang < terakhir + jeda) return catat(`LEWATI: belum 30 menit (boleh mulai ${jam(terakhir + jeda)}).${hampirHabis}`)
  if (await baca.readContract({ ...k, functionName: 'bursaTutup', args: [sekarang] })) return catat(`LEWATI: akhir pekan, kontrak menolak update.${hampirHabis}`)

  // 5. Hemat: kalau update terakhir sudah "pasar tutup" dan feed masih diam, update baru pasti hasilnya sama
  //    ("Tidak diketahui"), jadi tidak perlu membayar gas. Aturan yang sama dengan kontrak: pasar buka kalau
  //    minimal MIN_FEED_BARU feed diperbarui dalam JENDELA_FEED_BARU terakhir.
  if (HEMAT && terakhir !== 0n && !(await baca.readContract({ ...k, functionName: 'pasarBuka' }))) {
    const [n, minBaru, jendela] = await Promise.all(['jumlahSaham', 'MIN_FEED_BARU', 'JENDELA_FEED_BARU'].map((f) => baca.readContract({ ...k, functionName: f })))
    const daftar = await Promise.all(Array.from({ length: Number(n) }, (_, i) => baca.readContract({ ...k, functionName: 'saham', args: [BigInt(i)] })))
    const waktu = await Promise.all(daftar.map((s) => baca.readContract({ address: s.feed, abi: feedAbi, functionName: 'latestRoundData' }).then((r) => r[3]).catch(() => 0n)))
    const baru = waktu.filter((t) => t > 0n && t <= sekarang && sekarang - t <= jendela).length
    if (BigInt(baru) < minBaru) return catat(`LEWATI (hemat): pasar tutup menurut feed (${baru} feed baru < ${minBaru}); status tetap "Tidak diketahui".${hampirHabis}`)
  }

  // 6. Harga gas
  const dasar = blok.baseFeePerGas ?? 0n
  if (dasar > MAKS_GWEI) return catat(`LEWATI: harga gas dasar ${formatGwei(dasar)} gwei > batas ${formatGwei(MAKS_GWEI)} gwei.`)

  // 7. Jeda sesudah gagal
  const h = bacaHitung()
  if (h.gagalBeruntun > 0 && Number(sekarang) - h.terakhirGagal < JEDA_GAGAL) return catat(`LEWATI: menunggu 30 menit sesudah transaksi gagal (gagal beruntun: ${h.gagalBeruntun}).`)

  // 8. Simulasi dan perkiraan gas (gratis). Kalau ditolak, tidak dikirim.
  let gas
  try {
    await baca.simulateContract({ ...k, functionName: 'update', account: akun.address })
    gas = await baca.estimateContractGas({ ...k, functionName: 'update', account: akun.address })
  } catch (e) {
    return catat(`LEWATI: simulasi update() ditolak: ${alasanTolak(e)}.`)
  }
  if (gas > MAKS_GAS) return catat(`PERINGATAN: perkiraan gas ${gas} > batas ${MAKS_GAS}; tidak dikirim.`)
  let batasGas = (gas * 125n) / 100n
  if (batasGas > MAKS_GAS) batasGas = MAKS_GAS
  // Khusus uji di fork lokal: memaksa batas gas kecil untuk menguji jalur "transaksi gagal".
  if (env.PENJAGA_UJI_PAKSA_GAS && /^http:\/\/(127\.0\.0\.1|localhost):/.test(RPC)) batasGas = BigInt(env.PENJAGA_UJI_PAKSA_GAS)

  // 9. Kirim (tanpa builder code)
  const tip = dasar / 5n > 1_000_000n ? dasar / 5n : 1_000_000n // ±0,001 gwei, seperti dompet biasa
  let maksFee = dasar * 2n + tip
  if (maksFee > MAKS_GWEI + tip) maksFee = MAKS_GWEI + tip
  const hash = await tulis.writeContract({ ...k, functionName: 'update', gas: batasGas, maxFeePerGas: maksFee, maxPriorityFeePerGas: tip })
  let struk
  try {
    struk = await baca.waitForTransactionReceipt({ hash, timeout: 180_000 })
  } catch {
    return catat(`MENUNGGU: transaksi ${hash} belum dikonfirmasi dalam 3 menit; putaran berikutnya tidak mengirim sampai selesai.`)
  }
  const biaya = struk.gasUsed * struk.effectiveGasPrice + (struk.l1Fee ?? 0n)
  if (struk.status === 'success') {
    tulisHitung({ gagalBeruntun: 0, terakhirGagal: 0 })
    const nomor = await baca.readContract({ ...k, functionName: 'nomorUpdate' })
    return catat(`UPDATE BERHASIL #${nomor}: tx ${hash}, gas ${struk.gasUsed}, biaya ${formatEther(biaya)} ETH, saldo sisa ${formatEther(saldo - biaya)} ETH.${hampirHabis}`)
  }
  const baru = { gagalBeruntun: h.gagalBeruntun + 1, terakhirGagal: Number(sekarang) }
  tulisHitung(baru)
  catat(`GAGAL: tx ${hash} ditolak di rantai (gas ${struk.gasUsed}/${batasGas}). Gagal beruntun: ${baru.gagalBeruntun}. Tidak diulang sebelum 30 menit.`)
  if (baru.gagalBeruntun >= MAKS_GAGAL) {
    writeFileSync(BERKAS_BERHENTI, `${new Date().toISOString()} ${MAKS_GAGAL} transaksi gagal berturut-turut (terakhir ${hash})\n`)
    catat(`BERHENTI TOTAL: ${MAKS_GAGAL} transaksi gagal berturut-turut. Berkas penjaga.berhenti dibuat.`)
  }
}

putaran().catch((e) => {
  // Pesan galat tidak pernah memuat kunci (viem tidak mencantumkan kunci di pesan galat).
  catat(`GALAT: ${alasanTolak(e)}`)
  process.exitCode = 1
})
