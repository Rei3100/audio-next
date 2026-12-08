/*
 * Open the demo in a headless Chrome or Edge and take pictures of it. Nothing appears on the desktop.
 *
 *   node scripts/shot.mjs <folder> [--size 1440x900] [--dark] step...
 *
 * Steps run in order: click:<selector>, dblclick:<selector>, menu:<selector> (right click), type:<text>, key:<name>,
 * wait:<ms>, shot:<name>, eval:<expression>. An error on the page ends the run with exit code 1.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

const [folder, ...rest] = process.argv.slice(2)
let size = [1440, 900]
let dark = false
const steps = []
while (rest.length) {
  const arg = rest.shift()
  if (arg === '--size') size = rest.shift().split('x').map(Number)
  else if (arg === '--dark') dark = true
  else steps.push(arg)
}
const browser = [process.env.CHROME_BIN, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(path => path && existsSync(path))
if (!folder || !browser) throw new Error(folder ? 'No Chrome or Edge was found; set CHROME_BIN.' : 'Name the output folder.')
mkdirSync(folder, { recursive: true })

const server = await createServer({ mode: 'demo', logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: false } })
await server.listen()
const profile = mkdtempSync(join(tmpdir(), 'shot-'))
const chrome = spawn(browser, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
  // An elevated Chrome starts itself again without the elevation and leaves this process, unless told not to.
  '--do-not-de-elevate', '--disable-gpu', '--lang=ja', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
let failed = false
try {
  const endpoint = await new Promise((done, fail) => {
    let text = ''
    chrome.stderr.on('data', data => {
      text += data
      const match = /DevTools listening on ws:\/\/([^/]+)/.exec(text)
      if (match) done(match[1])
    })
    chrome.on('exit', () => fail(new Error('The browser ended: ' + text)))
  })
  const [target] = (await (await fetch(`http://${endpoint}/json`)).json()).filter(entry => entry.type === 'page')
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise(done => socket.addEventListener('open', done))
  const waiting = new Map()
  let id = 0
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.id) waiting.get(message.id)(message)
    else if (message.method === 'Runtime.exceptionThrown') {
      failed = true
      console.error('page error:', message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text)
    }
  })
  const call = (method, params = {}) => new Promise((done, fail) => {
    waiting.set(++id, ({ result, error }) => error ? fail(new Error(method + ': ' + error.message)) : done(result))
    socket.send(JSON.stringify({ id, method, params }))
  })
  const run = async expression => {
    const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  const sleep = ms => new Promise(done => setTimeout(done, ms))
  const point = async selector => {
    const at = await run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
      e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    if (!at) throw new Error('Nothing matches ' + selector)
    return at
  }
  const mouse = async (selector, button, count) => {
    const at = await point(selector)
    for (let n = 1; n <= count; n++) {
      for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { ...at, type, button, clickCount: n })
    }
    await sleep(350)
  }

  await call('Runtime.enable')
  await call('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1.5, mobile: false })
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })
  await call('Page.navigate', { url: server.resolvedUrls.local[0] })
  for (let n = 0; n < 100 && !await run("Boolean(document.querySelector('[data-testid^=library-track-]'))").catch(() => false); n++) await sleep(150)
  await run('document.fonts.ready.then(() => true)')
  await sleep(600)
  for (const step of steps) {
    const [, name, value] = /^(\w+):(.*)$/s.exec(step)
    if (name === 'click') await mouse(value, 'left', 1)
    else if (name === 'dblclick') await mouse(value, 'left', 2)
    else if (name === 'menu') await mouse(value, 'right', 1)
    else if (name === 'type') { await call('Input.insertText', { text: value }); await sleep(400) }
    else if (name === 'key') { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: value }); await sleep(200) }
    else if (name === 'wait') await sleep(Number(value))
    else if (name === 'eval') console.log(JSON.stringify(await run(value)))
    else if (name === 'shot') {
      const { data } = await call('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(folder, value + '.png'), Buffer.from(data, 'base64'))
      console.log(resolve(folder, value + '.png'))
    } else throw new Error('Unknown step ' + step)
  }
  await call('Browser.close').catch(() => {})
} finally {
  chrome.kill()
  await server.close()
  await new Promise(done => setTimeout(done, 500))
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
process.exit(failed ? 1 : 0)
