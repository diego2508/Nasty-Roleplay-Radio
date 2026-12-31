const fs = require('node:fs')
const crypto = require('node:crypto')
const dir = process.env.DATA_DIR || 'privado'
const db = JSON.parse(fs.readFileSync(dir + '/central.json'))
require('./radios.cjs').upgrade(db)
const file = dir + '/nube.json'
const key = () => crypto.randomBytes(20).toString('base64url')
const config = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file))
  : { ADMIN: key(), MEMBER: key() }
const { departments, rooms, next } = db
config.INITIAL = JSON.stringify({ departments, rooms, next })
if (Buffer.byteLength(config.INITIAL) > 5000)
  throw Error(
    'Configuración inicial demasiado grande para una variable de Cloudflare.',
  )
fs.writeFileSync(file, JSON.stringify(config, null, 2))
if (process.argv.includes('--show'))
  console.log(
    `Clave de acceso: ${config.MEMBER}\nClave de administración: ${config.ADMIN}`,
  )
