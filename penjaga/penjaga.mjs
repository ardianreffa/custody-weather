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
import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, fallback, formatEther, formatGwei, http, parseEther, parseGwei } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { base } from 'viem/chains'

const env = process.env
const FOLDER = env.PENJAGA_FOLDER || dirname(fileURLToPath(import.meta.url))
// Satu atau beberapa RPC dipisah koma. Yang pertama dipakai; kalau gagal/menolak (misalnya 429 "request limit
// reached" dari mainnet.base.org, temuan sesi 7D), otomatis pindah ke yang berikutnya.
const RPC_DAFTAR = (env.PENJAGA_RPC || 'https://base-rpc.publicnode.com,https://mainnet.base.org').split(',').map((s) => s.trim()).filter(Boolean)
const RPC = RPC_DAFTAR[0]
// PERIKSA_SAJA=1: uji kering. Semua pemeriksaan dijalankan dengan data sungguhan, hasilnya ditulis, tetapi
// TIDAK ADA transaksi yang dikirim dan berkas penanda (penjaga.hitung/penjaga.berhenti) tidak diubah.
// Kunci tidak wajib: cukup PENJAGA_ALAMAT (alamat publik wallet bot).
const UJI = env.PERIKSA_SAJA === '1'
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

// Pemeriksaan yang TIDAK lulus. Mode biasa: dicatat lalu putaran selesai (fungsi mengembalikan true -> return).
// Mode uji kering: dicatat ke daftar, lalu pemeriksaan berikutnya TETAP dijalankan supaya semua terlihat.
const tidakLulus = []
function tahan(pesan) {
  if (!UJI) { catat(pesan); return true }
  tidakLulus.push(pesan)
  console.log(`  [X] ${pesan}`)
  return false
}
const lulus = (pesan) => { if (UJI) console.log(`  [v] ${pesan}`) }

async function putaran() {
  if (UJI) console.log(`UJI KERING (PERIKSA_SAJA=1): membaca data sungguhan, TIDAK mengirim transaksi. RPC: ${RPC_DAFTAR.join(' -> ')}`)
  // 0. Berhenti total?
  if (existsSync(BERKAS_BERHENTI)) {
    if (tahan(`BERHENTI: ${readFileSync(BERKAS_BERHENTI, 'utf8').trim()} — periksa log, lalu hapus berkas penjaga.berhenti untuk melanjutkan.`)) return
  } else lulus('tidak ada berkas penjaga.berhenti')
  // 1. Pengaturan
  const adaKunci = /^0x[0-9a-fA-F]{64}$/.test(env.PENJAGA_KUNCI || '')
  if (!adaKunci && !UJI) throw new Error('PENJAGA_KUNCI belum diisi atau bentuknya salah (isi lewat isi-rahasia.sh).')
  if (!/^0x[0-9a-fA-F]{40}$/.test(INDEKS || '')) throw new Error('PENJAGA_INDEKS (alamat IndeksCuaca) belum diisi.')
  const akun = adaKunci ? privateKeyToAccount(env.PENJAGA_KUNCI) : null
  const ALAMAT_DIHARAPKAN = env.PENJAGA_ALAMAT || ''
  if (ALAMAT_DIHARAPKAN && !/^0x[0-9a-fA-F]{40}$/.test(ALAMAT_DIHARAPKAN)) throw new Error('PENJAGA_ALAMAT bentuknya salah.')
  // Pengaman: kalau PENJAGA_ALAMAT diisi, kunci harus milik alamat itu (mencegah salah tempel kunci wallet lain).
  if (akun && ALAMAT_DIHARAPKAN && akun.address.toLowerCase() !== ALAMAT_DIHARAPKAN.toLowerCase()) {
    throw new Error(`kunci yang tersimpan milik ${akun.address}, bukan PENJAGA_ALAMAT ${ALAMAT_DIHARAPKAN}. Jalankan ulang isi-rahasia.sh dengan kunci wallet bot.`)
  }
  const alamat = akun ? akun.address : ALAMAT_DIHARAPKAN
  if (!alamat) throw new Error('uji kering tanpa kunci butuh PENJAGA_ALAMAT (alamat wallet bot).')
  // Bacaan readContract digabung jadi satu permintaan (multicall) dan RPC cadangan dipakai otomatis, supaya
  // tidak terkena batas permintaan RPC publik. Jeda polling 2 detik: blok Base 0,2 detik, dan menanyakan struk
  // tiap 0,5 detik (bawaan viem untuk blok 0,2 detik) selama 3 menit = 360 permintaan, terlalu banyak.
  const transportBaca = fallback(RPC_DAFTAR.map((u) => http(u, { timeout: 30_000, retryCount: 2 })))
  const baca = createPublicClient({ chain: base, transport: transportBaca, batch: { multicall: true }, pollingInterval: 2_000 })
  const chainId = await baca.getChainId()
  if (chainId !== 8453) throw new Error(`jaringan bukan Base (chainId ${chainId}).`)
  const k = { address: INDEKS, abi }
  if (UJI) {
    const kode = await baca.getCode({ address: INDEKS })
    if (!kode || kode === '0x') throw new Error(`tidak ada kontrak di ${INDEKS}.`)
    lulus(`jaringan Base (8453), kontrak IndeksCuaca ada di ${INDEKS}; wallet bot ${alamat}${akun ? '' : ' (tanpa kunci)'}`)
  }

  // 2. Masih ada transaksi bot yang menunggu? Jangan kirim yang baru.
  const [nonceAkhir, nonceTunggu] = await Promise.all([
    baca.getTransactionCount({ address: alamat, blockTag: 'latest' }),
    baca.getTransactionCount({ address: alamat, blockTag: 'pending' }),
  ])
  if (nonceTunggu > nonceAkhir) {
    if (tahan(`LEWATI: transaksi sebelumnya masih menunggu (nonce ${nonceAkhir}→${nonceTunggu}).`)) return
  } else lulus(`tidak ada transaksi menunggu (nonce ${nonceAkhir})`)

  // 3. Saldo
  const saldo = await baca.getBalance({ address: alamat })
  if (saldo < SALDO_MIN) {
    if (tahan(`PERINGATAN SALDO: ${formatEther(saldo)} ETH < ambang ${formatEther(SALDO_MIN)} ETH. Bot BERHENTI mengirim sampai wallet ${alamat} diisi.`)) return
  } else lulus(`saldo ${formatEther(saldo)} ETH >= ambang ${formatEther(SALDO_MIN)} ETH`)
  const hampirHabis = saldo < SALDO_MIN * 3n ? ` (PERINGATAN: saldo menipis ${formatEther(saldo)} ETH)` : ''

  // 4. Jam dan aturan kontrak (semua membaca, gratis)
  const blok = await baca.getBlock({ blockTag: 'latest' })
  const sekarang = blok.timestamp
  const [terakhir, jeda, tutup] = await Promise.all([
    baca.readContract({ ...k, functionName: 'waktuUpdateTerakhir' }),
    baca.readContract({ ...k, functionName: 'JEDA_UPDATE' }),
    baca.readContract({ ...k, functionName: 'bursaTutup', args: [sekarang] }),
  ])
  if (UJI) console.log(`  (blok ${blok.number}, jam rantai ${jam(sekarang)}, update terakhir: ${terakhir === 0n ? 'belum pernah' : jam(terakhir)})`)
  if (terakhir !== 0n && sekarang < terakhir + jeda) {
    if (tahan(`LEWATI: belum 30 menit (boleh mulai ${jam(terakhir + jeda)}).${hampirHabis}`)) return
  } else lulus(terakhir === 0n ? 'jeda 30 menit: belum pernah ada update, boleh' : 'jeda 30 menit sudah lewat')
  if (tutup) {
    if (tahan(`LEWATI: akhir pekan, kontrak menolak update.${hampirHabis}`)) return
  } else lulus('bukan akhir pekan (Sabtu 00:00 – Senin 01:30 UTC)')

  // 5. Hemat: kalau update terakhir sudah "pasar tutup" dan feed masih diam, update baru pasti hasilnya sama
  //    ("Tidak diketahui"), jadi tidak perlu membayar gas. Aturan yang sama dengan kontrak: pasar buka kalau
  //    minimal MIN_FEED_BARU feed diperbarui dalam JENDELA_FEED_BARU terakhir.
  //    Update pertama (terakhir = 0) tidak pernah dilewati. Uji kering selalu menghitung feed sebagai info.
  const hematBerlaku = HEMAT && terakhir !== 0n && !(await baca.readContract({ ...k, functionName: 'pasarBuka' }))
  if (hematBerlaku || UJI) {
    const [n, minBaru, jendela] = await Promise.all(['jumlahSaham', 'MIN_FEED_BARU', 'JENDELA_FEED_BARU'].map((f) => baca.readContract({ ...k, functionName: f })))
    const daftar = await Promise.all(Array.from({ length: Number(n) }, (_, i) => baca.readContract({ ...k, functionName: 'saham', args: [BigInt(i)] })))
    const waktu = await Promise.all(daftar.map((s) => baca.readContract({ address: s.feed, abi: feedAbi, functionName: 'latestRoundData' }).then((r) => r[3]).catch(() => 0n)))
    const baru = waktu.filter((t) => t > 0n && t <= sekarang && sekarang - t <= jendela).length
    const pesan = `pasar menurut feed: ${baru} dari ${n} feed diperbarui dalam ${Number(jendela) / 60} menit terakhir (perlu ${minBaru})`
    if (BigInt(baru) < minBaru && hematBerlaku) {
      if (tahan(`LEWATI (hemat): pasar tutup menurut feed (${baru} feed baru < ${minBaru}); status tetap "Tidak diketahui".${hampirHabis}`)) return
    } else lulus(`${pesan}${BigInt(baru) < minBaru ? ' -> pasar tutup, tetapi mode hemat tidak berlaku (update pertama atau hemat mati)' : ' -> pasar buka'}`)
  }

  // 6. Harga gas
  const dasar = blok.baseFeePerGas ?? 0n
  if (dasar > MAKS_GWEI) {
    if (tahan(`LEWATI: harga gas dasar ${formatGwei(dasar)} gwei > batas ${formatGwei(MAKS_GWEI)} gwei.`)) return
  } else lulus(`harga gas dasar ${formatGwei(dasar)} gwei <= batas ${formatGwei(MAKS_GWEI)} gwei`)

  // 7. Jeda sesudah gagal
  const h = bacaHitung()
  if (h.gagalBeruntun > 0 && Number(sekarang) - h.terakhirGagal < JEDA_GAGAL) {
    if (tahan(`LEWATI: menunggu 30 menit sesudah transaksi gagal (gagal beruntun: ${h.gagalBeruntun}).`)) return
  } else lulus(`tidak sedang menunggu sesudah transaksi gagal (gagal beruntun: ${h.gagalBeruntun})`)

  // 8. Simulasi dan perkiraan gas (gratis). Kalau ditolak, tidak dikirim.
  let gas
  try {
    await baca.simulateContract({ ...k, functionName: 'update', account: alamat })
    gas = await baca.estimateContractGas({ ...k, functionName: 'update', account: alamat })
  } catch (e) {
    if (tahan(`LEWATI: simulasi update() ditolak: ${alasanTolak(e)}.`)) return
  }
  if (gas !== undefined) {
    if (gas > MAKS_GAS) {
      if (tahan(`PERINGATAN: perkiraan gas ${gas} > batas ${MAKS_GAS}; tidak dikirim.`)) return
    } else lulus(`simulasi update() lolos, perkiraan gas ${gas}`)
  }

  // Uji kering berhenti DI SINI, sebelum apa pun dikirim.
  if (UJI) {
    const putusan = tidakLulus.length
      ? `UJI KERING: TIDAK akan mengirim. Alasan pertama: ${tidakLulus[0]}`
      : `UJI KERING: semua pemeriksaan lulus; bot AKAN mengirim update() sekarang (perkiraan gas ${gas}, harga gas dasar ${formatGwei(dasar)} gwei).`
    catat(putusan)
    return
  }

  let batasGas = (gas * 125n) / 100n
  if (batasGas > MAKS_GAS) batasGas = MAKS_GAS
  // Khusus uji di fork lokal: memaksa batas gas kecil untuk menguji jalur "transaksi gagal".
  if (env.PENJAGA_UJI_PAKSA_GAS && /^http:\/\/(127\.0\.0\.1|localhost):/.test(RPC)) batasGas = BigInt(env.PENJAGA_UJI_PAKSA_GAS)

  // 9. Kirim (tanpa builder code). Transaksi dikirim lewat RPC pertama saja (tanpa ulang otomatis), supaya
  //    tidak ada kiriman ganda; kalau gagal, putaran berikutnya (5 menit lagi) mencoba lagi sesudah memeriksa ulang.
  const tulis = createWalletClient({ account: akun, chain: base, transport: http(RPC, { timeout: 60_000, retryCount: 0 }) })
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
