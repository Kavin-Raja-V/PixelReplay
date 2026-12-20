const $ = (id) => document.getElementById(id)
$('app').innerHTML = `<div class="grid"><aside class="stack">
<h3>Tools</h3><div class="tools" id="modes"><button>Brush</button><button>Fill</button><button>Eraser</button></div>
<h3>Palette</h3><div id="palette" class="tools"></div>
<label>Custom color<input type="color" value="#fa7658" id="color"></label>
<hr><div class="row"><button id="undo">↶ Undo</button><button id="redo">↷ Redo</button></div>
<button id="clear">Clear board</button><button class="primary" id="export">Export PNG ↓</button>
</aside><section class="stack"><div class="row"><h2>Artboard</h2><small>16 × 16 PX</small></div>
<div id="board" style="display:grid;grid-template-columns:repeat(16,1fr);width:min(100%,50vh);aspect-ratio:1;margin:auto;touch-action:none;user-select:none;cursor:crosshair;background:#cbd2da;gap:1px"></div>
<div class="row"><button id="play">▶ Replay</button><input type="range" id="progress" disabled style="flex:1" value="0"><select id="speed" aria-label="Playback speed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></div></section></div>`
const board = $('board'),
  white = '#ffffff'
let { pixels, undoStack, redoStack } = JSON.parse(
  localStorage.getItem('pixel16') || 'null',
) || { pixels: Array(256).fill(white), undoStack: [], redoStack: [] }
let tool,
  stroke,
  last,
  pointer,
  playing = false,
  timer
const cells = pixels.map((_, i) => {
  const cell = document.createElement('div')
  cell.dataset.index = i
  board.append(cell)
  return cell
})
function render(data = pixels) {
  cells.forEach((cell, i) => (cell.style.background = data[i]))
}
function selectTool(t) {
  tool = t
  for (const b of $('modes').children)
    b.classList.toggle('active', t === b.textContent)
}
for (const b of $('modes').children) b.onclick = () => selectTool(b.textContent)
for (const c of [
  'fa7658',
  'ffb863',
  'ffe683',
  '79d9aa',
  '40b4ce',
  '6b8df6',
  'b69aff',
  'ff95bb',
  'ffffff',
  'bac4d2',
  '5c667a',
  '192236',
]) {
  const b = document.createElement('button')
  b.title = b.ariaLabel = '#' + c
  b.style.cssText = 'width:36px;height:36px;background:#' + c
  b.onclick = () => {
    $('color').value = '#' + c
    selectTool(tool === 'Eraser' ? 'Brush' : tool)
  }
  $('palette').append(b)
}
$('color').oninput = () => selectTool(tool === 'Eraser' ? 'Brush' : tool)
function sync() {
  render()
  $('undo').disabled = playing || !undoStack.length
  $('redo').disabled = playing || !redoStack.length
  $('clear').disabled = $('export').disabled = playing
  $('play').textContent = playing ? '■ Stop' : '▶ Replay'
  $('status').textContent = playing
    ? 'Replaying…'
    : undoStack.length + ' strokes · Saved locally'
  if (!playing) {
    $('progress').value = undoStack.length ? 100 : 0
    localStorage.setItem(
      'pixel16',
      JSON.stringify({ pixels, undoStack, redoStack }),
    )
  }
}
function paint(i, color) {
  if (!stroke.has(i) && pixels[i] !== color)
    stroke.set(i, { i, before: pixels[i], after: color })
  pixels[i] = color
  cells[i].style.background = color
}
function fill(start, color) {
  const old = pixels[start],
    queue = [start]
  if (old === color) return
  while (queue.length) {
    const i = queue.pop()
    if (pixels[i] !== old) continue
    paint(i, color)
    if (i % 16) queue.push(i - 1)
    if (i % 16 < 15) queue.push(i + 1)
    queue.push(i - 16, i + 16)
  }
}
function move(e) {
  if (pointer !== e.pointerId) return
  const rect = board.getBoundingClientRect()
  const x = Math.floor(((e.clientX - rect.left) * 16) / rect.width),
    y = Math.floor(((e.clientY - rect.top) * 16) / rect.height)
  if (x < 0 || x > 15 || y < 0 || y > 15) {
    last = null
    return
  }
  const color = tool === 'Eraser' ? white : $('color').value
  if (tool === 'Fill') {
    fill(y * 16 + x, color)
    finish()
    return
  }
  const [a, b] = last || [x, y],
    n = Math.max(1, Math.abs(x - a), Math.abs(y - b))
  for (let k = 1; k <= n; k++)
    paint(
      Math.round(b + ((y - b) * k) / n) * 16 +
        Math.round(a + ((x - a) * k) / n),
      color,
    )
  last = [x, y]
}
function finish(e) {
  if (!stroke || (e && e.pointerId !== pointer)) return
  if (stroke.size) {
    undoStack.push([...stroke.values()])
    redoStack = []
  }
  stroke = pointer = last = null
  sync()
}
board.onpointerdown = (e) => {
  if (playing || stroke || e.button) return
  pointer = e.pointerId
  stroke = new Map()
  board.setPointerCapture(pointer)
  move(e)
}
board.onpointermove = move
board.onlostpointercapture = board.onpointerup = board.onpointercancel = finish
window.addEventListener('blur', () => finish())
function change(from, to, key) {
  if (playing || stroke || !from.length) return
  const a = from.pop()
  for (const p of a) pixels[p.i] = p[key]
  to.push(a)
  sync()
}
$('undo').onclick = () => change(undoStack, redoStack, 'before')
$('redo').onclick = () => change(redoStack, undoStack, 'after')
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    $(e.key.toLowerCase() === 'y' || e.shiftKey ? 'redo' : 'undo').click()
  }
}
$('clear').onclick = () => {
  if (playing || stroke) return
  stroke = new Map()
  pixels.forEach((_, i) => paint(i, white))
  finish()
}
function stop() {
  clearTimeout(timer)
  playing = false
  sync()
}
$('play').onclick = () => {
  if (stroke) return
  if (playing) return stop()
  if (!undoStack.length) return
  playing = true
  sync()
  render(Array(256).fill(white))
  $('progress').value = 0
  let pos = 0
  function next() {
    if (pos === undoStack.length) return stop()
    for (const p of undoStack[pos++]) cells[p.i].style.background = p.after
    $('progress').value = (100 * pos) / undoStack.length
    timer = setTimeout(next, 260 / $('speed').value)
  }
  timer = setTimeout(next, 180)
}
$('export').onclick = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  pixels.forEach((p, i) => {
    ctx.fillStyle = p
    ctx.fillRect((i % 16) * 32, Math.floor(i / 16) * 32, 32, 32)
  })
  const a = document.createElement('a')
  a.download = 'pixel.png'
  a.href = c.toDataURL()
  a.click()
}
selectTool('Brush')
sync()
