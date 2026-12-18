# LearnLoop · 苏格拉底式辅导智能体

LearnLoop 支持围绕一段课文、一个科学问题或一段代码展开多轮讨论。学习者可以要求直接解答、只给提示，或让导师检验自己的推理。教师可以在本地服务中回放固定练习，查看每轮提示的依据和学习阶段。

[在线体验](https://learnloop-study.shortmill64.chatgpt.site/#ask) · [GitHub 仓库](https://github.com/HYX66443/LearnLoop) · [检索评测](#混合检索演示与评测) · [MIT 许可证](LICENSE)

## 试用网页版

在[自由提问](https://learnloop-study.shortmill64.chatgpt.site/#ask)里直接提问、粘贴课文或导入文本。导师结合原文和近期对话讲解、追问，也可以按要求直接给出结论。云端默认通过 Puter 连接 GPT-4.1 mini，需登录并确认发送材料与对话，可能消耗个人额度或产生费用。可切换到设备 Qwen 0.5B 或基础引导。详见[浏览器版说明](web/README.md)。

本机已准备下方所述 Qwen 权重和 llama.cpp 时，在完整项目目录运行 `node src/ask-local.js`，打开[本机自由对话](http://127.0.0.1:4186/#ask)。默认使用本机 Qwen 1.5B，无需登录。长材料会节选，模型可能误读原文。修改网页源码后先运行 `node scripts/build-web.js` 再刷新页面。该入口独立于固定练习的教学状态机。

侧栏保留二分查找、栈与括号、循环队列、递归调用、归并排序和 LRU 缓存六个主题。每个主题依次练习判断、解释与迁移反思。学习记录按浏览器保存，重练时会根据上一次的提示情况调整开场问题。使用共用设备时，可在「学习记录」中清除本机数据。规则匹配可能误判自由输入，反思只检查基本格式。

## 从 GitHub 运行

安装 Git 和 Node.js 24 后执行以下命令。运行测试和构建网页无需安装第三方依赖，也无需模型密钥。

```bash
git clone https://github.com/HYX66443/LearnLoop.git
cd LearnLoop
node --test "test/*.test.js"
node scripts/build-web.js
node scripts/serve-web.js
```

打开[本地网页版](http://127.0.0.1:4173/#ask)。若只需要前端，可在[网页源码页](https://learnloop-study.shortmill64.chatgpt.site/repo/)下载独立版本，在解压后的目录执行 `node serve.js`。

完整项目还包含 Node.js、SQLite、Qwen、BGE 和检索评测。运行 `node scripts/build-web.js` 从发布清单生成浏览器版，产物在 `work/learnloop-web/dist`，网页版 Git 仓库在 `work/web-release`。本地资料、聊天记录、模型和日志均不进发布包。请勿将开发用的本机 API 直接暴露在公网。

## 项目定位

LearnLoop 通过分级提问推动学生完成自我解释，并记录学习阶段、提示等级、学习者状态和教学事件。

状态机根据学生回答选择教学动作和提示等级。默认使用规则提示，也可通过 OpenAI 兼容接口接入本地 Qwen 或其他模型。模型根据原题、最近三轮对话、检索结果和本轮教学意图生成追问。

## 当前能力

- 学习会话生命周期，包含 `elicit → probe → scaffold → verify → reflect → complete`
- 学习者画像，记录主题掌握度、自我解释得分和常见误区
- 四级提示递进，避免在学生第一次求助时直接给出答案
- 结构化事件，便于后续做轨迹回放、评估和可观测性
- 无 API Key 可运行的 CLI 演示和 Node.js 内置测试
- HTTP API，支持创建会话、提交学习回答、提交反思和查询会话
- SQLite 持久化会话与教学事件，浏览器刷新或服务重启后可从会话链接继续
- GET /sessions/:id/metrics 返回阶段路径、提示升级次数、反思完成状态、掌握度和自我解释得分
- 离线评测包含 3 个教学场景和 64 道检索题，支持对比 BM25、BGE 语义向量与混合检索
- 课程知识库使用分段倒排索引，支持本地向量编码、加权倒数排名融合和逐轮证据回放
- 教师评估视图，按 session 展示学习指标、教学事件、误区标签和完整对话回放
- `GET /sessions/:id/replay` 按顺序返回教学事件、对话记录和最新学习状态
- Provider 抽象，默认 `rule-based`，配置环境变量后切换到 `openai-compatible`
- 模型输出安全兜底，检测到直接泄露答案时回退到确定性提示
- 教师评估按轮展示模型名和请求耗时，发生超时、限流、鉴权失败或输出异常时记录回退原因

## 快速开始

需要 Node.js 22.13+（22 系列）或 23.4+。项目使用 Node.js 内置的 `node:sqlite`。

```bash
node src/cli.js
node src/evaluation.js
node --test "test/*.test.js"
node src/server.js
```

API 服务会持续监听端口，看到 `LearnLoop API listening ...` 后就可以发送请求。结束服务时按 `Ctrl+C`。

打开 [本地对话页](http://127.0.0.1:3000/chat)，回答一轮后保留含 `?session=…` 的地址。重启服务后打开同一地址，可查看完整对话并继续进行中的会话。

点击对话页右上角「教师评估」即可查看当前会话。点击教学过程中的轮次可定位原始对话，展开「相关资料」可查看该轮检索到的原文片段。点击「返回对话」可回到同一会话。辅导轮数只统计导师对学生回答的反馈，反思提交单独记录。掌握度和自我解释得分由措辞、回答长度及反思提交情况按规则估算。

数据库默认保存在项目的 `data/learnloop.sqlite`。可用 `LEARNLOOP_DB_PATH` 指定其他路径。早期仅存在于旧服务内存中的会话无法通过 SQLite 恢复。

回放接口从同一次读取生成 `session`、`events` 和 `metrics`。事件包含顺序编号 `sequence`、时间、教学阶段、提示等级和当轮结束时的消息数量 `transcriptLength`。阶段路径保留返回先前阶段的记录。服务在同一事务内写入会话和事件，发现会话版本已变更时返回 HTTP 409。

## 本地模型演示（Windows x64）

在已准备模型文件的项目目录执行 `node src/local.js`。看到 LearnLoop 地址后打开 [本地模型对话](http://127.0.0.1:3001/chat)。该命令启动或复用 llama.cpp CPU 推理服务（8081），并启动辅导服务（3001），均只监听本机。按 `Ctrl+C` 结束本次启动的服务。已在运行的模型会保留。

在第二个终端执行 `node src/check-model.js`，可用独立的内存会话检查三轮真实请求。输出包括每轮回答、检索资料标题、耗时和回退原因。任一轮回退时退出码为 1。此检查验证调用链路，教学质量需要结合实际回复判断。

新克隆的仓库需要先准备以下文件，二进制文件和权重均由 Git 忽略。

- 从 [llama.cpp b13359](https://github.com/ggml-org/llama.cpp/releases/tag/b13359) 获取 `llama-b13359-bin-win-cpu-x64.zip`，将程序及依赖解压至 `data/llama-b13359/`，确保该目录下有 `llama-server.exe`。压缩包 SHA-256 为 `608b8f8b9afdbe5dac21c9cee4364a651b1b351297ba60ee6317286cb61e0bd4`。
- 从 [Qwen2.5-1.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9) 获取 `qwen2.5-1.5b-instruct-q4_k_m.gguf`，放入 `data/`。权重 SHA-256 为 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`。

- 混合检索额外使用 [BGE-small-zh-v1.5](https://huggingface.co/BAAI/bge-small-zh-v1.5) 的 [GGUF F16 权重](https://huggingface.co/CompendiumLabs/bge-small-zh-v1.5-gguf/tree/5bf683e6a1bd454bbb60ba051088c50731d63fcb)。下载 `bge-small-zh-v1.5-f16.gguf` 并保存为 `data/bge-zh-f16.gguf`。SHA-256 为 `ab9b81d9cd329c712eee379cf0068eabe6a5e2a01d0def61535eba9384085e2c`。

## 混合检索演示与评测

```powershell
node eval/demo.js --hybrid --local
```

启动后打开[三种检索方式的对比页](http://127.0.0.1:3003/evaluation)或[本地模型对话](http://127.0.0.1:3003/chat)。启动器优先复用模型名称匹配的本机服务，缺少服务时先校验权重，再启动 Qwen（8081）和 BGE（8082）。省略 `--local` 可用规则提示运行，无需 Qwen。演示会话使用独立内存数据库，重启会清空。常规服务若需持久化并开启混合检索，可保持 BGE 在线，在第二个 PowerShell 窗口设置 `$env:LEARNLOOP_HYBRID = '1'` 后启动 `node src/server.js`。

单独执行 `node src/evaluation.js --hybrid --summary` 会打印三组指标与混合检索失败题。去掉 `--summary` 可获取 JSON 明细。评测会复用或临时启动 BGE，无需 Qwen。向量不可用时评测报错退出，辅导服务则回退到 BM25，事件的 `retrieval.fallback` 记录原因。

### 检索方法

1. 对同一批片段生成 BM25 候选及 BGE 512 维归一化向量。每批编码最多 8 条，内存缓存片段向量。课程更新后重建缓存。查询向量超时 2 秒，片段编码整批任务超时 5 秒。
2. 纯向量基线保留余弦相似度至少 0.60 的候选。混合检索使用 0.68 的门槛。若某个至少两字的查询词只在一个片段中出现且正文重复至少两次，向量首位命中该片段时可放宽至 0.52。含库中未见的英文标识符时停用语义补充。
3. 两路各取最多 20 条候选，同一文档的同一片段按加权倒数排名融合。排名从 1 开始，得分为 `1.5 / (1 + BM25排名) + 1 / (1 + 向量排名)`，缺失项计 0。按文档去重后最多向模型传入 3 条。来源字段 `channel` 标识关键词、语义或双路命中，`cosine` 表示语义相似度。

用「什么结构适合检查成对的括号」可以复现弱匹配的处理。BM25 仅命中“括号”，纯向量相似度约 0.555。该词集中出现在《栈与 LIFO》的第二个片段，混合检索将其召回。试用「手机应用缓存如何清理」可看到纯向量的误匹配。

### 实测结果

沿用 16 份自建讲义。原 32 道开发题和 16 道历史验证题已用于改进混合策略，合并为回归集。混合检索通过全部 48 题。另写的 16 道改述题未参与本轮调参，单独报告，未计入退出码。下表仅列改述题。

| 方法 | 首条文档命中 | 首条包含依据 | Recall@3 | MRR@3 | 无关题返回空结果 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 | 2/12 | 2/12 | 16.67% | 0.1667 | 3/4 |
| BGE 纯向量 | 8/12 | 7/12 | 66.67% | 0.6667 | 3/4 |
| 混合检索 | 5/12 | 5/12 | 41.67% | 0.4167 | 3/4 |

在新题上，混合策略漏检了 7 道有答案题，另有 1 道无关题误匹配。例如「数组没排过序还能折半搜索吗」被混合策略的语义门槛过滤，纯向量可以命中。样本规模小，结果仅衡量这批讲义的检索效果。

## 复现整篇匹配与 BM25 基线

```bash
node src/evaluation.js --summary
node src/evaluation.js
node eval/demo.js
```

第一条命令打印对照表和新版失败题，第二条输出含两版失败详情的 JSON。教学场景失败或开发集任一题未通过时，进程退出码为 1。验证集单独报告，保留未通过的样例。第三条命令启动[检索对比页](http://127.0.0.1:3002/evaluation)，输入问题可并排查看两版返回的前三条片段。试试「LRU 用什么数据结构实现」和「如何更新显卡驱动」。

演示服务只监听本机，使用独立内存数据库，重启后清空演示会话。默认对话使用规则提示。若 8081 上的本地 Qwen 已就绪，启动演示时改用 `node eval/demo.js --local`。对比页始终使用固定题库，演示期间导入的资料只影响该服务的对话与检索 API。

[题库](eval/course-cases.js)含 16 份自建课程资料。开发集有 24 道有答案题和 8 道无答案题。调参结束后，使用相同讲义另写了 12 道有答案题和 4 道无答案题作为验证集。[旧版基线](eval/baseline.js)按整篇命中词数排序，从最佳段落开头取 240 个字符。两版共用题目、相关文档编号及关键原文标注。

| 题集 | 算法 | 首条文档命中 | Recall@3 | MRR@3 | 首条包含依据 | 无关题返回空结果 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 验证 | 旧版 | 11/12 | 100% | 0.9444 | 10/12 | 1/4 |
| 验证 | 新版 | 11/12 | 91.67% | 0.9167 | 11/12 | 4/4 |
| 开发 | 旧版 | 20/24 | 97.92% | 0.9167 | 19/24 | 0/8 |
| 开发 | 新版 | 24/24 | 100% | 1.0000 | 24/24 | 8/8 |

前四项仅统计有答案题。Recall@3 对每题前三条覆盖的相关文档比例取平均，MRR@3 对首个相关文档的排名倒数取平均，前三条都未命中记 0。首条包含依据要求文档编号正确且片段包含人工标注的原文。无答案题只有返回空列表才算通过。

BM25 漏检了「什么结构适合检查成对的括号」。旧版整篇匹配把正确讲义排在第三。实际对话会拼接主题和学生消息，若求助或索要答案时检索为空，会用主题单独重试。

## 导入课程资料

`POST /knowledge/documents` 接受单份 JSON 对象或非空数组。每份资料需要 `title` 和 `content`，可选 `metadata` 对象。省略 `id` 会生成新编号，使用相同编号再次导入会更新资料。单次请求上限为 1 MiB。批次内编号重复或任一条校验失败时整批拒绝。服务将资料保存到 SQLite，首次检索时建立内存倒排索引。当前服务成功写入后，下次查询会重建索引。历史回放保留当轮的资料快照。使用本地模型演示时，将以下请求的端口换成 3001。

资料按自然段切分，长段优先在句号处分割，每片最多 240 个 UTF-16 代码单元，前后重叠约 32 个。中文使用双字词并支持单字查询，英文保留标识符。按 BM25 正文分和标题加权分排序，过滤弱匹配，每份资料只保留最佳片段。搜索结果的 `score` 表示去重后查询词的命中比例，`rankScore` 用于排序。`chunkIndex` 从 0 开始，`content.slice(start, end)` 可取回原始片段。教师页显示的片段编号从 1 开始。

```powershell
$samples = @(
  @{id='demo-binary-invariant';title='二分查找与循环不变量';content='先写出当前搜索区间，再检查每次更新后，所有可能的目标位置是否仍在区间内。'}
  @{id='demo-binary-sorted';title='有序数组的比较规则';content='试着用中间值给左右两侧的元素分别划定上下界。哪一步依赖数组有序？'}
)
$payload = ConvertTo-Json -InputObject $samples -Compress
Invoke-RestMethod -Uri 'http://127.0.0.1:3000/knowledge/documents' -Method Post -ContentType 'application/json; charset=utf-8' -Body $payload
Invoke-RestMethod -Uri 'http://127.0.0.1:3000/knowledge/search?q=循环不变量'
```

## 会话与模型配置

启动 API 后可使用以下请求创建学习会话：

```bash
curl -X POST http://127.0.0.1:3000/sessions ^
  -H "content-type: application/json" ^
  -d "{\"learnerId\":\"demo\",\"topic\":\"二分查找\",\"objective\":\"解释循环不变量\",\"problem\":\"为什么更新边界后不会漏掉目标？\"}"
```

使用其他兼容 `/chat/completions` 的模型服务时，设置以下环境变量后运行普通服务。请求包含题目、学习目标、最多 3 条相关资料、最多 3 轮历史问答和当前回答。历史每条最多保留 600 个字符。

```powershell
$env:LLM_BASE_URL = "https://your-provider.example/v1"
$env:LLM_API_KEY = "your-key"
$env:LLM_MODEL = "your-model"
$env:LLM_TIMEOUT_MS = "15000"
node src/server.js
```

可通过 `GET /health` 查看已选的 Provider 和模型名。超时时间默认为 15000 毫秒，可设为 1 至 120000 的整数。固定练习中，模型请求失败、回复被截断、缺少结尾问号、超过 200 字符或命中明显代答模式时，本轮采用规则提示，下轮重新尝试模型。规则检测可能漏掉隐含答案。

## 演示流程

导入上面的两条资料，打开对话页，连续发送两次「我不知道」，再输入「我觉得有序数组里，中间值可以帮我判断左边数的范围」。点击两次「试用示例回答」完成推理和反思。进入「教师评估」，点击第 3 轮，展开「相关资料」，核对提示等级、命中片段和原始回答。

## 许可与参考

项目源码使用 [MIT 许可证](LICENSE)。模型权重、推理程序和外部服务独立提供。相关项目见[调研记录](docs/research.md)。
