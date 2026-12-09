// Datos del proyecto de Sanity. Se leen de .env (SANITY_STUDIO_PROJECT_ID y SANITY_STUDIO_DATASET); ver .env.example.
export const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'PON_AQUI_EL_PROJECT_ID'
export const dataset = process.env.SANITY_STUDIO_DATASET || 'production'
export const apiVersion = '2026-07-01'
