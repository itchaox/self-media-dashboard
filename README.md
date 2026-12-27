# 阿超自媒体工具台

React + Ant Design + Vite，包含空行去除器、商单自荐邮件模板、提示词管理和字数统计。

## 开发

使用 Node.js 22.12 或更高版本。执行 `npm install`，然后 `npm run dev`。
访问 http://localhost:8765；修改文件自动更新。

## 提示词管理

使用 Google 账号通过 Neon Auth 登录。已有有效会话时会自动读取云端提示词和测评模板。请选择与原账号相同的 Google 邮箱。首次关联若提示需要验证旧邮箱，按页面指引完成验证即可。页面不提供独立的注册或密码登录。

按 `.env.example` 配置 `VITE_NEON_AUTH_URL` 和 `VITE_NEON_DATA_API_URL`。在 Neon 项目对应分支的 Better Auth 设置中启用 Google，并将开发及部署来源加入受信任域名。应用通过 `import.meta.env.BASE_URL` 返回提示词管理页。正式发布时按 [Neon 的 Google OAuth 配置说明](https://neon.com/docs/auth/guides/setup-oauth) 在 Neon 后台配置自己的 Google OAuth 客户端，密钥不要放进前端或仓库。

## 构建

执行 `npm run build`，产物位于 `dist/`。`npm run preview` 可预览构建结果。请通过服务器访问，不再支持双击源 HTML。

## 字数统计

在 `tools/word-counter.html` 输入或粘贴文案即可实时统计，无需登录。文案只在浏览器内处理。总字数忽略空白，汉字和标点逐个计数，连续英文字母或数字各算一个字。字节数包含空白，GBK 按 ASCII 1 字节、其他字符 2 字节估算。运行 `npm test` 验证统计规则。

## 结构

- `src/main.jsx`：应用入口、首页、主题及提示词管理。
- `src/ToolPage.jsx`：React 状态与 Ant Design 控件驱动的邮件模板和空行去除器。
- `src/WordCounter.jsx` 和 `src/lib/countText.js`：字数统计页面和计算逻辑。
- `src/BlankLineMarkup.jsx` 和 `src/EmailTemplateMarkup.jsx`：两个工具页的文案和页面结构，由 React 直接渲染。
- `src/optimize.js`：保留原有 Markdown 算法。
- `src/style.css`：共享样式，Tailwind 在本地构建。

原 `tools/*.html` 地址保持不变。邮件模板和主题沿用浏览器存储，提示词和测评模板统一从 Neon 读取。
