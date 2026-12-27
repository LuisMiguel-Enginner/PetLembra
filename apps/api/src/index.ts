import { createApp } from './app'
import type { Env } from './env'
import { processarExpurgosPendentes } from './lib/expurgo'

const app = createApp()

/** Ponto de entrada do Cloudflare Worker e rotina noturna de expurgo elegível. */
export default {
  fetch: app.fetch,
  scheduled(_evento: ScheduledController, env: Env, contexto: ExecutionContext) {
    contexto.waitUntil(
      processarExpurgosPendentes(env).then((total) => {
        console.log(JSON.stringify({ evento: 'expurgos_agendados', total }))
      })
    )
  }
}
