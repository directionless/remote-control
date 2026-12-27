import {resolveSource,remember,readLimited,checkFileSize} from './sources.mjs'
import {parseIR, layout} from './remote.mjs'
import {Flipper, commandFor} from './flipper.mjs'
const $ = id => document.getElementById(id)
// GitHub Pages can't send frame-ancestors, so refuse to run inside another
// site's frame, where clicks could be hijacked to send IR commands.
if (window.top !== window.self) {
  const link = Object.assign(document.createElement('a'),{href:location.href,target:'_blank',rel:'noopener noreferrer',textContent:'Open Relay in its own tab.'})
  document.querySelector('main').replaceChildren(link)
  throw Error('Relay will not run in a frame.')
}
const labels = {
  power:'⏻', up:'▲',down:'▼',left:'◀',right:'▶',ok:'OK',
  upleft:'↖',upright:'↗',downleft:'↙',downright:'↘',
  volup:'VOL +',voldown:'VOL −',chup:'CH +',chdown:'CH −',
  dash:'−',recall:'Recall',home:'Home',play:'▶',pause:'Ⅱ',stop:'■',forward:'▶▶',rewind:'◀◀'
}
let device, busy = false
const report = message => $('status').textContent = message

async function press(signal,button) {
  if (busy) return
  button.classList.add('pressed')
  setTimeout(()=>button.classList.remove('pressed'),130)
  $('command').textContent = commandFor(signal)
  if (!device) return report(signal.name+' · Preview only')
  busy = true
  try {
    await device.send(signal)
    report(signal.name+' · Command sent')
  } catch (error) {
    await device?.close()
    report(error.message)
  } finally { busy = false }
}

function load(name,text) {
  const signals = parseIR(text)
  $('model').textContent = name.replace(/\.ir$/i,'').replaceAll('_',' ')
  $('count').textContent = signals.length+' buttons · Flipper IR'
  $('remote').replaceChildren()
  for (const {id,items} of layout(signals)) {
    const group = document.createElement('div')
    group.className = id
    for (const {signal,role,slot} of items) {
      const b = document.createElement('button')
      b.title = signal.name
      b.setAttribute('aria-label',signal.name)
      b.dataset.key = role ?? ''
      b.textContent = Object.hasOwn(labels,role) ? labels[role] : signal.name.replaceAll('_',' ')
      if (['pad','digits','sound'].includes(id)) b.style.gridArea = (1+Math.floor(slot/3))+' / '+(slot%3+1)
      b.onclick = ()=>press(signal,b)
      group.append(b)
    }
    $('remote').append(group)
  }
  $('command').textContent = ''
  report(device ? 'Ready' : 'Press a button to inspect its signal.')
}

const storageKey = 'relay:recent:' + location.pathname
let entries = []
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (Array.isArray(saved)) entries = saved.filter(e=>typeof e?.name==='string' && typeof e.text==='string').slice(0,5)
} catch { /* History is optional. */ }

function renderHistory() {
  $('history').hidden = !entries.length
  $('recent').replaceChildren(new Option('Recent remotes',''))
  entries.forEach(({name},i)=>$('recent').add(new Option(name,String(i))))
}

function saveHistory() {
  renderHistory()
  try {
    if (entries.length) localStorage.setItem(storageKey,JSON.stringify(entries))
    else localStorage.removeItem(storageKey)
  } catch {
    $('notice').textContent = 'Browser storage unavailable or full. History changes are temporary.'
  }
}

let revision = 0
async function openRemote(read,rememberLoad=true) {
  const id = ++revision
  $('notice').textContent = 'Loading…'
  try {
    const entry = await read()
    if (id !== revision) return
    load(entry.name,entry.text)
    $('notice').textContent = ''
    if (rememberLoad) {
      entries = remember(entries,entry)
      saveHistory()
      $('urlForm').hidden = true
      $('link').setAttribute('aria-expanded','false')
      $('url').value = ''
    }
  } catch (error) {
    if (id === revision) $('notice').textContent = 'Could not load remote. '+error.message
  }
}

async function download({name,url}) {
  let response
  try {
    response = await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
  } catch {
    throw Error('Check the link and connection. If the host blocks browser access, download the file and open it locally.')
  }
  if (!response.ok) throw Error('HTTP '+response.status+' — check the file link.')
  return {name,text:await readLimited(response)}
}

$('link').onclick = ()=>{
  const form = $('urlForm')
  form.hidden = !form.hidden
  $('link').setAttribute('aria-expanded',String(!form.hidden))
  if (!form.hidden) $('url').focus()
}
$('urlForm').onsubmit = event=>{
  event.preventDefault()
  openRemote(()=>download(resolveSource($('url').value)))
}
$('recent').onchange = event=>{
  const entry = entries[event.target.value]
  if (entry) openRemote(()=>entry)
}
$('clear').onclick = ()=>{
  entries = []
  $('notice').textContent = ''
  saveHistory()
}
$('open').onclick = ()=>$('file').click()
$('file').onchange = event=>{
  const file = event.target.files[0]
  if (file) openRemote(async()=>{
    checkFileSize(file)
    return {name:file.name,text:await file.text()}
  })
  event.target.value = ''
}
const connect = $('connect')
if (!navigator.serial) {
  connect.disabled = true
  $('hint').textContent = 'For USB, open this page in desktop Chrome or Edge.'
}
function disconnected() {
  device = null
  connect.textContent = 'Connect Flipper Zero'
  $('mode').textContent = 'Preview'
  report('Disconnected')
}
connect.onclick = async () => {
  connect.disabled = true
  let candidate
  try {
    if (device) return await device.close()
    const port = await navigator.serial.requestPort({filters:[{usbVendorId:0x0483,usbProductId:0x5740}]})
    candidate = new Flipper(port,disconnected)
    report('Waiting for Flipper…')
    await candidate.connect()
    device = candidate
    connect.textContent = 'Disconnect'
    $('mode').textContent = 'USB · Live'
    report('Ready')
  } catch (error) {
    await candidate?.close()
    report(error.message)
  } finally { connect.disabled = false }
}
const keys = {ArrowUp:'up',ArrowDown:'down',ArrowRight:'right',ArrowLeft:'left',Enter:'ok',Escape:'back',m:'mute'}
document.addEventListener('keydown',event=>{
  if (event.target.matches('input,select,form button,a[href]')) return
  if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
  if (event.key==='Enter' && event.target.matches('button:focus-visible')) return
  const role = keys[event.key] ?? (/^\d$/.test(event.key) ? event.key : null)
  if (!role) return
  const button = document.querySelector('[data-key="'+role+'"]')
  if (button) {
    event.preventDefault()
    if (!event.repeat) button.click()
  }
})
renderHistory()
if (entries.length) await openRemote(()=>entries[0],false)
