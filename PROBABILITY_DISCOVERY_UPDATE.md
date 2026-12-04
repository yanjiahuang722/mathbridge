# MathBridge · Probability Discovery Lab 更新说明

这是更新后的**网站源码包**，尚未替你部署到 `learnmathbridge.org`。复制到原来的 GitHub 仓库并 Commit、Push 后，线上网站才会更新。

## 新增了什么

- **概率探索课**：`probability-discovery.html`，约 30 分钟，依次完成 Predict（预测）、Experiment（实验）、Explain（解释）、Check（小测）、Reflect（反馈）。
- **模拟实验**：新实验、继续同一实验、多次独立实验比较，以及从实际曲线中寻找暂时远离目标概率的步骤。每条实验最多 10,000 次投掷。
- **前后测**：各 3 道概念题；前测先保留预测，后测提供选项对应的解释。
- **教师指南**：`probability-discovery-guide.html`，包含教学流程、讨论问题和答案。
- **可打印学生任务单**：`resources/probability-discovery-worksheet.html`，内容与网页的六道题一致。

课程入口已经加在 **Home 的统计条下方、Learn 的课程目录前、Math Lab 的工具目录前及大数定律工具内**。原有课程、题库和 12 个独立工具保留。

## 学习记录和反馈如何收集

- 答案、实验、文字解释和反馈保存在学生当前浏览器中；浏览器允许保存时，重新打开可以继续。
- **不会自动发送给 MathBridge，也没有后台自动汇总。** 若浏览器禁止本地保存，页面会提示及时下载。
- 点击 **Download learning record** 导出 TXT，包含答案、近期实验、观察和反馈。
- 点击 **Export CSV** 导出一行汇总，便于加入你们的记录表。
- 学生自行决定是否把文件发送给你们。文件含文字回答，分享前应先检查内容。
- 最初预测与**第一次后测成绩**会保留。点击 **Try these questions again** 的重做属于练习，记录最新结果和尝试次数，不覆盖第一次后测。
- 多人共用一台设备时，先导出上一位学生要保留的记录，再展开 **Start again on this device**，点击 **Clear this activity and start again**。同一份记录重复导出，不代表新增了一位学生。

## Mac 上如何加入原来的项目

1. 解压下载的代码包，打开里面的 `mathbridge` 文件夹。
2. 在 **GitHub Desktop** 选择原来的 MathBridge 仓库，再点 **Repository → Show in Finder**。这个目录应能看到 `index.html`、`learn.html`、`css` 和 `js`。
3. 将更新的根目录 HTML 和本说明复制到这个仓库根目录；同名文件选择替换。**不要把整个外层 `mathbridge` 文件夹放进去，否则会多套一层。**
4. 合并 `css`、`js`、`assets`、`resources` 的内容。最稳妥的方式是分别打开这些文件夹，把里面新增的文件复制到仓库的同名文件夹；缺少 `resources` 就新建。保留目标文件夹内原有文件，不要整目录删除重建。
5. 保留仓库原有的 `CNAME`，其中应是 `learnmathbridge.org`。本次提供的 `CNAME` 与上传版本一致。
6. 在 GitHub Desktop 检查 Changes。Summary 可填：`Add Probability Discovery Lab and teaching resources`。
7. 点击 **Commit to main**，再点击 **Push origin**。若 Desktop 显示需要先拉取，先完成 **Fetch/Pull origin**，再检查并推送。
8. 等待 GitHub Pages 部署完成，打开 `https://learnmathbridge.org/probability-discovery.html`，并测试 Home、Learn、Math Lab 的新入口。

## 第一次试教前检查

1. 完成一次预测、实验、解释、后测和反馈。
2. 下载 TXT 与 CSV，确认能找到文件并读到自己的记录。
3. 刷新页面，确认记录恢复；试一次后测重做，确认第一次成绩仍然保留。
4. 打开教学指南和任务单，按参与人数准备设备或打印件。
5. 正式给新学生使用前，开始一个新会话，避免携带你的测试答案。

## 已完成的验证

- 纯数学模型的 **15 项定向测试通过**，覆盖边界输入、独立批次、延伸实验不改旧结果、曲线波动和评分。
- 已检查实际页面的保存、后测重做、刷新恢复、重新开始，以及 TXT／CSV 导出流程。
- 已检查桌面与 390／820 像素预览宽度下的排版；页面未出现横向溢出。
- 新增或修改的六个 HTML 页面：184 处相对路径引用、43 个片段链接均有效，未发现重复 ID。
- 本地记录用于学习和试教复盘；三题前后测与小规模试用结果不能单独证明教学效果的因果关系。
