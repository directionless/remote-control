export function resolveSource(input) {
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.username || url.password)
    throw Error('Use a public HTTPS link.')
  url.hash = ''
  if (url.hostname === 'github.com') {
    const match = url.pathname.match(/^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)/)
    if (!match) throw Error('Open an individual .ir file on GitHub and copy its address.')
    url.hostname = 'raw.githubusercontent.com'
    url.pathname = '/' + match[1] + '/' + match[2]
    url.search = ''
  }
  const name = decodeURIComponent(url.pathname.split('/').pop()) || url.hostname
  return {url:url.href,name}
}

// Real IR files are a few KB; this keeps a huge response from freezing the tab.
export const maxBytes = 1024*1024
const tooLarge = () => Error('File too large (over 1 MB).')

export async function readLimited(response,limit=maxBytes) {
  if (+response.headers.get('content-length') > limit) throw tooLarge()
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const {done,value} = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw tooLarge()
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer())
}

export function checkFileSize(file,limit=maxBytes) {
  if (file.size > limit) throw tooLarge()
}

export function remember(entries,entry) {
  return [entry,...entries.filter(old=>old.name!==entry.name || old.text!==entry.text)].slice(0,5)
}
