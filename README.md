# SKY 职忆 2.0

<div align="center">

<img src="assets/logo_sky_zhiyi.png" width="88" alt="SKY 职忆">

面向大学生的本地优先求职工作台。

[在线体验](https://lovesky514514-cmd.github.io/sky-zhiyi2.0/) · [简历工坊](https://lovesky514514-cmd.github.io/sky-zhiyi2.0/resume-studio/)

</div>

## 功能

- 职业档案、岗位导入与证据匹配、投递管理。
- 本地轻量任务分类器、面试题库与训练记录。
- 25 套简历模板、画布编辑、历史版本、PDF / Word / JSON / 文本导出。
- 浏览器本地存储、备份恢复，无需账号或 API Key。

## 本地运行

```bash
python -m http.server 5001
```

访问 `http://127.0.0.1:5001/`。GitHub Pages 通过 Actions 测试后自动发布。

## 测试

```bash
node scripts/audit-source.mjs
node --test tests/*.test.mjs
npm install --no-save --no-package-lock playwright@1.51.1
npx playwright install chromium
node tests/browser-layout.mjs
```

## 项目结构

| 路径 | 用途 |
|---|---|
| `js/workbench/` | 工作台、岗位匹配、任务规划 |
| `css/` | 品牌样式、响应式布局 |
| `resume-studio/` | 简历编辑、记忆、导入导出 |
| `tests/` | 单元与浏览器回归 |
| `scripts/` | 源码隐私检查 |

个人数据保存在当前浏览器。备份文件含个人资料，请勿提交至公开仓库。岗位信息由用户导入，不提供实时招聘检索。

## License

[MIT](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES) · [模板来源](docs/curated-template-provenance.md)
