'use strict'
const MaskRepeat = (() => {
  const colors = ['#151522', '#ffffff', '#6541e7', '#ffce48']
  const clamp = (v) => Math.max(0, Math.min(1, v))
  function bounds(x1, y1, x2, y2, color = colors[0]) {
    if (![x1, y1, x2, y2].every(Number.isFinite) || !colors.includes(color))
      throw Error('Invalid coordinates or fill')
    const left = clamp(Math.min(x1, x2)),
      top = clamp(Math.min(y1, y2)),
      right = clamp(Math.max(x1, x2)),
      bottom = clamp(Math.max(y1, y2))
    if (left === right || top === bottom) throw Error('Draw a rectangle with a positive size')
    return { left, top, right, bottom, color }
  }
  function pixels(r, w, h) {
    const x = Math.floor(r.left * w),
      y = Math.floor(r.top * h)
    return [x, y, Math.ceil(r.right * w) - x, Math.ceil(r.bottom * h) - y]
  }
  function validate(data) {
    if (data?.version !== 1 || !Array.isArray(data.rects) || data.rects.length > 250)
      throw Error('Expected a version 1 template with at most 250 masks')
    return data.rects.map((r) => {
      if (
        !r ||
        r.frame !== undefined ||
        ![r.left, r.top, r.right, r.bottom].every(
          (n) => typeof n === 'number' && n >= 0 && n <= 1,
        ) ||
        r.right <= r.left ||
        r.bottom <= r.top ||
        !colors.includes(r.color)
      )
        throw Error('Invalid template mask')
      return bounds(r.left, r.top, r.right, r.bottom, r.color)
    })
  }
  // A frame number exists only inside this batch. Never serialize it, or
  // accidentally turn a one-off exception into a rule for the next batch.
  const applies = (r, frame) => r.frame === undefined || r.frame === frame
  const visible = (rects, frame) => rects.filter((r) => applies(r, frame))
  const shared = (rects) => rects.filter((r) => r.frame === undefined)
  function withTemplate(rects, data) {
    return [...validate(data), ...rects.filter((r) => r.frame !== undefined)]
  }
  function encode(rects) {
    return JSON.stringify(
      { version: 1, rects: validate({ version: 1, rects: shared(rects) }) },
      null,
      2,
    )
  }
  function retainChecks(previous, next, checked) {
    // The editor uses immutable masks and snapshots. Layer order matters
    // when rectangles overlap. Reverting an edit never re-checks an image.
    return new Set(
      [...checked].filter((frame) => {
        const before = visible(previous, frame)
        const after = visible(next, frame)
        return (
          after.length > 0 &&
          before.length === after.length &&
          before.every((r, i) => r === after[i])
        )
      }),
    )
  }
  function draw(ctx, image, rects) {
    const { width: w, height: h } = image
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(image, 0, 0, w, h)
    for (const r of rects) {
      if (!colors.includes(r.color)) throw Error('Unsupported color')
      ctx.fillStyle = r.color
      ctx.fillRect(...pixels(r, w, h))
    }
    ctx.restore()
  }
  function canExport(count, rects, checked) {
    return (
      count > 0 &&
      rects.length > 0 &&
      Array.from(
        { length: count },
        (_, i) => checked.has(i) && rects.some((r) => applies(r, i)),
      ).every(Boolean)
    )
  }
  function fileName(i) {
    return 'masked-' + String(i + 1).padStart(3, '0') + '.png'
  }
  // A minimal ZIP writer for already-compressed PNGs. Paths are generated here.
  const table = Array.from({ length: 256 }, (_, i) => {
    let c = i
    for (let j = 0; j < 8; j++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
    return c >>> 0
  })
  function crc32(bytes) {
    let c = 0xffffffff
    for (const b of bytes) c = (c >>> 8) ^ table[(c ^ b) & 255]
    return (c ^ 0xffffffff) >>> 0
  }
  function zip(images) {
    if (!images.length || images.length > 500) throw Error('Expected 1–500 PNGs')
    const chunks = [],
      directory = []
    let offset = 0,
      dirSize = 0
    for (const [i, bytes] of images.entries()) {
      if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 0x7fffffff)
        throw Error('Invalid PNG bytes')
      const name = new TextEncoder().encode(fileName(i)),
        crc = crc32(bytes)
      for (const central of [false, true]) {
        const start = central ? 46 : 30
        const header = new Uint8Array(start + name.length)
        const view = new DataView(header.buffer)
        const u16 = (p, x) => view.setUint16(p, x, true),
          u32 = (p, x) => view.setUint32(p, x, true)
        u32(0, central ? 0x02014b50 : 0x04034b50)
        const d = central ? 2 : 0
        if (central) {
          u16(4, 20)
          u32(42, offset)
        }
        u16(4 + d, 20)
        u16(12 + d, 33)
        u32(14 + d, crc)
        u32(18 + d, bytes.length)
        u32(22 + d, bytes.length)
        u16(26 + d, name.length)
        header.set(name, start)
        if (central) {
          directory.push(header)
          dirSize += header.length
        } else chunks.push(header, bytes)
      }
      offset += 30 + name.length + bytes.length
      if (offset + dirSize > 0xffffffff) throw Error('Batch too large. Export fewer screenshots.')
    }
    const end = new Uint8Array(22),
      v = new DataView(end.buffer)
    v.setUint32(0, 0x06054b50, true)
    v.setUint16(8, images.length, true)
    v.setUint16(10, images.length, true)
    v.setUint32(12, dirSize, true)
    v.setUint32(16, offset, true)
    return new Blob([...chunks, ...directory, end], { type: 'application/zip' })
  }
  return {
    bounds,
    pixels,
    applies,
    visible,
    shared,
    retainChecks,
    withTemplate,
    validate,
    encode,
    draw,
    colors,
    canExport,
    fileName,
    crc32,
    zip,
  }
})()
if (typeof module !== 'undefined') module.exports = MaskRepeat
