// Membuat file ABI untuk web dari hasil `forge build` atas kontrak yang DIKUNCI (src/, tanda v1-dikunci).
// Jalankan dari folder web/:  npm run abi
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const akar = new URL('../../', import.meta.url).pathname
const beda = execSync('git diff --name-only v1-dikunci -- src', { cwd: akar }).toString().trim()
if (beda) throw new Error(`src/ berbeda dari v1-dikunci: ${beda}`)
execSync('forge build --silent', { cwd: akar, env: { ...process.env, PATH: `${process.env.PATH}:${process.env.HOME}/.foundry/bin` } })

for (const [kontrak, nama] of [['IndeksCuaca', 'indeksAbi'], ['PintuCuaca', 'pintuAbi']]) {
  const json = JSON.parse(readFileSync(`${akar}out/${kontrak}.sol/${kontrak}.json`, 'utf8'))
  const isi = `// DIBUAT OTOMATIS oleh scripts/buat-abi.mjs dari src/${kontrak}.sol (tanda git v1-dikunci). Jangan diubah tangan.\nexport const ${nama} = ${JSON.stringify(json.abi, null, 2)} as const\n`
  writeFileSync(new URL(`../src/abi/${kontrak}.ts`, import.meta.url), isi)
  console.log(`src/abi/${kontrak}.ts: ${json.abi.length} butir`)
}
