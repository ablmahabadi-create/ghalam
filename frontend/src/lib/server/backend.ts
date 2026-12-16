export const BACKEND_API_ORIGIN = process.env.API_ORIGIN ?? 'http://127.0.0.1:5000'

export function backendApiUrl(pathname: string, search = ''): string {
  const url = new URL(pathname, BACKEND_API_ORIGIN)
  url.search = search
  return url.toString()
}
