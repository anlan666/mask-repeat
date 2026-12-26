# Mask Repeat

**Redact the same corner in 20 screenshots without drawing 20 rectangles.** Draw once, check each frame and export a ZIP of flattened PNGs. All processing stays in your browser.

[Try three sample frames](https://anlan666.github.io/mask-repeat/) · [中文指南](README.zh-CN.md) · [Reusable template](examples/demo-masks.json) · [MIT](LICENSE)

![Actual PNG produced by the app, with two opaque masks hiding the synthetic profile and email](media/masked-demo.png)

This is an actual exported PNG from the built-in demo. Its two solid regions cover the top-right address and the bottom-left profile. The input frames use invented data.

## Try the workflow

1. Drop multiple PNG, JPEG or WebP files onto the canvas. You can also paste an image. Opening or pasting replaces the batch and starts with no masks.
2. Pick a color and drag on the image. Or expand **Add a mask by coordinates** and enter the four edges as percentages.
3. Inspect each frame. Click **Check & next** to advance. Undo, redo, remove or add a mask at any time. If a detail moved in just one screenshot, select **This image only** and add a second rectangle. Only that frame needs another check. Editing a shared mask requires checking every frame again.
4. **Save ZIP** unlocks after every frame has been checked. For a single PNG, select a checked thumbnail. Download a JSON template to reuse the shared regions on a later batch. Loading a template replaces shared masks but keeps single-image exceptions. Each frame must have at least one mask.

For confidential material, download the [source ZIP](https://github.com/anlan666/mask-repeat/archive/refs/heads/main.zip), audit it, disconnect and open `docs/index.html`. No extension, server or build tool is needed. Run `node --test` with Node.js 20+ to verify geometry, opaque fills, review gating and ZIP structure.

## What the files contain

- Regions use fractions of width and height. Edges round outward to whole pixels at native resolution. The output is painted on white and covered by opaque solid fills on a fresh canvas.
- Archive entries use generic names such as `masked-001.png`. The app includes no original files or layers, and does not copy source metadata. Templates include geometry, colors and a version. Even geometry may reveal the layout of a screen.
- The [ZIP writer](docs/core.js) stores the PNGs without another compression pass. The sample batch was opened with Python's zipfile and checked for uniform pixel colors in all six masked regions.
- A shared rectangle will **not follow moving text**. Navigation bars, scale changes, scrolling and responsive layouts can move a secret out of bounds. Leave a margin, group similar layouts together and inspect the exported files. There is no automatic sensitive-data detection.

Use a current browser with Canvas and createImageBitmap. Limit each batch to 30 files, 25 MiB per input, 12,000 pixels on either side and 48 million pixels total. Decoding can still use substantial memory. Animated inputs are not supported as animations.

Please use made-up screenshots in issues. Improvements to keyboard editing or region handles are welcome with an accompanying test.

<!-- portable -->

## Carry a single HTML file

Open the demo in [English](https://anlan666.github.io/mask-repeat/?lang=en) or [简体中文](https://anlan666.github.io/mask-repeat/?lang=zh). Switch languages from the header. With Node.js 20+ you can also turn a reviewed checkout into one self-contained file. Keep it on a USB drive or use it on a machine without internet access.

```sh
node scripts/standalone.js > mask-repeat.html
node --test
```

Open `mask-repeat.html` in a modern desktop browser. Each script, the stylesheet, the icon and the MIT license are included. The builder reads the checked-in files only. It has no access to a browser session. Documentation links still need a network connection.

<!-- related -->

## Related tools

Use [HAR Postcard](https://github.com/anlan666/har-postcard) to show network timings in a bug report. [Browse all ten demos](https://anlan666.github.io/anlan3422/).
