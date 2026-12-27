export function commandFor(s) {
  return s.type === 'raw'
    ? 'ir tx RAW F:'+s.frequency+' DC:'+s.duty+' '+s.timings.join(' ')
    : ['ir','tx',s.protocol,s.address,s.command].join(' ')
}

export class Flipper {
  constructor(port, onClose) {
    this.port = port
    this.onClose = onClose
  }

  async connect() {
    await this.port.open({baudRate:115200})
    this.reader = this.port.readable.getReader()
    this.writer = this.port.writable.getWriter()
    this.readLoop()
    await this.run('')
  }

  async readLoop() {
    const decoder = new TextDecoder()
    try {
      while (true) {
        const {done,value} = await this.reader.read()
        if (done) break
        this.buffer += decoder.decode(value,{stream:true})
        if (this.buffer.includes('>: ')) this.pending?.resolve(this.buffer)
      }
    } catch (e) {
      this.pending?.reject(e)
    } finally {
      this.pending?.reject(Error('Serial disconnected'))
      await this.close()
    }
  }

  async run(command) {
    if (this.pending) throw Error('Flipper busy')
    this.buffer = ''
    const reply = new Promise((resolve,reject) => {
      this.pending = {resolve,reject}
    })
    const timer = setTimeout(()=>this.pending?.reject(Error('No Flipper prompt. Reconnect.')),4000)
    try {
      const [,output] = await Promise.all([
        this.writer.write(new TextEncoder().encode(command+'\r')),reply
      ])
      if (/wrong arguments|busy|not found|unknown command|invalid|usage:/i.test(output))
        throw Error('Flipper rejected command or is busy')
    } finally {
      clearTimeout(timer)
      this.pending = null
    }
  }

  send(signal) { return this.run(commandFor(signal)) }

  async close() {
    if (this.closed) return
    this.closed = true
    await this.reader?.cancel().catch(()=>{})
    this.reader?.releaseLock()
    this.writer?.releaseLock()
    await this.port.close().catch(()=>{})
    this.onClose()
  }
}
