// Dice qué textos de Sanity siguen en inglés en el panel. Uso, dentro de studio/ y tras actualizar Sanity: node comprobar-idioma.mjs
// Lee los textos originales del programa y los compara con la traducción oficial y con idioma.ts. Si falta alguno, se añade en idioma.ts.
import {readdirSync, readFileSync} from 'node:fs'

const programa = new URL('./node_modules/sanity/lib/', import.meta.url)
const oficial = new URL('./node_modules/@sanity/locale-es-es/dist/', import.meta.url)
const traducidas = new Set(readFileSync(new URL('./idioma.ts', import.meta.url), 'utf8').match(/(?<=^ {2}')[^']+(?=':)/gm))
for (const f of readdirSync(oficial).filter((n) => n.endsWith('.js') && n !== 'index.js'))
  for (const k of Object.keys((await import(new URL(f, oficial))).default)) traducidas.add(k)

// Los dos archivos que alimentan lo que se usa aquí: el panel (buscador, formularios, avisos) y sus listas y documentos.
const archivos = readdirSync(programa).filter((n) => /^(resources|search)-.*\.js$/.test(n)).map((n) => readFileSync(new URL(n, programa), 'utf8'))
const usados = archivos.filter((t) => t.includes('"about-dialog.version-info.copy-to-clipboard-button.copied-text"') || t.includes('"action.publish.live-edit.label"') || /^\s*"action\.delete\.disabled\.not-ready"/m.test(t))
const faltan = []
for (const t of usados)
  for (const [, clave, texto] of t.matchAll(/^\s*"([a-z][\w-]*(?:\.[\w-]+)+)":\s*"((?:[^"\\]|\\.)*)"/gm))
    if (!traducidas.has(clave) && /[a-z]{3}/i.test(texto.replace(/{{.*?}}/g, ''))) faltan.push(`${clave}: ${texto}`)

if (!usados.length) throw new Error('No encuentro los textos de Sanity: han cambiado de sitio y hay que revisar esta comprobación.')
console.log(faltan.length ? `Faltan ${faltan.length} por traducir:\n${faltan.join('\n')}` : `Todo en español (${traducidas.size} textos).`)
process.exitCode = faltan.length ? 1 : 0
