function say(english, translated) {
  return LocaleUI.text(english, translated)
}

const LocaleUI = (() => {
  // Capture the original interface before app.js reads files or builds tables.
  // Never search through transcripts, file names, imported rows or editor text.
  const labels = {
    'Apply new masks to': '新遮挡应用范围',
    'All images': '全部图片',
    'This image only': '仅当前图片',
    'Local processing · No uploads': '本机处理 · 文件不上传',
    Documentation: '使用说明',
    'Report an issue': '反馈问题',
    Demo: '演示',
    'Mask color': '遮挡颜色',
    'Drag on the image to draw a mask. The Add mask form also supports the keyboard.':
      '在图片上拖动绘制遮挡。也可用键盘在添加遮挡表单中输入坐标。',
    'Cover it once. Check every frame.': '遮挡画一次，每一张都检查。',
    'Draw solid masks over repeated details in screenshots. Review the batch before saving flattened PNGs.':
      '给多张截图中的重复信息盖上实色遮挡。逐张复核后，导出合成单层的 PNG。',
    'Open images': '打开图片',
    Undo: '撤销',
    Redo: '重做',
    'Clear all masks': '清空全部遮挡',
    'Save PNG': '保存 PNG',
    'Check & next': '确认并继续',
    'Placement and privacy': '位置与隐私',
    'Coordinates scale with image width and height. Different layouts can expose details. The exported PNG is redrawn on white with opaque masks at native resolution. No original files, reversible layers or original filenames are stored in the ZIP. Check margins and surrounding context before sharing.':
      '坐标会随图片宽高缩放，版式差异可能让信息露出。导出时以原始尺寸在白底上重新绘制，遮挡完全不透明。ZIP 不含原图、可还原的图层或原始文件名。分享前请检查边缘和周边内容。',
    'Batch review': '逐张复核',
    'Save ZIP': '保存 ZIP',
    'Each image needs a mask and a check. Recheck only the images you change.':
      '每张图至少要有一个遮挡并通过复核。修改后只需重新确认受影响的图片。',
    'Masks on this image': '本张的遮挡',
    'Add a mask by coordinates': '按坐标添加遮挡',
    'Add mask': '添加遮挡',
    'Save template': '保存模板',
    Load: '导入',
    'Templates replace shared masks only. Single-image masks stay in this batch.':
      '模板只保存和替换共享遮挡。单张遮挡会保留在当前批次。',
    'Mask Repeat · MIT · No telemetry': 'Mask Repeat · MIT · 无遥测',
    Image: '图片',
    'All checked': '已全部确认',
    'Check final image': '确认最后一张',
    'Drag a rectangle on the image.': '在图上拖出矩形来遮挡。',
    Left: '左',
    Top: '上',
    Right: '右',
    Bottom: '下',
    'Limit of 250 masks.': '最多可添加 250 个遮挡。',
    'Enter ordered edges from 0 to 100%.': '请输入 0 到 100 之间的有序边界坐标。',
    'Choose between 1 and 30 screenshots': '请选择 1 到 30 张截图。',
    'Decoding local images…': '正在本机解码图片…',
    'Use PNG, JPEG or WebP up to 25 MiB each.': '请选择 PNG、JPEG 或 WebP，每张不超过 25 MiB。',
    'Batch exceeds 48 megapixels or 12,000 pixels per side.':
      '总像素超过 4800 万，或某张图片单边超过 12000 像素。',
    'Mixed aspect ratios. Check every frame for shifted content.':
      '图片宽高比不一致，请逐张检查是否错位。',
    'Image too large for this browser': '当前浏览器无法处理这么大的图片',
    'ZIP generated. Inspect the exported PNGs before sharing.':
      '压缩包已生成，请检查导出的 PNG 再分享。',
    'Draw a rectangle with a positive size': '请拖出有宽度和高度的矩形。',
    'Invalid template mask': '模板中有无效的遮挡。',
    'Expected a version 1 template with at most 250 masks':
      '请使用版本 1 的模板，最多支持 250 个遮挡。',
  }
  const toggle = document.getElementById('language')
  const url = new URL(location.href)
  const preference = url.searchParams.get('lang')
  let chinese =
    preference === 'zh' || (!preference && navigator.language?.toLowerCase().startsWith('zh'))
  const text = (en, zh) => (chinese ? (zh ?? (Object.hasOwn(labels, en) ? labels[en] : en)) : en)
  const slots = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node.parentElement.closest('script,textarea,style,code,pre,noscript,svg')) continue
    const original = node.data
    const key = original.trim().replace(/\s+/g, ' ')
    if (!Object.hasOwn(labels, key)) continue
    // Preserve whitespace around inline code, labels and buttons.
    const zh =
      original.slice(0, original.indexOf(original.trim())) +
      labels[key] +
      original.slice(original.trimEnd().length)
    const target = node
    slots.push(() => {
      if (target.isConnected) target.data = chinese ? zh : original
    })
  }
  for (const el of document.querySelectorAll('[placeholder],[aria-label]')) {
    for (const attr of ['placeholder', 'aria-label']) {
      const original = el.getAttribute(attr)
      if (original && Object.hasOwn(labels, original))
        slots.push(() => el.setAttribute(attr, text(original)))
    }
  }
  function apply() {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en'
    toggle.textContent = chinese ? 'English' : '中文'
    toggle.lang = chinese ? 'en' : 'zh-CN'
    for (const change of slots) change()
  }
  let refresh = () => {}
  toggle.onclick = () => {
    chinese = !chinese
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      url.searchParams.set('lang', chinese ? 'zh' : 'en')
      try {
        history.replaceState(null, '', url)
      } catch {}
    }
    apply()
    refresh()
  }
  apply()
  return {
    text,
    onChange(handler) {
      refresh = handler
    },
  }
})()
