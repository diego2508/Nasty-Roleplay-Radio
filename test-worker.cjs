const { unstable_dev } = require('wrangler')
const { spawn } = require('node:child_process')
async function run() {
  const INITIAL = JSON.stringify({
    next: 6,
    rooms: ['Central', 'Policía', 'Bomberos', 'Salud', 'Coordinación'].map(
      (name, i) => ({ name, id: i + 1, pin: '' }),
    ),
  })
  const w = await unstable_dev('worker.mjs', {
    config: 'wrangler.jsonc',
    local: true,
    persist: false,
    vars: { ADMIN: 'test-admin', MEMBER: '12345678', INITIAL },
  })
  try {
    const child = spawn(process.execPath, ['test.cjs'], {
      stdio: 'inherit',
      env: { ...process.env, TEST_CLOUD: `http://${w.address}:${w.port}` },
    })
    const [code] = await require('node:events').once(child, 'exit')
    process.exitCode = code
  } finally {
    await w.stop()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
