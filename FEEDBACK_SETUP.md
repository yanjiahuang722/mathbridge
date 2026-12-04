> **Current status (Dec 4, 2026):** Both Formspree endpoints are connected in `js/feedback-config.js`; this guide describes earlier setup steps. For the current setup and validation, see [TWO_FORMS_SETUP.md](TWO_FORMS_SETUP.md).

# MathBridge 反馈接收设置

反馈页面和全站入口已准备好。**目前尚未连接你的接收表单**：配置为空时，在线发送按钮不可用，页面会明确提示；复制、下载反馈和 GitHub Issues 入口仍可使用。

## 1. 创建自己的接收表单

1. 打开 [Formspree](https://formspree.io/)，用你长期使用的个人邮箱注册，并完成邮箱验证。
2. 在后台点击左上角加号，选择 **New Form**；名称填写 `MathBridge Website Feedback`。
3. 确认接收邮箱是你自己的邮箱。官方文档称其为 **Target Email**；新界面也可在表单的 **Workflow → Email → Settings** 中查看或调整。访客在网站填写的可选邮箱仅用于回复访客，不会改变你的接收邮箱。
4. 打开该表单的 **Integration**，复制 **Your form’s endpoint is:** 下方的完整地址，格式类似 `https://formspree.io/f/表单ID`。

这是公开的表单提交地址，**不是 API key**。这里只需要这个地址，不需要把 Formspree 密码、邮箱密码或 API key 写进网站或 GitHub。

## 2. 在 VS Code 修改一处配置

打开网站项目中的 `js/feedback-config.js`，找到：

```js
window.MathBridgeFeedbackConfig = Object.freeze({
  formspreeEndpoint: ""
});
```

把刚才复制的完整地址粘贴到 `""` 中间，保留引号和其他代码。不要填写邮箱地址，也不要原样填写“表单ID”这个示例。

保存文件，在 GitHub Desktop 中 **Commit**，再 **Push origin**。等待 GitHub Pages 部署完成后，重新打开网站的反馈页面；有效配置加载成功后，在线发送按钮才能使用。

## 3. 由你完成一次真实测试

在已发布的网站提交一条容易辨认的测试，例如 `MathBridge owner test — 日期`。访客邮箱可以留空；如果填写，应使用有效邮箱格式。

提交会离开 MathBridge，交给 Formspree 处理。按服务页面提示完成可能出现的 CAPTCHA 验证，并查看其成功或错误结果。无需为这个默认流程自行申请 CAPTCHA 密钥。

随后确认：

- Formspree 对应表单的 **Submissions** 中确实出现了这条测试。
- 你的接收邮箱收到通知；没收到时，检查垃圾邮件文件夹和接收邮箱设置。后台有记录与邮件已到达是两件事。

确认这两项后，再对外说明反馈通道已开通。若出现错误，先返回原页面保留内容并检查后台记录，避免连续重复发送。没有做过这次真实测试前，不能把“配置已填写”当作“接收已验证”。

## 访客看到的行为

- 反馈邮箱为可选项；不填写就无法通过邮箱回复该访客。保持后台规则与此一致，不额外设置邮箱必填。
- 草稿只暂存在当前浏览器标签页的 `sessionStorage` 中，**草稿保存、复制、下载都不等于已经发送**。它通常随标签页会话结束而清除，但浏览器恢复会话时也可能恢复；需要主动删除时使用页面的清除草稿功能。浏览器禁止存储时，以页面提示为准。
- 在线发送后由 Formspree 显示结果；MathBridge 不会凭本地保存记录宣称发送成功。
- GitHub Issues 是公开的备用反馈渠道，不要在那里填写私人联系信息或学生名单。

## 官方参考

- [创建 HTML 表单、邮箱验证与 Integration 地址](https://help.formspree.io/articles/building-your-form/building-an-html-form/)
- [修改接收邮箱](https://help.formspree.io/articles/form-and-project-settings/changing-a-form-email-address/)
- [Formspree 托管 CAPTCHA 页面与可选自定义方式](https://help.formspree.io/articles/form-and-project-settings/adding-a-custom-recaptcha-v2-key/)
- [API keys 不用于普通表单提交](https://help.formspree.io/articles/the-forms-api/api-keys/)
- [Submissions 页面](https://help.formspree.io/articles/form-and-project-settings/exporting-submissions/)
