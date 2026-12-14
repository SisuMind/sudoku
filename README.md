# 慢慢来 · 数独练习

React + TypeScript + Vite 静态数独网页游戏，适合发布到 `SisuMind/sudoku` GitHub Pages 项目站点：

**https://sisumind.github.io/sudoku/**

游戏在浏览器本地运行，关卡数据随站点发布，进度保存在浏览器 `localStorage`。

## 已有功能

- 手机点选空格后弹出完整的 1–9 数字键盘，不替玩家自动筛选答案；笔记模式下可手动记候选数。
- 行、列或宫内出现重复数字时自动标红。
- 记录每关用时；重开页面会从已保存的时间继续。
- 支持亮色/暗色主题，以及可开关的卡通涂鸦背景。
- 关卡按顺序解锁：完成本档 25 关后开放下一档。
- 每关提示有次数上限：入门 1 次、简单 2 次、中等 3 次、困难 4 次；分步展开同一条提示只扣 1 次。
- 支持通关礼花、撤销、重做、键盘输入和本机进度保存。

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
