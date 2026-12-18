# LearnLoop Web

[在线练习](https://learnloop-study.shortmill64.chatgpt.site/) · [浏览源码](https://learnloop-study.shortmill64.chatgpt.site/repo/)

打开[自由提问](https://learnloop-study.shortmill64.chatgpt.site/#ask)，贴入问题、代码或笔记，继续追问、索取提示、换个例子或提交复盘。也可以从侧栏进入原有 6 个练习。两种模式的学习记录保存在当前浏览器，可在「学习记录」中回看和清除。

## 对话方式

在「附上课文、笔记或代码」中粘贴原文，或导入 UTF-8 的 TXT、MD 文件。每次最多提供 12000 字材料，每条提问最多 6000 字。可以直接说“请告诉我结论”，也可以说“只提示我下一步”。请核查模型的回答和引文。

- 云端 AI 默认使用 GPT-4.1 mini。点击连接后加载 [Puter](https://docs.puter.com/AI/chat/)，登录并确认后才发送内容。该讨论的原文、最初问题、当前输入和最近至多八轮对话会发给外部模型服务，可能消耗个人额度或产生费用。新讨论需要再次确认。请勿提交隐私或密钥。在「切换方式」里可以退出登录。清除本机记录仅影响当前浏览器。
- 设备 AI 由浏览器中的 Web Worker 推理。首次确认后从 jsDelivr 和 Hugging Face 下载 Transformers.js 3.8.1 与 Qwen2.5-0.5B-Instruct 的量化权重，约 550 MB。小模型的理解能力有限，长文会按提问中的引文、段落序号或首尾节选。切换方式会结束推理线程，浏览器可能保留模型缓存。
- 基础引导使用规则和 BM25 检索，可用于编程练习或一元一次方程检验。模型出错时保留输入，由你决定重试或切换方式。

## 本地运行

使用 Node.js 22.13 或更新版本。在解压或克隆后的目录运行 `node serve.js`，打开 http://127.0.0.1:4173/ 。执行 `node --test` 检查自由提问、六个主题和重练流程。无需安装依赖。

## 代码

- web/coach.js 定义题目和引导策略。判断依据使用关键词规则，只能用于练习，不能替代正式评分。
- web/dialogue.js 组织原文、历史发言和教学要求。web/ai-client.js 负责请求模型和取消生成。
- web/questions.js 处理基础引导与讨论复盘。
- web/ask-ui.js 管理各次讨论、笔记与复盘。web/ask-worker.js 按需加载本地模型。
- src/engine.js 与 src/domain.js 管理回答信号、教学阶段和反思。
- src/knowledge.js 在浏览器中执行 BM25 片段检索。
- web/ui.js 处理对话、学习记录和本机存储。

本仓库提供浏览器版，不包含桌面完整版的 SQLite 数据库、模型服务或权重。
