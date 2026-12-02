# 叠映 Cine — 一句导演指令，在自己的显卡上做成可局部修图重剪的短片

60 秒内打开本机导演工作台：用家里闲置的显卡和一句导演指令，从剧本分镜做到可以局部修图、再重剪导出的短片，不必把云端视频积分抽到角色崩坏，也不必手搓散图再进剪辑软件硬拼时间轴。

## 90 秒快速体验

需要 Node.js 22.15 或更新版本。下面这组命令克隆本仓、安装锁定依赖、跑完不占显卡的单测，并打开本机工作台。这 90 秒里不会生成成片。

```bash
git clone --depth 1 https://github.com/magele758/aigc-creator-platform
cd aigc-creator-platform
npm ci
npm test
npm start
```

浏览器打开 http://127.0.0.1:4327/ 。服务绑定本机回环地址。出图和出视频还要接上你自己的 GPU worker，例如 `python3 workers/connect.py --host Win4090`，或设置 `DIEYING_COMFY_URL`。

## 诚实对比（/vs）

| 维度 | 本项目 | 常见替代方案 / 旧工作流 |
| --- | --- | --- |
| 从一句导演指令到可重剪短片 | 剧本、分镜、生图、视频和导出留在本机项目里，局部修图只改选区 | 手搓散装生图，导进剪映手动拼时间轴，局部穿帮只能整张重抽 |
| 字幕、音乐和转场 | 交付的是画面成片，不做完整后期包装 | 剪映做字幕、音乐和转场，这一列仍然更合适 |
| 没有本地显卡 | 生成走你自己的 GPU worker，没有卡就出不了图和视频 | 云端视频工具按积分出片，没有本地显卡时仍然更合适 |
| 多人同时用、外网托管 | 本机单用户工作台，没有账号体系 | 云端工作室的账号和队列，这一列仍然更合适 |

## 不适用边界（When Not to Use）

- 不适合没有本地 GPU worker 的人。90 秒安装只打开工作台并跑单测，不会凭空出片。
- 不适合要多人账号、外网托管或商业级高并发的团队。这是本机单用户工作台。
- 不适合拿它替换完整剪辑软件。字幕、音乐和转场仍应留在剪映一类工具里。
- 不适合要求镜头自带对白和源声。当前 Wan 此档输出无源声，交付时只补立体声静音轨。
- Limitations / When not to use：实机成片耗时是分钟级，不是 90 秒。画质、并发和长片时间不能用单次样本外推。

## 实机演示与验证

60 秒体验先跑 `npm test` 和 `npm start`，确认 http://127.0.0.1:4327/ 能打开。不占显卡的目录基准是 `npm run bench:directory`（`server/benchmark-directory.mjs`）。

已经拍下来的实机结果在 `docs/verification.md`（2026-11-20，RTX 4090 D 24GB）：单张海报 30.71 秒；选区修图 65.77 秒，选区外 277,756 个像素改变 0 个；《红舟过雨》两章从首次提交到成功 616.8 秒，导出片长 8.17 秒。下图是该片的逐秒抽帧，成片文件是 `docs/verification/红舟过雨.mp4`。

![红舟过雨逐秒抽帧](docs/verification/film-frames.jpg)

局部修图对照见 `docs/verification/雨夜灯塔.png` 与 `docs/verification/雨夜灯塔-局部修图.png`。

桥接尖刀：`aigc-creator-platform`

## 工作台用法与环境（原文保留）

# 叠映 Cine

在本机浏览器里从项目简报制作短片，或直接生成、修改一张图片。Web 服务持久保存项目，导演使用 `ppeng-agent-core/agent-loop` 调用创作工具，独立的 GPU worker 执行实际生成，FFmpeg 负责最终剪辑。工作台有叠映经典、Higgsfield 风格荧光和 Cinema 红黑三种外观。

[产品流程与 V3 设计稿](docs/design/workflow.md) · [实机验收](docs/verification.md)

## 启动

需要 Node.js 22.15+、npm、Python 3.10+、FFmpeg 和 ffprobe。首次安装执行：

```sh
npm ci
npm start
```

浏览器打开 [本机工作台](http://127.0.0.1:4327/)。应用绑定本机回环地址，默认将 SQLite、媒体和任务收据存放在被 Git 忽略的 `.studio-data/`。可用 `STUDIO_PORT` 和 `STUDIO_DATA_DIR` 覆盖。开新的空目录启动即可从零试用。

- **导演模型**。在相邻的 `ppeng-agent-core` 仓库配置 Agent Home，或设置 `PPENG_AGENT_CORE_DIR`。可独立设置 `STUDIO_TEXT_MODEL`、`STUDIO_TEXT_BASE_URL`、`STUDIO_TEXT_API_KEY` 来使用可调用工具的文字模型。仓库锁定发布版 SDK，开发时也能复用已有仓库的构建产物。
- **本地生成**。你的 GPU SSH 别名配置就绪后，执行 `python3 workers/connect.py --host Win4090`，使用既有 ComfyUI 和模型。搭建不同机器时可直接配置 `DIEYING_COMFY_URL`。镜头、素材和 PNG 遮罩从应用发往选定的私有 worker。[模型文件、端口与运行方式](workers/README.md)
- **外部与自定义连接**。支持按项目任务显式选择已配置的图片执行端，原生视频工作流当前优先本地 Wan。可在图像工作室查看连接是否配置。[模型连接](docs/connections.md)

## 由 Agent 操作工作室

从首页打开「导演 Agent」，默认是自由委托。可以从空工作室建项目，也可以在当前项目继续工作。导演通过同一个 agent-loop 会话读取工作室状态、执行动作、接收结果并继续。成功、部分执行和失败均保留工具回执，任务页可查看实际调用。整片制作也保留了单独入口。

| 委托示例 | 可核对的结果 |
|---|---|
| 新建「夜航」，只用本地 4090 生成一张 640×448 海报，给我看图 | 项目里只有一份图片，章节和时间线均为空 |
| 把本次附件导入美术库，按引用共享给指定项目；确认接收方能看到它 | 附件变为具名素材，接收项目有引用，源项目能撤销授权 |
| 读完第三章再改结尾，分别修改镜头的画面和运动指令，解除指定 Map 连线 | 正文可分页读全，文字、镜头及连线写入同一份项目 |
| 把第二镜移到开头，截取三秒，导出后检查第一帧并交付 | 时间线、可解码的 MP4、素材读帧回执和下载地址 |
| 切到 Cinema，打开某项目的剧本 Map | 提交委托的浏览器应用主题及页面，其他标签页保留原视图 |

外部 Agent 可通过本机 HTTP 入口提交同一类委托。向 `POST /api/jobs` 发送 `{"kind":"command","prompt":"列出工作室项目","idempotencyKey":"list-projects-1"}`，选择现有项目时加 `projectId`。用返回的任务 ID 查询 `GET /api/jobs/{id}`。以 `status`、`result.operations`、`result.assetUrl` / `deliveryUrl` 核对动作和产物。命令结果中的 `view` 由调用端按需展示。

文件通过委托的附件选择器提交，或在请求中传 `commandFiles: [{title, dataUrl}]`，PNG 遮罩可指定 `role: "mask"`。每次最多 6 份、合计 25 MiB。按指令检查画面时，抽取的预览帧会传给配置的导演模型；生图和视频默认使用本地 GPU。

## 两条创作路径

1. **整片制作**。从项目目录点「导演 Agent」，描述片名、章数、主体与摄影意图，选择制作成片。系统保存大纲、章节剧本、分镜指令和跨章镜头关系，生成各镜插图，将其作为首帧制作视频，再按时间线导出 H.264 MP4。现有镜头可以在剧本 Map 与剪辑页继续编辑。可用导演指令改写指定章节、改镜头指令、组接或裁切再导出。
2. **单独做图**。选择项目后直接打开「独立生图与修图」。可提交文字、主图或参考图，候选进入当前项目素材库。局部修改时在原图上画选区，服务使用真实模型生成候选，再保护选区外像素。可比较、下载或把结果关联到指定镜头。
3. **主题**。从右上角「主题」切换，可在刷新后继续使用上次选定的配色。

这是本机单用户工作台。项目有各自的素材命名空间、共享引用与独立副本；多人账号认证、外网托管、商业级高并发和多轨调音另需部署验收。Wan 此档输出无源声，交付器保留已有视频原声，对无声素材补齐立体声静音轨。

## 自动化回归

```sh
npm test
python3 -m unittest discover -s tests -v
python3 -m unittest discover -s workers -p 'test_*.py' -v
```

常规测试使用临时数据库，验证 SDK 工具授权、素材隔离、版本冲突、恢复、合片的帧序与声画，以及供应商请求协议。GitHub Actions 同时运行浏览器回归。真实模型验收从运行中的 HTTP 服务走正常入口：

```sh
python3 scripts/acceptance.py film --output runs/film
python3 scripts/acceptance.py images --output runs/images
python3 scripts/acceptance.py recut --film-run runs/film --output runs/recut
python3 scripts/benchmark_web.py --output runs/web-latency.json
```

同一验收目录会复用既有请求标识，便于中断后继续查看结果。换一个输出目录即可发起新的真实生成。两条流程的样片、图像对照、实机耗时和当前画质边界见[实机验收报告](docs/verification.md)。

浏览器回归可在普通开发机独立运行：

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 web/tests/browser_smoke.py
```
