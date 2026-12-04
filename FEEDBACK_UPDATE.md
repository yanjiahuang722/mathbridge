> **Current status (Dec 4, 2026):** Both Formspree endpoints are connected in `js/feedback-config.js`; this guide describes earlier setup steps. For the current setup and validation, see [TWO_FORMS_SETUP.md](TWO_FORMS_SETUP.md).

# MathBridge 全站 Feedback 更新

这是以你最新上传的 mathbridge(1).zip 为基础制作的完整源码包，包含原网站、Probability Discovery Lab 和本次全站反馈功能。尚未代你部署。

## 新增内容

- feedback.html：网站通用反馈页，沿用原有纸张、便签配色。
- 原有 9 个 HTML 页面的页脚均增加 Feedback；About 页面也有明显入口。
- 选择网站区域、反馈类型，填写章节／题目／工具、说明和可选邮箱。
- 从课程或工具的 Feedback 链接进入时，自动带上页面地址、课程 id 或工具锚点及页面标题。
- 来源地址不会带上无关的查询参数，也不会公开本地电脑文件路径。
- 草稿暂存在当前标签页的会话存储中；刷新可以恢复，另有复制、TXT 下载和清除功能。
- 从另一个页面进入时保留未完成的旧草稿；可以明确选择为新页面重新写一份。
- Discovery Lab 的 Reflect、课程进度和原有工具、题库均保留。

## 目前还不能在线收件

按你本次的选择，先完成页面和接入代码，尚未创建你的 Formspree 收件表单。因此：

- Send feedback 暂时禁用，页面会显示 Online sending is not available yet。
- 这属于未连接后台的正常状态，不是代码出错。
- 复制、下载只保留一份笔记，不代表反馈已经发送。
- 以后只需修改 js/feedback-config.js 中的 formspreeEndpoint 一处。

详细开户、复制表单地址和真实接收测试步骤见 FEEDBACK_SETUP.md。

## 如何更新原来的 GitHub 项目

1. 解压完整包，打开其中的 mathbridge 文件夹。
2. GitHub Desktop 选中原仓库，点击 Repository → Show in Finder。
3. 若上传源码后没有再自行修改，复制新 mathbridge **里面的全部内容**到原仓库，同名文件和子文件夹选择替换。保留原仓库最外层文件夹，不要删除整个仓库，也不要再嵌套一个 mathbridge 文件夹。
4. CNAME 与你上传的版本保持一致；继续使用原域名。
5. 本地打开 index.html，点击页脚 Feedback，检查新页面。
6. GitHub Desktop 的 Summary 可填：Add sitewide feedback page and form integration
7. Commit to main，然后 Push origin。部署完成后在正式网站检查。

如果上传之后另有新改动，先保留那些改动，再按 GitHub Desktop 的文件差异更新。

## 已验证与后续验证

- 11 组纯函数测试：表单地址、来源 URL 过滤、课程和工具定位、文字边界及导出内容。
- 7 组提交／草稿逻辑测试：无配置不提交、可选邮箱、字段保留、验证失败、重复点击、返回恢复、存储失败与单独清理反馈草稿。
- 浏览器已检查具体课程和工具的来源填写、旧草稿保护、复制、TXT 下载、刷新恢复与新建笔记。
- 桌面、390px 手机宽度和 820px 平板宽度已检查；手机／平板内容没有横向溢出，手机上的复制、下载和清理操作区正常显示。
- 10 个 HTML 页面的相对资源路径与片段锚点检查通过；原有课程、题库、工具数据和 CNAME 保留。
- 接收方后台记录和邮件通知需要你配置自己的表单后，亲自提交一条测试进行确认。前端配置成功不等于实际接收已验证。
