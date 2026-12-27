function hex(value) {
  if (!/^[\da-f]{2}(?:\s+[\da-f]{2}){3}$/i.test(value ?? '')) throw Error('Expected four hex bytes')
  return value.split(/\s+/).reverse().join('').replace(/^0+(?=..)/, '').toUpperCase()
}

export function parseIR(text) {
  const records = []
  let record = Object.create(null)
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(#|$)/.test(line)) continue
    const i = line.indexOf(':')
    if (i < 1) throw Error('Invalid line in IR file')
    const key = line.slice(0,i).trim()
    if (key === 'name') {
      record = Object.create(null)
      records.push(record)
    }
    record[key] = line.slice(i+1).trim()
  }
  if (!records.length) throw Error('No IR buttons found')
  return records.map(({name,type,protocol,address,command,frequency,duty_cycle,data}, i) => {
    try {
      if (!name) throw Error('Missing name')
      if (type === 'parsed' && /^[a-z][a-z0-9_-]{0,30}$/i.test(protocol || '')) {
        return {name,type,protocol,address:hex(address),command:hex(command)}
      }
      if (type === 'raw') {
        const timings = data?.split(/\s+/)
        const duty = Math.round(Number(duty_cycle)*100)
        if (!/^\d+$/.test(frequency) || +frequency < 10000 || +frequency > 1000000 ||
            !(duty >= 1 && duty <= 100) || !timings || timings.length > 1024 ||
            !timings.every(t => /^\d+$/.test(t) && +t > 0 && +t <= 4294967295))
          throw Error('Invalid raw signal')
        return {name,type,frequency:+frequency,duty,timings:timings.map(Number)}
      }
      throw Error('Invalid type or protocol')
    } catch (error) {
      throw Error((name || 'Button '+(i+1)) + ' — ' + error.message)
    }
  })
}

const aliases = {
  power:'pwr onoff power_toggle', input:'source inputs tvvideo', home:'smartcasthome',
  up:'north',down:'south dn',left:'west',right:'east',ok:'enter select center confirm',
  upleft:'leftup nw',upright:'rightup ne',downleft:'leftdown sw',downright:'rightdown se',
  volup:'volumeup vol+ volume+ v+ volplus', voldown:'volumedown voldn vol- volume- v- volminus',
  chup:'chnext channelup ch+ channel+ prog+', chdown:'chprev chdn channeldown ch- channel- prog-',
  recall:'prevch previouschannel last',back:'return',mute:'volmute',cc:'captions subtitles',
  rewind:'rew rev',forward:'ff fastforward fwd',dash:'- _'
}
const normalize = s => s === '_' ? s : s.toLowerCase().replace(/[ _.]/g,'').replace(/-(?=\w)/g,'')
const lookup = new Map()
for (const [role,list] of Object.entries(aliases))
  for (const name of [role,...list.split(' ')]) lookup.set(normalize(name),role)

export const groups = [
  ['top','input home power'], ['tools','menu info exit'],
  ['pad','upleft up upright left ok right downleft down downright'],
  ['sound','volup mute chup voldown back chdown'],
  ['media','rewind play forward previous pause next stop'],
  ['digits','1 2 3 4 5 6 7 8 9 dash 0 recall']
]
export function layout(signals) {
  const remaining = new Set(signals)
  const buttons = new Map()
  for (const signal of signals) {
    const key = normalize(signal.name)
    const role = lookup.get(key) ?? key
    if (!buttons.has(role)) buttons.set(role, signal)
  }
  const sections = []
  for (const [id,roles] of groups) {
    const slots = roles.split(' ')
    const present = slots.filter(role => buttons.has(role))
    if (!present.length || (id === 'pad' && !['up','left','right','down'].every(r=>buttons.has(r)))) continue
    const items = present.map(role => {
      const signal = buttons.get(role)
      remaining.delete(signal)
      return {role,signal,slot:slots.indexOf(role)}
    })
    sections.push({id,items})
  }
  if (remaining.size) sections.push({id:'extra',items:Array.from(remaining,signal=>({signal}))})
  return sections
}
