# 本机工作规则

本机为 Windows 环境。读取、写入文本文件时必须显式使用 UTF-8，避免中文路径和中文内容乱码。

## 项目目录权威与 Open Design 开发入口（强制）

- 项目根目录、Git 工作区和 Open Design 应打开的目录是：`C:\Users\admin\Documents\ChatGPT\PBRrender\ztovalue-main-complete`。
- 禁止把 `dist\` 单独作为 Open Design 项目或源码目录。`dist\` 是被 `.gitignore` 忽略的构建产物，每次构建会先删除再完整生成，直接修改会在下次构建时丢失。
- 页面源码位于 `src\pages\`，样式源码位于 `src\styles\legacy\`，JavaScript 源码位于 `src\scripts\legacy\`，图片、视频、字体等公共资源位于 `public\`。
- `scripts\build-site.mjs` 是源码到 `dist\` 的构建权威：复制 `public\`、页面、样式和脚本，并根据目标部署根路径重写资源路径。
- 新工具或新会话开始工作前必须先读取本文件，并检查 `git status --short`、当前分支、当前提交和相关构建脚本；不得根据旧会话描述直接覆盖当前状态。

## Cloudflare 演示部署标准流程

涉及 Cloudflare Pages、企业官网演示部署、自定义域名或重新发布时，必须使用 `$cf-pages-demo-deploy` 技能：

`C:\Users\admin\.codex\skills\cf-pages-demo-deploy\SKILL.md`


Cloudflare 自定义域名从 `/` 提供网站，因此必须运行根路径构建：

```powershell
npm.cmd run build:cloudflare
```

部署前校验

```powershell
npm.cmd run check:cloudflare
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.codex\skills\cf-pages-demo-deploy\scripts\inspect-pages-output.ps1" -Path ".\dist" -ForbiddenBasePath "/ztovalue/"
```

需要本地检查时运行：

```powershell
npm.cmd run preview:cloudflare
```

默认预览地址为 `http://127.0.0.1:4180/`，冲突就用其他临时端口

### 当前生产承载与迁移边界

- 截至 2026-08-12，正式入口为 `https://ztovalve.astsoso.com/`，实际由 Cloudflare Worker `demo-ztovalve` 承载静态资源，不是 Cloudflare Pages 项目。
- 旧 GitHub Pages 地址是过期兼容副本，不得作为正式交付入口。
- 更新当前线上网站与迁移为 Cloudflare Pages 是两项不同操作。迁移时必须先创建并验证新的 Pages 项目和 `*.pages.dev` 地址，再经用户明确授权迁移自定义域名。
- 禁止为了迁移擅自删除或替换现有 Worker、自定义域或 DNS 记录；未明确要求清理时保留旧别名。

### 构建排除项

- `src\pages\roked\8.html` 是历史禁用文件，只保留为来源证据，不得进入 `dist\`。
- `public\assets\upload\images\zt-hero-fixed-ball-valve\` 是已淘汰且未被引用的旧 Hero 目录，只保留为本地历史证据，不得进入 `dist\`。
- 当前生产 Hero 序列为 `public\assets\upload\images\zt-hero-fixed-ball-valve-v2\`，除非新的版本化 Hero 通过独立媒体与浏览器验收。

### 交接最小信息

交接必须记录当前分支、提交 SHA、`git status --short`、构建命令、输出文件数、最大文件、平台类型、Worker/Pages 项目名、客户入口、部署版本和未解决限制。不得把本地候选验证等同于线上生产验证。
