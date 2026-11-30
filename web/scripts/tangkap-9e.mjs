// UJI TAMPILAN SESI 9E — MODE MAINNET dengan WALLET TIRUAN (window.ethereum palsu di peramban, TANPA kunci).
// Wallet tiruan tidak pernah mengirim apa pun ke blockchain: semua permintaan wallet dijawab di dalam halaman.
// Situs hanya MEMBACA Base lewat RPC publik. Chromium Playwright tanpa layar, profil kosong baru tiap skenario.
// Skenario:
//  A. wallet di Ethereum, permintaan pindah DITOLAK  -> peringatan jaringan + pesan "not approved" saat tombol ditekan
//  B. wallet di Base, atomic "ready"                 -> teks upgrade EIP-7702 di baris status
//  C. wallet di Base, wallet_sendCalls menjawab -32602 -> pesan "did not accept" + pesan asli wallet
//  D. wallet di Ethereum, permintaan pindah DISETUJUI -> pindah dulu, lalu (di sini) -32602 dari wallet tiruan
// Pemakaian: (dari web/) npx vite --mode mainnet --port 5174, lalu node scripts/tangkap-9e.mjs
// Hasil: tangkapan/sesi-9e/*.png dan hasil.json. Keluar dengan kode 1 kalau ada pemeriksaan yang gagal.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALAMAT = process.env.ALAMAT_MAINNET ?? 'http://127.0.0.1:5174/'
const LOKAL = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
const RPC_BACA = /^https:\/\/(mainnet\.base\.org|base-rpc\.publicnode\.com)(\/|$)/
if (!LOKAL.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)
const boleh = (url) => LOKAL.test(url) || url.startsWith('data:') || url.startsWith('blob:') || RPC_BACA.test(url)

// Alamat yang memegang USDC di Base (Hub Aave), hanya supaya tombol Setor aktif saat dibaca. Tidak ada kunci.
const AKUN = '0xa4d5947Eb727A052bae69C593FfC84247EC9864E'

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', 'sesi-9e')
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ headless: true })
const hasil = []
const gagal = []
const cek = (nama, ok, rinci = '') => {
  hasil.push({ nama, ok, rinci })
  if (!ok) gagal.push(`${nama} ${rinci}`)
  console.log(ok ? 'OK  ' : 'GAGAL', nama, rinci)
}

/** Wallet tiruan EIP-1193, dipasang sebelum situs dimuat. */
function walletTiruan(o) {
  let chain = o.chainAwal
  const pendengar = {}
  const catatan = []
  window.__catatanWallet = catatan
  const emit = (ev, x) => (pendengar[ev] ?? []).forEach((f) => f(x))
  window.ethereum = {
    isMetaMask: false,
    on: (ev, f) => ((pendengar[ev] ??= []).push(f), window.ethereum),
    removeListener: (ev, f) => ((pendengar[ev] = (pendengar[ev] ?? []).filter((g) => g !== f)), window.ethereum),
    async request({ method, params }) {
      catatan.push(method)
      switch (method) {
        case 'eth_chainId':
          return chain
        case 'eth_accounts':
        case 'eth_requestAccounts':
          return [o.akun]
        case 'wallet_requestPermissions':
          return [{ parentCapability: 'eth_accounts' }]
        case 'wallet_getCapabilities':
          return { [chain]: { atomic: { status: o.atomik } }, '0x2105': { atomic: { status: o.atomik } } }
        case 'wallet_switchEthereumChain':
          if (o.pindah === 'tolak') throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
          chain = params[0].chainId
          setTimeout(() => emit('chainChanged', chain), 10)
          return null
        case 'wallet_sendCalls':
        case 'eth_sendTransaction':
          throw Object.assign(new Error('Invalid parameters were provided to the RPC method.'), { code: -32602 })
        default:
          throw Object.assign(new Error(`Unsupported: ${method}`), { code: 4200 })
      }
    },
  }
}

async function skenario(nama, opsi, bahasa = 'en', lebar = 1440) {
  const ponsel = lebar <= 480
  const ctx = await browser.newContext({ viewport: { width: lebar, height: ponsel ? 844 : 900 }, isMobile: ponsel, hasTouch: ponsel, reducedMotion: 'reduce' })
  await ctx.addInitScript((b) => localStorage.setItem('cuaca-bahasa', b), bahasa)
  await ctx.addInitScript(walletTiruan, { akun: AKUN, ...opsi })
  const ditolak = new Set()
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (!boleh(url)) {
      ditolak.add(new URL(url).origin)
      return route.abort()
    }
    return route.continue()
  })
  const page = await ctx.newPage()
  await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
  // Membuka halaman TIDAK boleh meminta pindah jaringan.
  await page.waitForTimeout(1500)
  cek(`${nama}: tidak ada permintaan pindah jaringan saat halaman dibuka`, !(await page.evaluate(() => window.__catatanWallet.includes('wallet_switchEthereumChain'))))
  await page.getByTestId('tombol-hubungkan').first().click()
  await page.getByTestId('pilih-injected').click()
  await page.getByTestId('status-atomik').first().waitFor({ timeout: 20_000 })
  return { ctx, page, ditolak }
}

async function isiDanSetor(page) {
  await page.getByTestId('tab-setor').click().catch(() => {})
  const masukan = page.getByTestId('masukan-setor')
  await masukan.waitFor({ timeout: 30_000 })
  await masukan.fill('1')
  await page.getByTestId('tombol-setor').click()
  await page.waitForFunction(() => {
    const e = document.querySelector('[data-testid="hasil-setor"]')
    return e && e.getAttribute('data-pesan') !== ''
  }, null, { timeout: 60_000 })
  return page.getByTestId('hasil-setor').innerText()
}

// ---- A
{
  const { ctx, page, ditolak } = await skenario('A', { chainAwal: '0x1', pindah: 'tolak', atomik: 'supported' })
  const status = await page.getByTestId('status-jaringan').first().innerText()
  cek('A: peringatan jaringan', status === 'Wrong network: Ethereum. This site only works on Base.', status)
  await page.screenshot({ path: join(folder, 'A-jaringan-salah.png') })
  const teks = await isiDanSetor(page)
  cek('A: pesan pindah ditolak', teks.includes('The switch to Base was not approved. Switch your wallet to Base and try again.'), teks)
  const c = await page.evaluate(() => window.__catatanWallet)
  cek('A: tidak ada kiriman ke wallet', !c.includes('wallet_sendCalls') && !c.includes('eth_sendTransaction'))
  await page.getByTestId('hasil-setor').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(folder, 'A-pindah-ditolak.png') })
  cek('A: tanpa permintaan ke luar daftar', ditolak.size === 0, [...ditolak].join(','))
  await ctx.close()
}
// ---- A (Indonesia, ponsel)
{
  const { ctx, page } = await skenario('A-id', { chainAwal: '0x89', pindah: 'tolak', atomik: 'supported' }, 'id', 390)
  const status = await page.getByTestId('status-jaringan').first().innerText()
  cek('A-id: peringatan jaringan', status === 'Jaringan salah: Polygon. Situs ini hanya bekerja di Base.', status)
  await page.getByTestId('status-jaringan').first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(folder, 'A-id-390.png') })
  await ctx.close()
}
// ---- B
for (const [bahasa, lebar] of [['en', 1440], ['id', 390]]) {
  const { ctx, page } = await skenario(`B-${bahasa}`, { chainAwal: '0x2105', pindah: 'setuju', atomik: 'ready' }, bahasa, lebar)
  const up = page.getByTestId('status-upgrade').first()
  await up.waitFor({ timeout: 20_000 })
  const t = await up.innerText()
  cek(`B-${bahasa}: teks upgrade`, bahasa === 'en' ? t.startsWith('Your wallet reports that it must upgrade your account (EIP-7702)') : t.startsWith('Wallet Anda melaporkan bahwa akun Anda harus di-upgrade (EIP-7702)'), t.slice(0, 60))
  cek(`B-${bahasa}: tanpa peringatan jaringan`, (await page.getByTestId('status-jaringan').count()) === 0)
  const luber = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  cek(`B-${bahasa}: tidak meluber ke samping`, !luber)
  await up.scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(folder, `B-upgrade-${bahasa}-${lebar}.png`) })
  await ctx.close()
}
// ---- C dan D
for (const [nama, opsi] of [
  ['C', { chainAwal: '0x2105', pindah: 'setuju', atomik: 'supported' }],
  ['D', { chainAwal: '0x1', pindah: 'setuju', atomik: 'supported' }],
]) {
  const { ctx, page } = await skenario(nama, opsi)
  const teks = await isiDanSetor(page)
  const c = await page.evaluate(() => window.__catatanWallet)
  if (nama === 'D') {
    cek('D: pindah diminta lalu paket dikirim', c.indexOf('wallet_switchEthereumChain') > -1 && c.indexOf('wallet_switchEthereumChain') < c.indexOf('wallet_sendCalls'), c.filter((m) => m.startsWith('wallet_')).join(','))
    cek('D: peringatan jaringan hilang sesudah pindah', (await page.getByTestId('status-jaringan').count()) === 0)
  }
  if (c.includes('wallet_sendCalls')) {
    cek(`${nama}: pesan wallet tidak menerima`, teks.includes('Your wallet did not accept the request. Check that your wallet is on Base, then try again. The wallet’s own message is below.'), teks)
    cek(`${nama}: pesan asli wallet tetap tampil`, /Invalid parameters were provided to the RPC method/.test(teks), teks)
    cek(`${nama}: teks lama tidak dipakai`, !teks.includes('could not identify'))
  } else cek(`${nama}: sampai ke wallet (simulasi tidak menghentikan)`, false, teks)
  await page.getByTestId('hasil-setor').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(folder, `${nama}-32602.png`) })
  await ctx.close()
}

await browser.close()
writeFileSync(join(folder, 'hasil.json'), JSON.stringify({ hasil, gagal }, null, 2))
console.log(gagal.length ? `\n${gagal.length} GAGAL` : '\nSEMUA OK')
process.exit(gagal.length ? 1 : 0)
