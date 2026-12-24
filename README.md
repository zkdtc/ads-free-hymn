# 同颂 Together

面向唱诗班、查经小组的 YouTube 歌单网页。中文界面，手机和电脑均可使用。

## 功能

- 默认五个输入位，支持 1–50 个 YouTube 视频；可批量粘贴。
- 支持 watch、youtu.be、shorts、live、embed 链接及起播时间。
- 自定义歌单和每首诗歌名称，调整顺序、删除、自动保存本地草稿。
- 生成播放页面；手动首次播放后可自动接续下一首，也可关闭连播或循环歌单。
- 手机适配、专注模式、键盘操作、播放器错误提示。
- 歌单编码在分享链接的 URL fragment 中；接收方无需登录或数据库即可打开。
- 导出包含歌单数据、样式和逻辑的单个 HTML，支持重新导入编辑。

## 本地使用

需要 Node.js 20+ 和 Python 3（仅本地开发服务器使用）。无 npm 依赖。

```bash
npm test
npm run build
npm run dev
```

然后打开 http://localhost:3000 。也可以用任意静态 HTTP 服务器托管 `dist/`。

## 部署到 Vercel

### 最快：Vercel Drop

1. 在 https://vercel.com/drop 登录你的 Vercel 账号。
2. 将本项目的 `dist` 文件夹拖入页面。它包含可直接托管的 `index.html`。
3. 部署完成后，打开 Vercel 返回的 HTTPS 网址。

### 使用 Git（方便后续更新）

1. 将本目录提交到自己的 GitHub / GitLab / Bitbucket 仓库。
2. 在 Vercel 点击 **Add New → Project**，导入该仓库。
3. Root Directory 选本项目目录。若仓库根目录就是本项目，保持默认。
4. Framework Preset 选 **Other**。`vercel.json` 已配置 Build Command 为 `npm run build`，Output Directory 为 `dist`。
5. 不需要环境变量、API Key 或数据库。点击 **Deploy**。

### Vercel CLI

在安装 Node.js 的自己的电脑上运行：

```bash
npx vercel login
npx vercel --prod
```

## 聚会前检查

1. 从已部署的 HTTPS 网址打开工具，输入真实的视频链接并生成。
2. 点击开始播放，检查每个视频允许嵌入，并检查聚会现场网络与音响。
3. 测试自动下一首、手动切换、手机、投屏，以及分享链接从另一台设备打开。
4. HTML 导出文件仍然依赖网络和 YouTube；请通过 HTTP(S) 托管使用，不是离线音视频。

## 技术说明与限制

- 纯 HTML/CSS/JavaScript，无服务端；YouTube IFrame Player API 在用户首次点击播放时加载。一个播放器顺序切换视频。
- 遵循 YouTube 播放器规则；项目名称 ads-free-hymn 不表示可以移除或屏蔽广告，也不保证无广告。没有代理、抓取、下载或绕过播放限制。
- 浏览器可能限制有声自动播放；界面会提示点击播放器。自动连播、嵌入限制、区域限制、私密或删除的视频均由 YouTube 决定。
- YouTube 要求有效的页面来源；直接以 file:// 双击 HTML 可能出现错误 153。优先使用部署后的 HTTPS 地址。
- 歌单信息存放在链接中，不上传到本应用服务端。拿到链接的人可以读取视频编号及自定义名称；不要在歌单名称中放敏感信息。首次播放会连接 YouTube。
- 草稿保存在浏览器 localStorage，不会跨设备同步。浏览器禁止本地存储时仍可生成、导出及分享。
- 歌名由用户选填，未调用 YouTube Data API 自动获取标题；保留视频原顺序及重复项。
- URL 分享的长度受浏览器及聊天软件限制。较长歌单可改用 HTML 导出文件。
- 不附带示例音乐或预置媒体，也不会默认自动播放。

官方参考：
- https://developers.google.com/youtube/iframe_api_reference
- https://developers.google.com/youtube/player_parameters
- https://vercel.com/docs/deployments

## 本次验证范围

Node 内置测试覆盖链接解析、安全校验、中文分享链接、HTML 导出回读，以及用模拟 YouTube API 检查顺序播放、暂停和生命周期。已检查静态构建。

当前执行环境缺少可用的受支持浏览器预览入口，未验证真实浏览器布局与真实 YouTube 媒体播放。当前工作区的 Vercel 连接被管理员禁用，未部署到 Vercel；发布需在你的账号完成。
