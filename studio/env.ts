// Datos del proyecto de Sanity. Se leen de .env (SANITY_STUDIO_PROJECT_ID y SANITY_STUDIO_DATASET); ver .env.example.
export const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'l4lwtyrz'
export const dataset = process.env.SANITY_STUDIO_DATASET || 'production'
export const apiVersion = '2026-07-01'
// Dónde se ve hoy la web nueva. Cuando se estrene en www.inmobiliariazenit.com, se cambia aquí.
const WEB = 'https://zenit-inmobiliaria.pages.dev'
export const enlaceWeb = (ref: string) => `${WEB}/es/propiedad/${encodeURIComponent(ref)}/`
