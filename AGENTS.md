# 项目协作规范

## Git 提交与推送

当用户要求「提交代码」或类似指令时，**不要再反复询问确认**，直接完成以下流程：

1. 查看当前变更，使用 `git add` 暂存本次相关修改（避免误提交无关或敏感文件）。
2. 根据实际改动自动编写简洁准确的中文 commit message（使用 `feat:`、`fix:`、`style:`、`refactor:`、`chore:` 等前缀）。
3. 执行 `git commit` 后，**先执行 `git pull --rebase origin main`** 同步远端最新提交（尤其是用户在线上网页通过 GitHub API 直接修改并提交的 `src/data/prompts.json`；如遇 `prompts.json` 冲突则按条合并保留双方改动，不覆盖线上数据），再执行 `git push origin main` 推送到远端。

## 提示词数据与部署说明

- 提示词数据存储在 `src/data/prompts.json`，支持在线上网页通过浏览器本地保存的 GitHub Token 直接提交回 `main` 分支。
- 在本地启动开发或做新需求改动前，如工作区干净可先顺手 `git pull --rebase origin main` 拉取线上最新的提示词数据。
- 本项目通过 `.github/workflows/deploy.yml` 在推送到 `main` 分支后自动执行 `npm run build` 并部署到 GitHub Pages（`https://itchaox.github.io/self-media-dashboard/`）。
- 生产构建使用子路径 `/self-media-dashboard/`（本地 `npm run dev` 为 `/`），页面内跳转链接统一基于 `import.meta.env.BASE_URL` 拼接。
