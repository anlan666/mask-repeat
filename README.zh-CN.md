# Mask Repeat · 批量遮挡截图

[试用三张示例图](https://anlan666.github.io/mask-repeat/?lang=zh) · [English](README.md) · [坐标模板](examples/demo-masks.json)

页面右上角可切换中英文。文中的英文按钮名对应英文界面。

多张截图中，邮箱或账号总在同一个地方。拖入整批截图，选择颜色并画一次矩形，逐张检查后打包导出。示例使用虚构信息，下图是网页直接生成的 PNG。

![两处信息已用纯色覆盖](media/masked-demo.png)

- 选择图片，或把图片拖到画布。粘贴图片会替换当前批次并重置遮挡。
- 直接拖动绘制，也可在 **Add a mask by coordinates** 输入四边百分比。遮挡区按宽高比例缩放，边界向外取整。
- 点 **Check & next** 逐张确认。改动遮挡会重置全部检查。所有图片复核完毕后才能点 **Save ZIP**。点已确认的缩略图，可单独保存 PNG。
- **Save template** 只保存版本、坐标和颜色。下次请先打开图片，再加载模板。

导出把图片和纯色遮挡绘制到全新白底画布，压缩包仅含重新命名的 PNG。工具不会追踪移动的文字，也不会自动查找隐私信息。滚动、分辨率、界面布局变化都可能导致漏挡。请留出余量并核对成品。

敏感内容建议先下载[源码](https://github.com/anlan666/mask-repeat/archive/refs/heads/main.zip)，审阅后断网打开 `docs/index.html`。支持 PNG、JPEG、WebP 静态图片。单批最多 30 张、合计 4800 万像素，每张不超过 25 MiB，任意一边不超过 12000 像素。Node.js 20+ 可执行 `node --test`。请勿在问题反馈中附上私人截图。

<!-- portable -->

## 打包为单个网页

在仓库根目录用 Node.js 20 或更新版本运行下面的命令。生成的 `mask-repeat.html` 自带脚本、样式、图标和 MIT 许可证。可以复制到另一台机器离线使用，外部文档链接仍需要联网。

```sh
node scripts/standalone.js > mask-repeat.html
node --test
```
