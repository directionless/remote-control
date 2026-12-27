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

export function remember(entries,entry) {
  return [entry,...entries.filter(old=>old.name!==entry.name || old.text!==entry.text)].slice(0,5)
}
