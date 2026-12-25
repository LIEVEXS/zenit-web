-- Contactos de la web de Inmobiliaria Zenit (Cloudflare D1 «zenit-contactos», datos en la UE). 24/12/2026
-- Cada mensaje se guarda ANTES de avisar. Se borra solo a los 12 meses. No se guarda la IP.
CREATE TABLE IF NOT EXISTS contactos (
  id TEXT PRIMARY KEY,                 -- lo genera el navegador: si se pulsa dos veces, no se duplica
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  formulario TEXT NOT NULL,            -- contacto · vender · visita · alquiler
  idioma TEXT NOT NULL DEFAULT 'es',
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  mensaje TEXT NOT NULL DEFAULT '',
  datos TEXT NOT NULL DEFAULT '{}',    -- JSON: referencia, propiedad, día, hora, localidad, tipo, operación
  sitio TEXT NOT NULL DEFAULT '',      -- dominio desde el que se envió
  spam INTEGER NOT NULL DEFAULT 0,     -- 1 = cayó en la trampa para robots: se guarda, pero no avisa
  avisado TEXT,                        -- cuándo salió el aviso (vacío = pendiente, se reintenta)
  avisado_a TEXT,                      -- oficina · respaldo
  intentos INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS contactos_creado ON contactos(creado);
CREATE INDEX IF NOT EXISTS contactos_pendientes ON contactos(avisado, spam);
