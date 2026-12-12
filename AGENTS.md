# 项目协作规范

## Git 提交与推送

当用户要求「提交代码」或类似指令时，**不要再反复询问确认**，直接完成以下流程：

1. 查看当前变更，使用 `git add` 暂存本次相关修改（避免误提交无关或敏感文件）。
2. 根据实际改动自动编写简洁准确的中文 commit message（使用 `feat:`、`fix:`、`style:`、`refactor:`、`chore:` 等前缀）。
3. 执行 `git commit` 后，直接执行 `git push origin main` 推送到远端。

## 部署说明

- 本项目通过 `.github/workflows/deploy.yml` 在推送到 `main` 分支后自动执行 `npm run build` 并部署到 GitHub Pages（`https://itchaox.github.io/self-media-dashboard/`）。
- 生产构建使用子路径 `/self-media-dashboard/`（本地 `npm run dev` 为 `/`），页面内跳转链接统一基于 `import.meta.env.BASE_URL` 拼接。
