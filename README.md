# 慢慢来 · 数独练习

React + TypeScript + Vite 静态数独网页游戏，适合发布到 `SisuMind/sudoku` GitHub Pages 项目站点：

**https://sisumind.github.io/sudoku/**

游戏在浏览器本地运行，关卡数据随站点发布，进度保存在浏览器 `localStorage`。

## 本地开发

```sh
npm install
npm run dev
```

## 发布到 GitHub Pages

将本项目推送到 GitHub 仓库 `SisuMind/sudoku`，然后在仓库 Settings → Pages → Build and deployment 选择 **GitHub Actions**。工作流会在 `main` 分支更新后自动构建并发布，Vite 资源路径已配置为 `/sudoku/`。

## 关卡数据

`src/puzzles.json` 收录 100 道数独题及其答案，四档各 25 道。题目按目标线索数量生成，并通过唯一解检查。重新生成题库：

```sh
npm run generate:puzzles
```

提示优先寻找裸单数与隐性单数；没有基础单数时会指向一个未填格，并逐层解释或代填。
