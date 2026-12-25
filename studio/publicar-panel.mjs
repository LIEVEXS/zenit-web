// Publica el panel en su dirección propia: https://zenit-panel.<cuenta>.workers.dev (sin el marco en inglés de Sanity).
// Uso, dentro de studio/:  node publicar-panel.mjs          (con --solo-construir no sube nada)
import {execSync} from 'node:child_process'
import {readFileSync, rmSync, writeFileSync} from 'node:fs'

const carpeta = 'dist-panel'
const orden = (cmd, env = {}) => execSync(cmd, {stdio: 'inherit', env: {...process.env, ...env}})

rmSync(carpeta, {recursive: true, force: true})
orden(`npx sanity build ${carpeta} -y`, {SANITY_STUDIO_SUELTO: '1'})

// La página sale marcada como inglesa y el navegador ofrecería traducirla.
const portada = readFileSync(`${carpeta}/index.html`, 'utf8')
writeFileSync(`${carpeta}/index.html`, portada.replace('<html lang="en">', '<html lang="es">').replace('<title>Sanity Studio</title>', '<title>Zenit · Inmuebles</title>'))
const ficha = `${carpeta}/static/manifest.webmanifest`
writeFileSync(ficha, JSON.stringify({...JSON.parse(readFileSync(ficha, 'utf8')), name: 'Zenit · Inmuebles', short_name: 'Zenit', lang: 'es', start_url: '/inmuebles', display: 'standalone'}))

writeFileSync(
  `${carpeta}/_headers`,
  `/*
  X-Robots-Tag: noindex, nofollow
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`,
)
if (!process.argv.includes('--solo-construir')) {
  const env = {CLOUDFLARE_ACCOUNT_ID: '61faaf2a8613492ca006fb019da66371'}
  delete process.env.CLOUDFLARE_API_TOKEN
  orden(`npx wrangler deploy --config wrangler.jsonc`, env)
}
