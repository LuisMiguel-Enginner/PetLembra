export default defineEventHandler((event) => {
  const base = useRuntimeConfig(event).apiBase as string
  const url = getRequestURL(event)
  return proxyRequest(event, base + url.pathname.replace(/^\/api\/v1/, '') + url.search)
})
