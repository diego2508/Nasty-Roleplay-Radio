const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const target = path.resolve(__dirname, '../public/instalador')
const binary = fs.readFileSync(
  path.join(__dirname, 'dist', 'CentralVoz-Instalar.exe'),
)
if (binary[0] !== 77 || binary[1] !== 90) throw Error('Instalador inválido')
const sha256 = crypto.createHash('sha256').update(binary).digest('hex')
fs.mkdirSync(target, { recursive: true })
const size = 20 * 1024 * 1024
const count = Math.ceil(binary.length / size)
for (let i = 0; i < count; i++) {
  fs.writeFileSync(
    path.join(target, i + '.bin'),
    binary.subarray(i * size, (i + 1) * size),
  )
}
for (const name of fs.readdirSync(target)) {
  if (/^\d+\.bin$/.test(name) && parseInt(name) >= count)
    fs.unlinkSync(path.join(target, name))
}
fs.writeFileSync(
  path.join(target, 'info.json'),
  JSON.stringify({ count, size: binary.length, sha256 }),
)
console.log({ count, size: binary.length, sha256 })
