<div align="center">

  <img src="assets/logo_sky_zhiyi.png" alt="SKY 职忆图标" width="120">

  <h1>SKY 职忆 2.0｜基于职业记忆的大学生求职工作台</h1>

  <p><strong>让每一段经历，都成为走向未来的积累。</strong></p>

  <p>从职业档案、岗位匹配到简历制作与面试训练，将大学生的成长经历串联成完整的求职流程。</p>

  <p>
    <a href="https://lovesky514514-cmd.github.io/SKY-ZhiYi-2.0/">在线体验</a> ·
    <a href="https://lovesky514514-cmd.github.io/SKY-ZhiYi-2.0/resume-studio/">简历工坊</a> ·
    <a href="docs/workbench-flow.md">开发文档</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/version-v2.0-3D5BD9" alt="Version">
    <img src="https://img.shields.io/badge/platform-Web-398B73" alt="Platform">
    <img src="https://img.shields.io/badge/license-MIT-64748B" alt="License">
    <img src="https://github.com/lovesky514514-cmd/SKY-ZhiYi-2.0/actions/workflows/pages.yml/badge.svg" alt="Build">
  </p>

</div>

## 项目简介

求职不应该从一张空白简历开始。SKY 职忆以个人职业记忆为核心，将学习、项目、科研、实习及面试反馈整理为可追溯的职业事实，在不同求职任务中复用已经确认的经历。

网站无需注册账号、安装 AI 软件、配置显卡或填写 API Key。

## 功能

| 模块 | 能力 |
| --- | --- |
| 工作台 | 求职目标、下一步行动、到期提醒、简历管理 |
| 职业档案 | 材料导入、事实分类、去重、冲突检测、来源追溯与本人确认 |
| 岗位中心 | 手动及批量导入、硬条件核对、技能与经历匹配 |
| 我的求职 | 投递记录、状态历史、重要日期及关联简历版本 |
| 求职助手 | 本地轻量意图识别、任务规划、记忆召回与工具交接 |
| 面试训练 | 24 道通用题、六类专项练习、回答记录、反馈与复盘 |
| 简历工坊 | 25 套模板、A4 画布编辑、版本管理、证据关联、PDF / Word / JSON / 文本导出 |
| 设置与备份 | 深浅色主题、首次引导、完整备份与恢复 |

## 使用方式

1. 打开[SKY 职忆](https://lovesky514514-cmd.github.io/SKY-ZhiYi-2.0/)，完成或跳过首次引导。
2. 填写求职目标，导入个人经历，并确认可用于求职的职业事实。
3. 导入招聘信息，查看岗位硬条件及经历匹配结果。
4. 在简历工坊制作岗位简历，记录投递进度，开展面试训练。

## 技术架构

```mermaid
flowchart TD
    A[个人经历与原始材料] --> B[事实提取与分类]
    B --> C[去重、冲突检测与本人确认]
    C --> D[职业记忆引擎]
    E[求职任务] --> F[本地轻量意图分类器]
    F --> G[任务规划]
    D --> H[任务导向检索与预算约束]
    G --> H
    H --> I[岗位匹配与简历制作]
    H --> J[面试训练与求职助手]
    I --> K[投递与求职记录]
    J --> L[面试反馈]
    L --> B
```

- **职业记忆**：事实级存储、来源关联、版本修订、隐私隔离及任务导向召回。
- **预算约束检索**：字符与词项匹配、同源事实关联、字节预算及结果数量限制。
- **本地推理**：字符 N-gram、TF-IDF 与最近原型分类，内置 KB 级模型，无需额外模型下载。
- **岗位匹配**：硬条件优先，结合已确认经历与求职偏好计算参考评分。
- **简历引擎**：统一文档模型，画布编辑与导出共享数据，支持证据关联及历史版本。
- **Web 部署**：原生 JavaScript、CSS、LocalStorage、Service Worker 与 GitHub Pages。

## 当前状态

当前版本：**2.0**。

职业记忆引擎、轻量任务分类器及简历工坊均已接入工作台。记忆检索采用本地词项匹配与固定字节预算，完整向量检索、后台记忆整合及动态预算优化属于后续研究方向。

岗位信息由用户导入，不提供实时招聘检索或自动投递。求职匹配分仅供参考，个人资料保存在当前浏览器，建议定期导出备份。

## 仓库结构

```text
index.html          工作台入口
assets/             品牌与网页资源
css/                视觉样式与响应式布局
js/workbench/       岗位匹配、任务规划与工作台
resume-studio/      职业记忆、简历编辑与导出
tests/              单元测试与浏览器回归
scripts/            源码隐私检查
docs/               技术与维护文档
workbench-worker.js 离线资源缓存
```

## 本地运行

```bash
python -m http.server 5001
```

访问 [http://127.0.0.1:5001/](http://127.0.0.1:5001/)。无需编译或启动后端服务。

## 开发与测试

```bash
node scripts/audit-source.mjs
node --test tests/*.test.mjs
npm install --no-save --no-package-lock playwright@1.51.1
npx playwright install chromium
node tests/browser-layout.mjs
```

GitHub Actions 在源码检查、单元测试与浏览器回归通过后自动发布。

- [职业工作台与求职流程](docs/workbench-flow.md)
- [本地轻量模型](docs/local-ai.md)
- [记忆引擎源码](resume-studio/career-memory.mjs)
- [界面布局系统](docs/layout-system.md)
- [源码维护规范](docs/source-maintenance.md)
- [自动化测试与部署](https://github.com/lovesky514514-cmd/SKY-ZhiYi-2.0/actions)

## 致谢与许可证

- 精选简历模板布局参考 [resume-builder-skill](https://github.com/yanliudesign/resume-builder-skill)，详见[模板来源](docs/curated-template-provenance.md)。
- 简历导入导出使用 PDF.js、docx、fflate 等开源组件，相关版权及授权见[第三方声明](THIRD_PARTY_NOTICES)。
- 本项目采用 [MIT License](LICENSE)。

---

<div align="center">
  <strong>让每一段经历，都成为走向未来的积累。</strong>
</div>
