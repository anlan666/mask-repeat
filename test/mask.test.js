const test = require('node:test')
const assert = require('node:assert/strict')
const M = require('..')
const r = M.bounds(0.1, 0.25, 0.4, 0.7)
test('draws in any direction', () => assert.deepEqual(M.bounds(0.4, 0.7, 0.1, 0.25), r))
test('coordinates remain inside the image', () =>
  assert.deepEqual(M.pixels(M.bounds(-1, -1, 1.2, 3), 150, 250), [0, 0, 150, 250]))
test('rounding is outward on awkward boundaries', () =>
  assert.deepEqual(M.pixels(r, 103, 101), [10, 25, 32, 46]))
test('same relative bounds scale across images', () => {
  assert.deepEqual(M.pixels(r, 100, 200), [10, 50, 30, 90])
  assert.deepEqual(M.pixels(r, 200, 400), [20, 100, 60, 180])
})
test('zero-area rectangles rejected', () =>
  assert.throws(() => M.bounds(0.3, 0.1, 0.3, 0.4), /positive/))
test('reject translucent fills in files and UI', () => {
  assert.throws(() => M.bounds(0.1, 0.2, 0.3, 0.4, 'transparent'))
  assert.throws(() => M.validate({ version: 1, rects: [{ ...r, color: '#00000000' }] }))
})
test('reject unsupported template shapes', () => {
  for (const x of [
    {},
    null,
    { version: 1, rects: [{ ...r, left: -0.1 }] },
    { version: 1, rects: Array(251).fill(r) },
  ])
    assert.throws(() => M.validate(x))
})
test('templates only keep coordinates and approved colors', () => {
  const json = M.encode([{ ...r, filename: 'secret-name', url: 'private' }])
  assert.doesNotMatch(json, /secret|private/)
  assert.deepEqual(M.validate(JSON.parse(json)), [r])
})
test('all frames must be reviewed with a nonempty mask list', () => {
  assert.equal(M.canExport(2, [r], new Set([0, 2])), false)
  assert.equal(M.canExport(2, [], new Set([0, 1])), false)
  assert.equal(M.canExport(2, [r], new Set([1, 0])), true)
})
test('mask fills come after original draw, at opacity one', () => {
  const events = []
  const ctx = {
    globalAlpha: 0.4,
    setTransform() {},
    save() {},
    restore() {},
    drawImage() {
      events.push('image')
    },
    fillRect(...coords) {
      events.push([this.globalAlpha, this.fillStyle, ...coords])
    },
  }
  M.draw(ctx, { width: 100, height: 100 }, [r])
  assert.deepEqual(events, [
    [1, '#ffffff', 0, 0, 100, 100],
    'image',
    [1, '#151522', 10, 25, 30, 45],
  ])
})
test('generic filenames only', () => assert.equal(M.fileName(22), 'masked-023.png'))
test('ZIP contains two concrete central directory pointers', async () => {
  const data = [Uint8Array.of(1), Uint8Array.of(2, 3)]
  const b = Buffer.from(await M.zip(data).arrayBuffer())
  const end = b.length - 22
  assert.equal(b.readUInt32LE(end), 0x06054b50)
  assert.equal(b.readUInt16LE(end + 10), 2)
  let dir = b.readUInt32LE(end + 16)
  for (let i = 0; i < 2; i++) {
    assert.equal(b.readUInt32LE(dir), 0x02014b50)
    const n = b.readUInt16LE(dir + 28),
      start = b.readUInt32LE(dir + 42)
    assert.equal(b.readUInt32LE(start), 0x04034b50)
    assert.equal(b.toString('utf8', dir + 46, dir + 46 + n), M.fileName(i))
    assert.equal(b.readUInt32LE(dir + 16), M.crc32(data[i]))
    assert.deepEqual([...b.subarray(start + 30 + n, start + 30 + n + data[i].length)], [...data[i]])
    dir += 46 + n
  }
  assert.equal(dir, end)
})
test('ZIP interoperability vector', () =>
  assert.equal(M.crc32(new TextEncoder().encode('123456789')), 0xcbf43926))
test('empty archives are rejected', () => assert.throws(() => M.zip([])))

test('frame zero is a real exception and siblings only see their own layers', () => {
  const first = { ...r, frame: 0 }
  const second = { ...r, frame: 1, color: M.colors[2] }
  assert.deepEqual(M.visible([first, second, r], 0), [first, r])
  assert.deepEqual(M.visible([first, second, r], 1), [second, r])
  assert.deepEqual(M.visible([first, second, r], 2), [r])
})
test('a checked frame with no visible mask blocks export', () => {
  const only = { ...r, frame: 0 }
  assert.equal(M.canExport(2, [only], new Set([0, 1])), false)
  assert.equal(M.canExport(2, [only, { ...r, frame: 1 }], new Set([0, 1])), true)
})
test('edits, undo and redo invalidate only affected approvals and cannot restore a check', () => {
  const extra = { ...r, frame: 1 }
  const a = [r],
    b = [r, extra]
  const checked = new Set([0, 1, 2])
  const keep = M.retainChecks(a, b, checked)
  assert.deepEqual([...keep], [0, 2])
  assert.deepEqual([...M.retainChecks(b, a, keep)], [0, 2])
  assert.deepEqual([...M.retainChecks(b, a, checked)], [0, 2])
  assert.equal(M.retainChecks(b, [extra], checked).size, 0)
  assert.deepEqual([...M.retainChecks(b, [extra, r], checked)], [0, 2])
})
test('import and export do not transfer frame-specific rectangles', () => {
  const local = { ...r, frame: 0, color: M.colors[2] }
  const replacement = M.bounds(0, 0, 1, 1)
  const data = JSON.parse(M.encode([replacement, local]))
  assert.deepEqual(data.rects, [replacement])
  assert.deepEqual(M.withTemplate([r, local], data), [replacement, local])
  assert.throws(() => M.withTemplate([], { version: 1, rects: [local] }), /Invalid/)
})
