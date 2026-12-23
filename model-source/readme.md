# 北境星光 · 模型与离线复现

## 本地入口

使用项目的锁文件安装依赖。开发预览用 `npm run dev`。正式离线样例须先运行 `npm run build`，再用 `npx --no-install vite preview --host 127.0.0.1` 打开生产构建。产物目录为 `dist-studio`。每次分发使用独立空目录，避免把此前构建的散列文件打进去。

新访客进入玻璃花房，初始搭配从红金配方取随机种子，随本地草稿保留。打开「自由装饰」，上方组合场景和树形，按「换搭配」重新选择未编辑的挂点。点挂饰后点树枝，或直接拖放。点已有饰品可替换、调大小、取下。通过「礼物」打开铃、礼盒、雪花球和祝福。照片可从照片墙换图、改标题或挂到树上。完成时把当前转向设为正面。

## 两组复现参数

在两份独立构建的 config.js 中分别使用下面的内容，以不带散列和既有本地草稿的独立浏览器上下文打开。可把配置放在构建前的 public 目录或构建后与 index.html 同级的位置。

```js
window.__CABIN_CONFIG__ = {
  design: {version: 1, room: 'glass', species: 'snow', seed: 70921, front: 0.17},
  scene: 'aurora', treeTheme: 'frost', lightingIntensity: 108, snowIntensity: 80,
  hostName: '湖畔初雪', greeting: '愿你推开窗，就看见今年的第一场雪。'
};
```

```js
window.__CABIN_CONFIG__ = {
  design: {version: 1, room: 'cabin', species: 'pine', seed: 96342, front: -0.26},
  scene: 'candlelight', treeTheme: 'champagne', lightingIntensity: 118, snowIntensity: 45,
  hostName: '松枝来信', greeting: '壁炉旁留了你的座位。'
};
```

生产预览点「分享 → 保存互动网页」。HTML 包含 JS、样式、房间材料、默认照片、灯位、配置和自选照片。断网用支持 WebGL 2 的浏览器打开，编辑后还能再导出。新收件人通过本机地址无法访问发送者的服务。含照片时优先用 HTML，链接使用压缩照片，过长可能被聊天软件截断。网页和链接内的祝福、照片、密信均可提取。收起霜窗后分享只发送树，保留霜窗时可发笔迹或合画。两份配置可独立导出 HTML，示例无需 Blender、云端或额外网络资源。

## 参数和兼容策略

- `src/state/cabinState.ts` 负责本地草稿、config.js 和 #c=。独立保存房间、树种、无符号 32 位搭配种子、正面弧度、夜景、树色和手工挂件。旧版无 design 的草稿、链接和配置使用 cabin、classic、seed 0。零种子沿用原先的 base 编号。auto 表示改过的搭配挂件，new 表示新增。照片完整像素在离线文件和配置里，链接按勾选状态携带。接收端不写入作者草稿。
- `src/engine/conservatory/firBranches.ts` 按节高、水平伸长、末端抬升、主枝数量生成轮生骨架。树种为 classic、nordmann、snow、pine。树身固定伪随机序列从 43567 开始，与搭配独立。新增树用螺旋投影定位灯座，原杉保留旧灯位。每单位 0.00225 米，地面 y 为 −1260，树中心 x 为 1360。
- `spruceTreeBuilder.ts` 和 `rime.ts` 生成针束、树皮与积雪。近处换带折脊的针叶，紧凑设备使用轻量针束。挂件阴影在布置改变后按枝梢预计算。外露挂点按 32 个方位和 40 单位高度分层。挂件位置保存为局部标准尺寸中心，按 `hanging.ts` 还原钩位。切换树形按最近外枝投影，原坐标保留。
- `heirlooms.ts` 和 `ornamentsAndLights.ts` 生成冰晶、鳞片松果、灯屋、红球、金坠、丝绒结、帽圈、灯丝及反射。按种子选配方和角度，先排 48 个候选位，再避开手动挂位、照片和礼物。修改 v1 算法或随机调用顺序会影响已发送作品，后续版本应另设分支。
- `glasshouse.ts`、`alpineLake.ts`、`conservatoryRoom.ts`、`winterNight.ts` 提供花房拱架、窗肋、霜枝、植物、山脊、冷杉、灯屋、湖面和天空。木屋和花房共用照片墙、壁炉、草垫和动态天气。环境反射和窗内静态倒影在建房时计算，树灯分别投影到窗和地面。视角横移限于 ±196 单位，仍使用正面玻璃参考镜头，局部反射和软阴影是近似值。
- `LuxuryCabinStage.ts` 管理场景切换、手势和释放。换树重建树冠，复用相片和礼物。换房间重建静态环境，复用树和交互物。静态降动效时跳过未变化的场景重绘。

## 最小候选源码清单

独立目录只收入 index.html、package.json、package-lock.json、tsconfig.json、vite.config.ts、src 内的 TS、TSX 与 CSS、无个人数据的 public/config.js、model-source 下的文档和生成器。资源按下一节生成到候选目录。排除 tools、raw_assets、历史交付、旧构建、node_modules、验证记录、工作材料和孤立的 src/engine/conservatory/fir.webp。依赖按锁文件恢复。分发前核对锁文件的下载地址、依赖声明、第三方署名及原项目权利归属。

### 资源来源与替代

| 内容 | 本地证据与处理 |
| --- | --- |
| 程序模型与着色器 | 新文件直接生成几何和材质。原树、木屋、礼物、壁炉与照片均有项目内 Three.js 源码。当前场景入口没有外载 GLB 或字体。历史源码授权由维护者确认。 |
| 参考原理 | [ProcThreeTree](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/library/conifers.md) 的主轴、交错侧枝与针束，[3d-room](https://github.com/itsLucas02/3d-room) 的静态照明和实时光效分工。仅参考原理。 |
| 木材、墙面、地毯 | 本地既有材质脚本显示 oak、plaster、runner 取样自 scene_candlelight，原图授权待核。stone 和 wool 可由噪声生成。 |
| 天空、灯位 | 极光、城市和雪林三张窗景来自 Wikimedia Commons。开源候选包中的木屋窗景 forest.webp 由脚本生成。各项来源、许可与改动详见 THIRD_PARTY_NOTICES.md。lights.json 由 nordmann_4k 亮点提取，新树完全程序布灯，花房独立生成天幕与远山。 |
| 照片及首屏 | polaroid_1 至 polaroid_6 和 opening-wide、opening-portrait 缺少可证明再分发的授权链，使用替代生成器。个人导入的照片和文案不进入示例包。 |
| 音乐、音效与字体 | 九首实录包括《平安夜》《铃儿响叮当》《装点厅堂》《祝你圣诞快乐》《普世欢腾》《圣善夜》《圣诞树》《听啊，天使高声唱》和《钟声颂歌》。网页按需播放，离线导出包含全曲库。玻璃轻碰音效来自 Kenney。音频来源和许可见 THIRD_PARTY_NOTICES.md。CSS 和画布调用系统字体，不附字体文件。 |

候选目录需有 Python、NumPy 和支持 WebP 的 Pillow。在全新候选根目录执行 `python -X utf8 model-source/winter-materials.py public/assets`。生成器要求目标目录尚未创建，生成 6 张插画样片、2 张启动图、6 张材质与一份旧树替代灯位。它只读取参数，所有图案来自数学函数和固定种子。替代版的图案与旧木屋灯光有差异，保留原资产的本地版可还原旧灯位。生成后再构建。

### 依赖证据

版本和声明取自 package-lock.json 及已装包的 LICENSE。候选成品需带实际打包依赖的完整版权及许可文本，包含间接依赖。此表供核对，未向整个仓库授予许可证。

| 项目 | 已查声明 |
| --- | --- |
| three 0.172.0 及 examples，React 与 React DOM 19.3.1，radix-ui 1.8.4，cn 0.5.2，lz-string 1.5.0，qrcode 1.5.4 | MIT |
| lucide-react 1.89.0、canvas-confetti 1.9.4 | ISC。Lucide 的 LICENSE 另含部分 Feather 图标的 MIT 文本。 |
| @ui-sdk/core 与 @ui-sdk/react 0.1.0-beta.13、class-variance-authority 0.7.1 | Apache-2.0，随包检查 NOTICE。 |
| src/components/liquid-glass | 源码头标明 bilalgursen/liquid-glass 的 MIT 来源，glass-wave-model 与 renderer 含 Jakub Antalik 的 MIT 全文。保留原头注，补核整套来源与上游版权文本。 |
| sculta-3d 0.4.6 | 锁文件列为 GPL-3.0-or-later 开发依赖。当前运行源码未引用它。候选包排除本地工具、二进制及生成缓存，进一步核对是否需要此开发依赖。 |
| 构建与生成 | Vite、TypeScript、Tailwind 等版本按锁文件恢复，Python、NumPy、Pillow 只供生成替代图案。实际分发清单及许可证汇总待执行档按产物核实。 |
