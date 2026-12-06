# SKY 职忆 2.0

面向大学生的本地优先求职工作台。

[在线入口（Pages 启用后）](https://lovesky514514-cmd.github.io/sky-zhiyi2.0/)

## 功能

- 职业档案与记忆、岗位导入和匹配、求职管理、面试训练及本地任务助手。
- 25 套简历模板，原位编辑、版本管理、证据关联、PDF 打印、Word/JSON/文本导出。
- 原有蓝白品牌、非对称对齐布局、粒子和切页动效。

## 部署

本仓库为 GitHub Pages 静态版。将 `main` 分支根目录设为 Pages 发布来源即可；资源引用支持项目子路径。无需构建，不需要 API Key。

个人资料保存在当前浏览器内，迁移站点需手动导入备份。GitHub Pages 不运行 Flask，因此本版仅提供本地规则建议，不含未经核验的历史招聘数据，也不宣称实时招聘搜索。

本地预览：在仓库根目录运行 `python -m http.server 5001` 后访问 `http://127.0.0.1:5001/`。

## License

[MIT](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES) · [模板来源](docs/curated-template-provenance.md)
