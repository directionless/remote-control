import test from 'node:test'
import assert from 'node:assert/strict'
import {parseIR,layout} from './remote.mjs'
import {Flipper,commandFor} from './flipper.mjs'

const names = ['Power','Ch_prev','Prev_ch','Vol_up','Lamp']
const sample = parseIR(names.map((name,i)=>`name: ${name}
type: parsed
protocol: NEC
address: 12 00 00 00
command: 0${i} 00 00 00`).join('\n#\n'))
test('preserve all buttons and distinguish channel roles',()=>{
  assert.deepEqual(sample.map(s=>s.name),names)
  const items = layout(sample).flatMap(g=>g.items)
  assert.equal(items.length,names.length)
  assert.deepEqual(new Set(items.map(i=>i.signal)),new Set(sample))
  assert.equal(items.find(i=>i.role==='chdown').signal.name,'Ch_prev')
  assert.equal(items.find(i=>i.role==='recall').signal.name,'Prev_ch')
  assert.equal(commandFor(sample[0]),'ir tx NEC 12 00')
})
test('eight directions, aliases, duplicates and unknowns',()=>{
  const signals = 'Up Down Left Right Up_Left Up_Right Down_Left Down_Right Select Enter Lamp'.split(' ').map(name=>({name}))
  const [pad,extra] = layout(signals)
  assert.equal(pad.items.length,9)
  assert.equal(extra.items.length,2)
})
test('little endian and strict protocol tokens',()=>{
  const text = 'name: A\ntype: parsed\nprotocol: NECext\naddress: FF 01 00 00\ncommand: AB CD 00 00'
  assert.equal(commandFor(parseIR(text)[0]),'ir tx NECext 1FF CDAB')
  assert.throws(()=>parseIR(text.replace('NECext','NEC\rhelp')))
})
test('raw percent and timings',()=>{
  const text = 'name: A\ntype: raw\nfrequency: 38000\nduty_cycle: 0.33\ndata: 9000 4500 560'
  assert.equal(commandFor(parseIR(text)[0]),'ir tx RAW F:38000 DC:33 9000 4500 560')
  assert.throws(()=>parseIR(text+' -10'))
})
test('USB handshake, split prompts and command rejection',async()=>{
  let controller
  const writes = []
  const port = {
    async open(){}, async close(){},
    readable:new ReadableStream({start(c){controller=c}}),
    writable:new WritableStream({write(bytes){
      writes.push(new TextDecoder().decode(bytes))
      controller.enqueue(new TextEncoder().encode(writes.length===3?'Wrong arguments.\r\n>':'>'))
      controller.enqueue(new TextEncoder().encode(': '))
    }})
  }
  const device = new Flipper(port,()=>{})
  await device.connect()
  await device.send(sample[0])
  await assert.rejects(device.send(sample[1]),/rejected/)
  await device.close()
  assert.deepEqual(writes.slice(0,2),['\r','ir tx NEC 12 00\r'])
  assert.ok(!port.readable.locked && !port.writable.locked)
})

import {resolveSource,remember,readLimited,checkFileSize} from './sources.mjs'
const chunked = parts => new ReadableStream({start(c){for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close()}})
test('downloads stop at the size limit',async()=>{
  assert.equal(await readLimited(new Response(chunked(['ab','cd'])),4),'abcd')
  await assert.rejects(readLimited(new Response(chunked(['ab','cd','e'])),4),/too large/)
  await assert.rejects(readLimited(new Response('x',{headers:{'content-length':'5'}}),4),/too large/)
  checkFileSize({size:4},4)
  assert.throws(()=>checkFileSize({size:5},4),/too large/)
})
test('GitHub blob links and direct URLs',()=>{
  assert.deepEqual(resolveSource('https://github.com/a/b/blob/main/TVs/A%20B.ir?raw=true#L1'),
    {name:'A B.ir',url:'https://raw.githubusercontent.com/a/b/main/TVs/A%20B.ir'})
  assert.equal(resolveSource('https://example.org/x.ir?q=1').url,'https://example.org/x.ir?q=1')
  assert.throws(()=>resolveSource('https://github.com/a/b/tree/main'))
  assert.throws(()=>resolveSource('file:///private/example.ir'))
})
test('recent snapshots deduplicate, promote and evict',()=>{
  let entries = []
  for (let i=0;i<6;i++) entries=remember(entries,{name:'tv.ir',text:String(i)})
  entries=remember(entries,{...entries[3]})
  assert.deepEqual(entries.map(e=>e.text),['2','5','4','3','1'])
})
