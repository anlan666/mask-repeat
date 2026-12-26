'use strict'
const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))
function notice(message = '', bad = false) {
  const banner = $('#notice')
  banner.textContent = say(message)
  banner.classList.toggle('bad', bad)
}
function save(name, data, mime = 'application/json') {
  const href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
function pick(id, accept, handler, multiple = false) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  input.hidden = true
  document.body.append(input)
  $(id).onclick = () => input.click()
  input.onchange = async () => {
    const files = Array.from(input.files)
    input.value = ''
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  }
}
function drop(zone, handler, multiple = false) {
  const target = $(zone)
  target.addEventListener('dragover', (e) => {
    e.preventDefault()
    target.classList.add('drag')
  })
  target.addEventListener('dragleave', () => target.classList.remove('drag'))
  target.addEventListener('drop', async (e) => {
    e.preventDefault()
    target.classList.remove('drag')
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  })
}
async function readText(file, maxMiB = 32) {
  if (file.size > maxMiB * 1048576) throw Error(`Choose a file under ${maxMiB} MiB.`)
  return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
}

const M = MaskRepeat,
  canvas = $('#canvas')
let images = [],
  rects = [],
  past = [],
  future = [],
  index = 0,
  color = M.colors[0],
  start = null,
  checked = new Set(),
  busy = false,
  synthetic = true
function scoped(rect) {
  return $('#scope').value === 'single' ? { ...rect, frame: index } : rect
}
function install(next) {
  checked = M.retainChecks(rects, next, checked)
  rects = next
  start = null
  render()
}
function mutate(next) {
  if (busy) return
  if (next.length > 250) {
    paint()
    notice('Limit of 250 masks.', true)
    return
  }
  past.push(rects)
  if (past.length > 120) past.shift()
  future = []
  install(next)
}
function go(i) {
  if (!busy) {
    index = i
    start = null
    render()
  }
}
function paint(draft) {
  const img = images[index]
  if (canvas.width !== img.width) canvas.width = img.width
  if (canvas.height !== img.height) canvas.height = img.height
  const active = M.visible(rects, index)
  M.draw(canvas.getContext('2d'), img, draft ? [...active, draft] : active)
}
function render(clear = true) {
  if (clear) notice()
  paint()
  const img = images[index],
    active = M.visible(rects, index),
    total = images.length
  $('#current').textContent =
    `${synthetic ? say('Demo') : say('Image')} ${index + 1} / ${total} · ${img.width} × ${img.height}${checked.has(index) ? say(' · Checked', ' · 已确认') : ''}`
  $('#count').textContent = say(
    `${checked.size} of ${total} checked`,
    `已确认 ${checked.size} / ${total} 张`,
  )
  $('#progress').max = total
  $('#progress').value = checked.size
  $('#zip').disabled = !M.canExport(total, rects, checked)
  $('#one').disabled = !active.length || !checked.has(index)
  $('#review').disabled = !active.length || checked.size === total
  $('#review').textContent =
    checked.size === total
      ? say('All checked')
      : total - checked.size === 1 && !checked.has(index)
        ? say('Check final image')
        : say('Check & next')
  $('#undo').disabled = !past.length
  $('#redo').disabled = !future.length
  $('#reset').disabled = !rects.length
  $('#template').disabled = !M.shared(rects).length
  $('#maskCount').textContent = active.length
  $('#regions').innerHTML =
    rects
      .map((r, i) => {
        if (!M.applies(r, index)) return ''
        const label = r.frame === undefined ? say('All', '全部') : say('Here', '本张')
        const [x, y, w, h] = M.pixels(r, img.width, img.height)
        return `<div class="bar"><div class="row"><i class="swatch" style="background:${r.color}"></i><small>${label}</small><small class="mono">${w}×${h} @ ${x},${y}</small></div><button data-delete="${i}" aria-label="${say('Remove mask', '删除遮挡')} ${i + 1}">×</button></div>`
      })
      .join('') || `<small>${say('Drag a rectangle on the image.')}</small>`
  const strip = $('#strip')
  strip.replaceChildren()
  for (const [i, image] of images.entries()) {
    const b = document.createElement('button')
    b.setAttribute('aria-pressed', String(i === index))
    b.onclick = () => go(i)
    const c = document.createElement('canvas'),
      scale = 168 / Math.max(image.width, image.height)
    c.width = Math.max(1, Math.round(image.width * scale))
    c.height = Math.max(1, Math.round(image.height * scale))
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0, c.width, c.height)
    for (const r of M.visible(rects, i)) {
      ctx.fillStyle = r.color
      ctx.fillRect(...M.pixels(r, c.width, c.height))
    }
    const t = document.createElement('span')
    t.textContent = `${checked.has(i) ? '✓ ' : ''}${say('Frame', '图片')} ${i + 1}`
    b.append(c, t)
    strip.append(b)
  }
}
function position(e) {
  const box = canvas.getBoundingClientRect()
  return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]
}
canvas.onpointerdown = (e) => {
  if (busy || start || e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  start = { p: position(e), id: e.pointerId }
}
canvas.onpointermove = (e) => {
  if (start?.id !== e.pointerId) return
  try {
    paint(M.bounds(...start.p, ...position(e), color))
  } catch {
    paint()
  }
}
canvas.onpointerup = (e) => {
  if (start?.id !== e.pointerId) return
  const p = start.p
  start = null
  try {
    mutate([...rects, scoped(M.bounds(...p, ...position(e), color))])
  } catch (err) {
    paint()
    notice(err.message, true)
  }
}
canvas.onpointercancel = canvas.onlostpointercapture = () => {
  if (start) {
    start = null
    paint()
  }
}
function colors() {
  $('#colors').innerHTML = M.colors
    .map(
      (c, i) =>
        `<button aria-label="${say(['Black', 'White', 'Purple', 'Yellow'][i] + ' mask', ['黑色遮挡', '白色遮挡', '紫色遮挡', '黄色遮挡'][i])}" data-color="${c}" style="background:${c}" aria-pressed="${color === c}"></button>`,
    )
    .join('')
}
$('#colors').onclick = (e) => {
  if (e.target.dataset.color) {
    color = e.target.dataset.color
    colors()
  }
}
$('#regions').onclick = (e) => {
  if (e.target.dataset.delete === undefined) return
  mutate(rects.filter((_, i) => i !== Number(e.target.dataset.delete)))
}
$('#undo').onclick = () => {
  if (past.length && !busy) {
    future.push(rects)
    install(past.pop())
  }
}
$('#redo').onclick = () => {
  if (future.length && !busy) {
    past.push(rects)
    install(future.pop())
  }
}
$('#reset').onclick = () => mutate([])
$('#inputs').innerHTML = ['Left', 'Top', 'Right', 'Bottom']
  .map(
    (label, i) =>
      `<label>${say(label)} %<input type="number" min="0" max="100" step=".1" value="${[10, 10, 40, 20][i]}"></label>`,
  )
  .join('')
$('#add').onclick = () => {
  const coords = $$('#inputs input').map((x) => x.valueAsNumber / 100)
  try {
    if (coords.some((x) => !(x >= 0 && x <= 1)) || coords[0] >= coords[2] || coords[1] >= coords[3])
      throw Error('Enter ordered edges from 0 to 100%.')
    mutate([...rects, scoped(M.bounds(...coords, color))])
  } catch (e) {
    notice(e.message, true)
  }
}
$('#review').onclick = () => {
  if (busy || !M.visible(rects, index).length) return
  checked.add(index)
  const next = images.findIndex((_, i) => !checked.has(i))
  if (next >= 0) index = next
  render()
}
function replace(batch, initial = [], demo = false) {
  for (const im of images) im.close?.()
  $('#scope').value = 'all'
  images = batch
  rects = initial
  past = []
  future = []
  checked.clear()
  synthetic = demo
  index = 0
  start = null
  render()
}
async function load(files) {
  if (busy) return
  if (!files.length || files.length > 30) throw Error('Choose between 1 and 30 screenshots')
  busy = true
  const batch = []
  try {
    notice('Decoding local images…')
    let area = 0
    for (const f of files) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 25 * 1048576)
        throw Error('Use PNG, JPEG or WebP up to 25 MiB each.')
      const img = await createImageBitmap(f)
      area += img.width * img.height
      batch.push(img)
      if (area > 48000000 || img.width > 12000 || img.height > 12000)
        throw Error('Batch exceeds 48 megapixels or 12,000 pixels per side.')
    }
    replace(batch)
    if (batch.some((x) => Math.abs(x.width / x.height - batch[0].width / batch[0].height) > 0.01))
      notice('Mixed aspect ratios. Check every frame for shifted content.', true)
  } catch (e) {
    batch.forEach((x) => x.close?.())
    throw e
  } finally {
    busy = false
  }
}
pick('#open', 'image/png,image/jpeg,image/webp', load, true)
drop('#stage', load, true)
window.addEventListener('paste', (e) => {
  const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'))
  if (files.length) load(files).catch((e) => notice(e.message, true))
})
$('#template').onclick = () => save('shared-masks.json', M.encode(rects))
pick('#import', '.json', async (f) => {
  const batch = images
  const data = JSON.parse(await readText(f, 1))
  if (batch === images && !busy) mutate(M.withTemplate(rects, data))
})
async function png(img, frame) {
  const output = document.createElement('canvas')
  output.width = img.width
  output.height = img.height
  M.draw(output.getContext('2d', { alpha: false }), img, M.visible(rects, frame))
  const blob = await new Promise((resolve) => output.toBlob(resolve, 'image/png'))
  output.width = output.height = 1
  if (!blob) throw Error('Image too large for this browser')
  return blob
}
async function exportImages(all) {
  if (
    busy ||
    !checked.has(index) ||
    !M.visible(rects, index).length ||
    (all && !M.canExport(images.length, rects, checked))
  )
    return
  busy = true
  try {
    if (!all) {
      save(M.fileName(index), await png(images[index], index))
      return
    }
    const bytes = []
    for (const [i, img] of images.entries()) {
      notice(
        say(
          `Flattening ${i + 1} / ${images.length}…`,
          `正在合成第 ${i + 1} / ${images.length} 张…`,
        ),
      )
      bytes.push(new Uint8Array(await (await png(img, i)).arrayBuffer()))
    }
    save('masked-screenshots.zip', M.zip(bytes))
    notice('ZIP generated. Inspect the exported PNGs before sharing.')
  } catch (e) {
    notice(e.message, true)
  } finally {
    busy = false
  }
}
$('#zip').onclick = () => exportImages(true)
$('#one').onclick = () => exportImages(false)
function demo(i) {
  const c = document.createElement('canvas')
  c.width = 1200
  c.height = 676
  const ctx = c.getContext('2d')
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
  }
  function text(s, x, y, size, fill = '#192431') {
    ctx.font = `550 ${size}px sans-serif`
    ctx.fillStyle = fill
    ctx.fillText(s, x, y)
  }
  rect(0, 0, 1200, 676, '#f6f8fb')
  rect(0, 0, 260, 676, '#1e2432')
  text('Fieldnotes', 32, 76, 34, 'white')
  ;['Workspace', 'Inbox', 'Reports', 'Settings'].forEach((s, j) =>
    text(s, 34, 172 + j * 66, 25, j === 2 ? '#bfa8ff' : '#c3c9d7'),
  )
  text('Workspace / Reports', 315, 70, 23, '#667080')
  text(['winter@example.test', 'spring@example.test', 'autumn@example.test'][i], 852, 70, 24)
  text(['January', 'February', 'March'][i] + ' visitors', 315, 172, 44)
  rect(315, 216, 833, 386, '#fff')
  text('Daily totals', 354, 275, 25)
  text('28 days', 979, 275, 22, '#6e7682')
  for (let j = 0; j < 28; j++) {
    const h = 55 + Math.sin(j * 1.8) * 31 + ((31 * j + 17 * i) % 136) + j * 1.8
    rect(356 + j * 27, 553 - h, 17, h, j > 21 ? '#7250f5' : '#c9bcff')
  }
  text('Profile ' + (i + 3), 32, 606, 23, '#e7ecf4')
  return c
}
$('#demo').onclick = () => {
  if (!busy)
    replace(
      [0, 1, 2].map(demo),
      [M.bounds(0.698, 0.053, 0.99, 0.133), M.bounds(0.017, 0.85, 0.159, 0.923)],
      true,
    )
}
colors()
$('#demo').click()

LocaleUI.onChange(() => {
  $$('#inputs label').forEach((node, i) => {
    node.firstChild.data = say(['Left', 'Top', 'Right', 'Bottom'][i]) + ' %'
  })
  colors()
  if (images.length) render(false)
})
