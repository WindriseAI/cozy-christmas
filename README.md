# 北境星光 · Cozy Christmas

一间可以直接在浏览器里打开、自由装饰、写密信、放唱片，并一键导出成单文件离线互动网页送给朋友的 3D 冬夜圣诞屋。

- **在线体验**：https://xmas.windrise.si
- **技术栈**：React 19 + TypeScript + Three.js (WebGL2) + Tailwind CSS v4 + Vite 6 + Liquid Glass

## 主要特性

- **四套冬夜窗景与三维空间**：极光花房、壁炉木屋、雪夜高层、童话雪林自由切换，支持多种树形（Classic / Nordmann / Snow / Pine）与种子配色。
- **WebGL2 液态玻璃交互**：离屏 FBO + 异步 PBO 折射玻璃控件，静止与切后台自动 0 FPS 停渲省电。
- **自由挂饰与拍立得照片墙**：支持拖拽挂件、调整尺寸与正面朝向，支持上传照片自动冲印复古拍立得并挂上木墙或树梢。
- **霜窗哈气指绘 & 壁炉密信 & 时间锁礼盒**：在结霜大窗上指绘留笔迹、在壁炉藏烤显密信、给树上礼盒与雪花球设置跨时区倒计时解锁。
- **九首公版圣诞唱片 + 轻碰音效**：内置九首经典合唱/乐队实录与玻璃轻碰音效，网页按需加载，离线导出打包全曲库。
- **零后端分享与单文件离线导出**：
  - 轻量分享通过 `#c=` URL Hash 压缩传递（无需服务器存档）；
  - 也可直接导出**单文件 `北境星光.html`**，断网打开即可浏览、二次布置并回传接力。

## 本地运行与构建

需要 Node.js 20+（推荐 Node 22）：

```bash
npm ci
npm run dev
```

默认开发预览地址为 `http://127.0.0.1:4176/`。

生产构建与预览：

```bash
npm run build
npx --no-install vite preview --host 127.0.0.1
```

构建产物默认输出到 `dist-studio/`（包含 `index.html`、`config.js`、`_headers` 与 `assets/`），可直接拖放或通过 Wrangler 部署到 Cloudflare Pages 等任意静态托管平台。

## 自定义默认配置

修改 `public/config.js`（或构建产物根目录的 `config.js`）即可免改代码定制默认屋名、寄语、场景与树形，例如：

```js
window.__CABIN_CONFIG__ = {
  design: { version: 1, room: 'glass', species: 'nordmann', seed: 61220, front: 0 },
  scene: 'aurora',
  treeTheme: 'champagne',
  lightingIntensity: 108,
  snowIntensity: 80,
  hostName: '北境星光',
  greeting: '送你一座会下雪的圣诞房。'
};
```

更多模型参数与复现细节见 [`model-source/readme.md`](model-source/readme.md)。

## 开源许可与第三方声明

- 本项目原创源码与原创建模/渲染素材采用 **MIT License** 开源，详见 [`LICENSE`](LICENSE)。
- 三张室外实拍窗景（`ruka.webp`、`tromso.webp`、`manhattan.webp`）来自 Wikimedia Commons，分别遵循 **CC BY-SA 2.0 / CC BY-SA 4.0**；十首音乐与音效为公有领域（PD-USGov）或 **CC0 1.0**；全部上游依赖与第三方版权声明见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
