# Stillroom · Shopify 首页性能实验

这是一个有意保留性能问题的 Shopify Online Store 2.0 首页，用来逐轮验证优化。页面按 SweetNight 的首页模块搭建，视觉、品牌、商品、评价和素材均为原创演示内容。首屏和正文使用主题自带的 8 张 JPEG，技术区与嵌入式播放器共用一段约 6 秒的 MP4，空店无需先上传商品图或视频。[SweetNight 首页](https://www.sweetnight.com/)

## 本地运行

在本目录执行，需要 Node.js 20 或更新版本。

```powershell
npm ci
npm run dev
```

打开 [本地首页](http://127.0.0.1:9292/)。商店在 `9292`，模拟供应商在 `9293`，浏览器会发起真实的跨源请求。预览直接读主题的 Liquid、JSON 和 assets。演示购物袋保留在当前标签页，订阅提交只展示成功状态，搜索匹配内置商品。

默认是重度基线。首屏主图晚发现、首绘后的长任务和配送条迟插都由主题代码触发，在 Shopify 只加载主题 CDN 资产时也会执行。本地供应商延迟可以单独叠加。两段视频仍会提前下载，实际播放由访客点击控制，方便 Lighthouse 完成采样。

## Shopify 开发商店

```powershell
shopify theme dev --store YOUR-DEV-STORE.myshopify.com
```

默认从主题 CDN 读取模拟插件脚本，自带素材也通过 Shopify 的资产地址加载。商品区可在 Theme Editor 为每张卡片选择已发布的商品，绑定后会显示真实价格、库存状态并支持 Ajax 加购。页脚订阅使用 Shopify 的 `customer` 表单。首页的 **Shopify app blocks** section 支持插入已安装应用的 `@app` block，App embeds 也可通过主题编辑器启用。

在开发主题打开预览后再跑分。用 Network 确认页面已加载 `home-startup.js`，并在 Console 确认 `PerfLab.report().markers` 中至少有 `startup:pass-1` 和 `hero:media-discovered`。预览地址可能带 `preview_theme_id`，复制链接时保留这个参数。Theme Editor 的 iframe 和线上已发布主题是不同的测试入口。

更新已有主题时，可以用 `--nodelete` 保留仅存在于远端的文件。此项目也通过 `.shopifyignore` 排除了由商店管理的 `templates/gift_card.liquid`。推送 `config/settings_data.json` 会写入本地主题设置。如果商店侧编辑过这些设置，先核对差异。[Shopify CLI theme push](https://shopify.dev/docs/api/shopify-cli/theme/theme-push)

需要对比独立供应商源时，运行 `npm run vendors`，通过开发环境的 HTTPS 反向代理提供 `/vendors/` 路径，然后将代理的 origin 写入主题设置 **Lab vendor service origin**。本机的 HTTP 地址只用于本地预览。跟踪脚本只在演示同意开启后记录本地标记，具体同意状态可通过页脚 **Cookie settings** 切换。模拟同意管理和分期显示用于练习，不代表可用于生产的合规或支付集成。

## 首页模块

| 模块 | 对照操作 |
| --- | --- |
| 公告、主导航、搜索、促销倒计时 | 手机菜单、搜索、购物袋、倒计时 |
| 活动轮播、履约保障、奖项媒体墙 | 切换轮播、暂停自动播放、查看保障 |
| 四个推荐商品、四个分类 | 加购、移除、查看分期、跳转场景 |
| 睡眠测试、降温技术与视频 | 提交睡姿、查看建议、播放视频 |
| 买家评价、用户故事、场景购与嵌入式播放器 | 按主题筛评价、横向滚动、打开商品热点 |
| 独立可购物 UGC | 打开六条图文或视频故事，查看关联商品或将演示商品加入购物袋 |
| 分期与支付、在线客服、FAQ | 打开客服、选主题、展开 FAQ |
| Newsletter、页脚导航、支付标识 | 提交示例订阅、更新 Cookie 选项 |

## 插件保留约束

| 集成 | 优化验收要求 |
| --- | --- |
| 同意管理 | 必需。首次展示，选择可保留，页脚可重开，拒绝时停止营销跟踪 |
| 分期估算 | 必需。四张商品卡都显示估算，绑定真实商品时用变体金额和当前币种 |
| 评价筛选 | 必需。全部、Cooling、Quality、Firmness 都可用 |
| 在线客服 | 必需。悬浮按钮和客服入口都能打开，两个主题都有回复 |
| 嵌入式播放器 | 页面功能需保留。可以把 iframe 的加载移到进入视口或点击播放时 |
| 推荐、延迟促销条、订阅提示、分析 | 可选。可单独关闭以隔离影响，订阅提示和分析需等待同意 |
| Shopify 主题应用 | 支持额外叠加，便于评估实际 App Block 或 App Embed |

## 建议的优化 MVP 顺序

每轮保留上一轮基线，固定同一商品、视口、网络和 CPU 限速，对比冷缓存，再测暖缓存。先记录默认基线，之后每轮只改变一种机制。

| MVP | 基线里的问题 | 从这里定位 | 复测与验收 |
| --- | --- | --- | --- |
| 01 首屏图片 | 首图藏在 `<template>` 里，首绘约 3.25 秒后才尝试加载解析模块，再以低优先级请求两张首图。其它轮播和两张下方图片先占带宽。缺少 `srcset`、`sizes` | `lab-hero.liquid`、`lab-image.liquid`、`home-startup.js`、`campaign-media.js`、`lab-scripts.liquid` | 查 `hero-wide.jpg` 或 `hero-mobile.jpg` 的 Initiator、Priority、开始时刻和 LCP breakdown。最终只请求合适的首张图，切换仍正常 |
| 02 折叠线以下图片 | 所有商品、分类、评论、故事和关闭的房间弹窗均用 eager 原图。不同尺寸场景复用同一大图 | `lab-image.liquid` 和各 section | 按视口尺寸请求适当候选图，首屏瀑布无需等长页面资源，弹窗打开时图片可见 |
| 03 布局稳定性 | 配送栏标题和详情在首绘后分两次出现，营销条也插在首屏上方。商品图无尺寸，轮播高度依赖文字，字体换入会改变文字宽度 | `home-startup.js`、`lab-hero.liquid`、`lab-image.liquid`、`theme.css`、`vendor-engagement.js` | 在 Performance 的 Layout Shifts 点选事件，定位受影响区域。配送栏和营销内容仍可阅读 |
| 04 第三方启动 | Runtime、同意和分期脚本阻塞 HTML 解析，脚本服务在独立源、有可控延迟。SDK 触发目录请求，随后插入营销 SDK 和 iframe | `lab-scripts.liquid`、`vendor-runtime.js`、`vendor-commerce.js`、`lab/server.mjs` | 看请求 Initiator、头部阻塞时长、LCP 资源发现。必需功能仍有序初始化 |
| 05 插件分级与容错 | 默认让推荐和营销 SDK 在首屏启动。同意页的业务 UI、供应商计算和营销逻辑耦合在启动链上 | `vendor-consent.js`、`vendor-commerce.js`、`vendor-engagement.js` | 分别测可选开关和同意状态，再通过 DevTools Request Blocking 模拟供应商不可用。核对首屏、按钮及降级提示 |
| 06 视频与 iframe | 下方原生视频和 iframe 都会立即预取视频，同一 MP4 用两个不同 URL 请求 | `lab-technology.liquid`、`vendor-commerce.js`、`lab/server.mjs` | 在 Network 的 Media 里查 `206`、字节、发起者和重复请求。保留 poster 和两个播放入口 |
| 07 CSS 与字体 | 头部有两份阻塞样式，`@import` 推迟插件 CSS 的发现。标题和正文各有两个字体文件，均在样式解析后发现 | `theme.liquid`、`baseline.css`、`baseline-widgets.css` | 看 Coverage、字体请求瀑布、FCP 和首屏文字抖动。验证各字重和窄屏布局 |
| 08 初始化长任务 | 首绘前，模拟营销规则在 parser-blocking runtime 里执行约 640 ms。同意和分期 SDK 仍阻塞解析。首绘后还会执行三段约 900、1030、770 ms 的模拟应用任务，分期对每个商品重复排序规则 | `home-startup.js`、`vendor-runtime.js`、`vendor-consent.js`、`vendor-commerce.js` | 用 Performance 的 Main、Timings 和 Bottom-up 对比首绘前后脚本。拆分工作、去重并保留报价和交互 |
| 09 交互和滚动 | 评价筛选、客服首次回复同步处理。前三次滚动逐卡读写布局，再强制读取高度，并有同步任务 | `vendor-runtime.js`、`vendor-commerce.js` | 实测筛选和客服的 Event Timing，分析 Forced Reflow 和主线程火焰图。复测点击后确有界面更新 |
| 10 DOM 和渲染 | 所有评价和隐藏房间弹窗一次输出，10 个房间各带一份 12 行尺寸表，媒体奖项重复渲染 | `lab-reviews.liquid`、`lab-stories.liquid`、`lab-room-sizes.liquid`、`lab-awards.liquid` | 对比 HTML、DOM 节点和 Layout。打开任一房间后仍能查到尺寸表 |
| 11 回访、缓存与容灾 | 模拟供应商默认 `no-store`，每次回访重新拉取。播放器使用额外查询参数，形成不同的缓存键 | `lab/server.mjs`、`vendor-commerce.js` | 对比冷暖缓存、缓存键、第三方失败和恢复。确认主题自有功能可用 |
| 12 Shopify 端与 TTFB | 首页默认输出大量 section、block 和隐藏弹窗。启用真实商品后要测 Liquid 渲染和 Shopify 平台请求 | `templates/index.json`、`sections/`、`snippets/` | 在开发商店看主题 Profiler、主文档响应和 Liquid 渲染。需构造慢 TTFB 时，本地可单独注入 HTML 延迟 |
| 13 脚本拆分 | 问答功能已拆成独立 ES module，但默认由 section 入口在导航时立即请求，首页不打开问答也要下载和执行 | `lab-quiz.liquid`、`quiz-feature.js`、`layout/theme.liquid` | 用 Network 的 JS 和 Initiator 对比启用按需加载前后。刷新时只加载入口，点问答才请求模块，提交仍有结果 |

## Liquid 与 React 构建流程的差异

- `layout/theme.liquid` 通过 `asset_url` 输出版本化资源地址。HTML 里的经典 `<script>` 由浏览器决定阻塞、异步或延后执行，`defer` 也仍会在导航时下载。可在 `lab-scripts.liquid` 找到阻塞示例，在布局底部找到 `defer` 示例。保留 Shopify 需要的 `content_for_header`，测商店时把平台注入脚本和主题自己控制的脚本分开看。[Shopify 加载非关键脚本](https://shopify.dev/docs/storefronts/themes/best-practices/performance/defer-non-critical-resources)
- `lab-quiz.liquid` 的 `{% javascript %}` 负责启动和事件委托。Shopify 会按 sections、blocks、snippets 聚合各自的 JavaScript，并以延后脚本输出。把代码移进 section 标签本身不会得到独立的按需 chunk。本地预览从 sections 提取这些标签，并在 `/shopify-preview/section-scripts.js` 提供近似的合并产物。[Shopify 的 JavaScript 与 stylesheet 标签](https://shopify.dev/docs/storefronts/themes/best-practices/javascript-and-stylesheet-tags)
- 在常见 React 构建流程里，构建器会分析静态模块图，并在动态 `import()` 处生成 chunk。这里的 Liquid 负责输出服务器 HTML 和 `data-feature-url`，浏览器直接按该地址加载独立的 `quiz-feature.js`。关闭导航时加载后，第一次点开问答才触发 `import()`。多个 section 共享模块时，还可用 import map 映射由 `asset_url` 生成的地址。[Shopify import map 方式](https://shopify.dev/docs/storefronts/themes/best-practices/performance/use-import-maps-for-modules)

## 可购物 UGC

评价墙和场景购之间新增了独立的 *Real rooms, restful nights.*。六条故事都用随主题提供的素材，其中两条能播放短视频。每条故事都关联三款演示商品之一，可直接加入演示购物袋。在 Theme Editor 打开 **Shoppable UGC** section，给每条 Story 指定 Shopify 商品后，卡片会显示实际商品并链接到该商品页。真实商品的基线数据请求使用有语言前缀的 Shopify Ajax Product API。[Shopify Product Ajax API](https://shopify.dev/docs/api/ajax/reference/product)

### 切换实现和关闭

在主题编辑器选择 **首页 → Shoppable UGC → UGC implementation**，可选 **Simulated app block**（默认）和 **Theme section** 两种方案。用区块里的 **Enable UGC** 单独启停。**主题设置 → Shoppable UGC lab** 提供两套性能选项。升级后如果之前使用了继承主题设置，请在首页区块明确选择要保留的方案和启用状态。

如果首页入口未显示，先确认编辑器打开的是完成推送的主题和首页模板。主题设置组来自 `config/settings_schema.json`，首页区块的设置来自 `sections/lab-ugc.liquid`。切换后保存并刷新预览，尤其是在测量插件脚本加载时。[Shopify 主题编辑器](https://shopify.dev/docs/storefronts/themes/tools/online-editor)

| 设置值 | 页面行为 |
| --- | --- |
| `plugin`（默认） | Liquid 输出挂载点和惰性故事数据。模拟 App 从自己的资源加载样式、生成卡片并处理商品和播放器。默认本地预览从独立供应商源请求，开发主题可用自带 CDN 资产或 HTTPS 模拟供应商源 |
| `native` | Liquid 直接输出故事和商品卡。主题本身加载交互模块，视频使用 HTML `video` |
| 关闭 **Enable UGC**（本地 `off`） | Liquid 不输出 UGC 挂载点、故事、脚本或样式。首页其它模块保持可用 |

复测关闭效果时，保存后打开预览页并清缓存重载。模拟开关在服务端停止注入，因此 Network 里应没有任何 UGC 请求。接入真实 Shopify App 时，内嵌在页面的 App Block 应在对应 section 移除；由 App Embed 注入的脚本在 **App embeds** 中禁用。[Shopify Theme App Extensions](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration)

### 自写版 MVP

这三个开关只在 **Theme section** 生效。每轮打开一项，另外两项保持不变。

| MVP | 主题可改的代码 | Network 验收 |
| --- | --- | --- |
| 缩略图 | 减少预先请求，临近视口时加载 480px 缩略图 | 首轮导航不再请求六张大图，滚到卡片后出现 `-480.jpg`。播放器的 poster 仍可单独出现 |
| 播放器 | 将 `video` 的挂载移到点开故事时，点击播放再取视频 | 导航无 UGC 视频请求。打开视频故事、播放、关闭及重开均正常 |
| 商品数据 | 直接使用 Liquid 渲染的商品，省去重复 Ajax | 六张演示卡的 `ugc-catalog.json` 请求从六个降到零，商品标题和购买入口保留 |

### 插件版 MVP

以供应商公开支持的能力为边界。模拟器提供下面两个公开选项，真实 App 的开关和适用条件以该供应商文档为准。供应商脚本由 Shopify 或 App 自动注入时，通过 App 的设置、移除对应 App Block 或关闭 App Embed 处理加载范围。脚本的执行策略和内部请求由供应商负责。[Shopify 加载非关键资源](https://shopify.dev/docs/storefronts/themes/best-practices/performance/defer-non-critical-resources)

| MVP | 商家能做的操作 | Network 与 Lighthouse 验收 |
| --- | --- | --- |
| 启用范围 | 关闭 **Enable UGC**，停止插件注入 | 清缓存重载，UGC 请求为零。这是测量插件增量成本的参照 |
| 挂载时机 | 模拟 SDK 允许延迟启动时，启用 **Mount app when approaching the section** | 导航只请求主题侧的小挂载器；滚到模块附近才出现 SDK、feed、CSS 和后续请求，再检查购买入口 |
| 媒体能力 | 在供应商媒体选项选 **Light media**，模拟供应商自带的轻量媒体模式 | 初始不取六张原图和播放器，滚到模块看小图，打开视频看播放器请求。供应商商品请求保持原样 |
| 重复商品请求 | 用 Network 记录六次目录调用及 Initiator，交给供应商评估接口合并 | 本模拟供应商没有公开商品批处理选项。保留六个请求作为待解决的供应商问题 |

插件基线的依赖链是 `ugc-plugin.js → ugc-feed.json → ugc-vendor-view.js → ugc-player.js / ugc-catalog.json`。使用 Lighthouse **Navigation / Performance** 时保持其它首页开关一致，看首轮传输和执行开销。再用 Network 滚到模块、点开故事，确认延后挂载只移动了请求时机，并测实际使用时的加载成本。

本地启动示例。这里固定其它首页场景为对照模式，方便观察 UGC 的增量成本。

```powershell
$env:LAB_MVP_CONTROL = "1"
$env:LAB_UGC_MODE = "plugin" # plugin / native / off
$env:LAB_UGC_APP_ON_APPROACH = "0" # 仅插件。1 启用接近视口挂载
$env:LAB_UGC_APP_MEDIA_PROFILE = "standard" # 仅插件。light 启用供应商轻量媒体
# 以下三项仅在 native 时生效
$env:LAB_UGC_LAZY_THUMBS = "0"
$env:LAB_UGC_LAZY_PLAYERS = "0"
$env:LAB_UGC_OPTIMIZE_PRODUCTS = "0"
npm run dev
```

修改变量后重启服务。省略变量时使用主题设置。主题集成位于 `sections/lab-ugc.liquid` 和 `assets/ugc-app-placement.js`，各故事位于 `templates/index.json` 的 `community`。自写版的 `ugc-view.js` 和 `ugc.css` 独立于供应商的 `ugc-vendor-view.js` 和 `ugc-vendor.css`。模拟供应商资源在本地从 `/vendors/` 提供，作为第三方实现用于观察。上一版双模式共用开关的对照数值不再适用于此版本。

桌面 Lighthouse Navigation 实测保持其它首页设置一致。插件默认是 23 个 UGC 请求、约 3.26 MB。只开启供应商 **Light media** 是 10 个请求、约 12.6 KB，其中六个仍是商品请求。只延后挂载时，导航阶段有一个约 1 KB 的主题挂载器请求，供应商请求继续在滚动接近模块后发起。

## 复测控制

环境变量在启动本地服务时读取。修改后重启。以下示例先关闭可选插件，再恢复默认设置。

```powershell
$env:LAB_OPTIONAL_APPS = "0"
npm run dev
# Ctrl+C 停止后恢复默认
Remove-Item Env:LAB_OPTIONAL_APPS
```

| 环境变量 | 默认行为和对照 |
| --- | --- |
| `LAB_OPTIONAL_APPS` | 默认读取主题设置，`0` 关闭，`1` 开启 |
| `LAB_MVP_CONTROL` | 设为 `1` 时在本地关闭下表六个性能实验，适合快速生成对照，必需插件和可选插件设置照常生效 |
| `LAB_VENDOR_MODE` | 默认独立源，`bundled` 改为全部从主题资产读取 |
| `LAB_VENDOR_DELAY_SCALE` | 默认 `1`，`0` 取消模拟的供应商和字体延迟，其它非负数字等比调整 |
| `LAB_VENDOR_CACHE` | 默认禁用模拟供应商缓存，`1` 开启 300 秒缓存 |
| `LAB_HTML_DELAY_MS` | 默认 `0`，把毫秒数加在本地 HTML 响应之前 |
| `LAB_PORT` / `LAB_VENDOR_PORT` | 默认 `9292` / `9293` |

在 Shopify 的 **Theme settings → Performance lab** 可逐项关闭。纯本地做单变量对照时，在 `config/settings_data.json` 的 `current` 添加对应键并设为 `false`，未设置时读取 schema 默认值。

| 设置键 | 关闭后的单项对照 |
| --- | --- |
| `lab_late_hero` | 首图用 HTML `picture` 和高优先级，只请求当前视口版本；后续轮播和下方图片仍可练习 |
| `lab_startup_work` | 去掉首绘前的模拟营销规则与首绘后的三段额外任务，同意管理、分期和评价仍在 |
| `lab_late_layout` | 配送条首帧就有，营销优惠移到商品区 |
| `lab_eager_modules` | 打开睡眠问答时才下载功能模块 |
| `lab_eager_media` | 原生视频等待播放，嵌入式播放器接近视口时才挂载 |
| `lab_full_room_panels` | 只输出一份公共尺寸表模板，打开房间后再挂载 |

使用 Chrome DevTools 的 Lighthouse，选择 **Navigation / Performance**，桌面和移动分别测，保持设备、限速和存储清理设置一致。只有完整跑完且没有超时提示的报告才用于比较。测 CDN 模式可以设 `LAB_VENDOR_MODE=bundled` 与 `LAB_VENDOR_DELAY_SCALE=0`，其余参数保持不变。回到 Network 可清缓存重载，保留 **Status / Initiator / Priority / Size / Waterfall** 列，先定位主图、供应商脚本、MP4，再到 Performance 看首绘、长任务和布局偏移。[Lighthouse 性能评分](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring)

浏览器 Console 执行 `PerfLab.report()` 查看 FCP、LCP、CLS、长任务、资源与插件标记。等到 `hero:media-discovered` 和 `startup:pass-3` 出现后再取默认加载样本。点击评价或客服后可另外取交互样本。自带报告的 `labBlockingMs` 和 `worstObservedInteractionMs` 用于定位，正式 TBT 取自 Lighthouse，正式 INP 使用现场数据。跨源 iframe 内部的视频传输可在 Network 看。

## 原首页基线实测样本（加入 UGC 前）

本地 Chrome 与 Lighthouse 13.6.0，使用默认桌面与移动模拟限速，清理缓存。两边均使用主题资产模式，关闭供应商和字体的人为网络延迟，保留同一组插件。四份报告均完整结束。

| 设备 | 默认分数 → 六项对照 | TBT | CLS | 报告总传输 |
| --- | ---: | ---: | ---: | ---: |
| 桌面 | 41 → 85 | 2264 → 29 ms | 0.216 → 0.004 | 11.41 → 3.21 MB |
| 移动 | 13 → 58 | 8367 → 460 ms | 0.319 → 0.000 | 11.41 → 2.78 MB |

桌面 trace 里，首图请求从导航后约 4.77 秒提前到 0.06 秒。移动端仍会抢带宽的资源包括其它轮播图和折叠线以下的 JPEG。比较首图发现时机时，在 Network 或 LCP breakdown 中读取请求的实际开始时间，以上表中的 TBT 和 CLS 对照对应的修复效果。

按 `npm run dev` 默认的独立供应商源和网络延迟另外测了一次桌面，结果是 32 分、TBT 约 2328 ms、CLS 0.214，报告完整结束。

主题包内的两处检查抑制分别局限于故意的阻塞脚本和无尺寸图片。修复对应 MVP 时可一并移除。参考 Shopify 官方说明可结合开发商店测量 Liquid 和 Core Web Vitals。[Shopify 主题性能文档](https://shopify.dev/docs/storefronts/themes/best-practices/performance)

Newsreader 和 DM Sans 的 OFL 许可证随字体放在 `assets/`。
