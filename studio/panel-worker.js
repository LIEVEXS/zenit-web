// El panel es una web estática; lo único que pasa por aquí es /api/panel/visitas, que va por un enlace interno a «zenit-contactos».
export default {
  fetch(req, env) {
    if (new URL(req.url).pathname === '/api/panel/visitas') return env.CONTACTOS.fetch(req)
    return env.ASSETS.fetch(req)
  },
}
