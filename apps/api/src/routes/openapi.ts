import { Hono } from 'hono'
import type { AppEnv } from '../tipos'
import { openapi } from '../openapi'

/** Serve o documento OpenAPI da API. */
export const openapiRoutes = new Hono<AppEnv>()

openapiRoutes.get('/openapi.json', (c) => c.json(openapi))
