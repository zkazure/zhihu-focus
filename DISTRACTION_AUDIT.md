# 知乎分神要素审计清单（应该去除什么）

在动手屏蔽页面元素之前，必须先回答一个核心问题：**打开知乎时，真正让人分神、滑入无意义浏览的到底是什么？**

知乎（`www.zhihu.com` 与 `zhuanlan.zhihu.com`）作为一个高度算法化、商业化与社交化的问答社区，其页面上的分神源可以归纳为 **6 大类、16 项具体机制**。本插件的设计原则是：**精准切除“诱饵与噪音”，同时完整保留“主动搜索、深度阅读、个人收藏与可控交互”**。

---

## 一、总览对照表

| 类别 | 对应规则键（Rule Key） | 默认开启 | 主要影响页面 | 净化策略（DOM / CSS / JS） |
| --- | --- | :---: | --- | --- |
| 1. 首页算法与热榜黑洞 | `hideHomeFeed` | ✅ | `www.zhihu.com/` | CSS 隐藏推荐流并挂载极简搜索替换面板 |
| 1. 首页算法与热榜黑洞 | `hideHotList` | ✅ | `/hot`, `/explore`, 首页标签 | CSS 隐藏热榜列表与标签入口，热榜页显示替换面板 |
| 1. 首页算法与热榜黑洞 | `hideNavDistractions` | ✅ | 全局顶栏 | CSS 隐藏“直答/想法/视频/知学堂/发现”等非核心导航与提问按钮 |
| 2. 搜索诱饵与热搜劫持 | `cleanSearchPlaceholder` | ✅ | 全局顶栏搜索框 | JS 重置诱导性热搜占位词为“搜索知乎...”（支持还原） |
| 2. 搜索诱饵与热搜劫持 | `hideSearchHotSuggestions` | ✅ | 全局搜索下拉层 | CSS + JS 标记隐藏空输入时的热搜榜与猜你想搜（保留输入联想） |
| 3. 侧栏与延伸推荐诱饵 | `hideSidebars` | ✅ | 首页、问题页、专栏、个人页 | CSS 隐藏 `.GlobalSideBar`、`.Question-sideColumn`、`.Post-sideColumn` 等 |
| 3. 侧栏与延伸推荐诱饵 | `hideBottomRecommendations` | ✅ | 问题页、专栏文章页 | CSS 隐藏“相关推荐 / 更多回答推荐”等无限延伸区块 |
| 3. 侧栏与延伸推荐诱饵 | `neutralizeEntityWords` | ✅ | 回答与专栏正文 | CSS 去除 `.RichContent-EntityWord` 链接样式与小图标，保留纯文本 |
| 4. 广告、盐选与弹窗 | `hideAdsAndPromos` | ✅ | 全站信息流与正文 | CSS + JS 识别商业广告、MCN 带货、盐选引流与知乎直答推广卡 |
| 4. 广告、盐选与弹窗 | `hideFloatingClutter` | ✅ | 全站角落与横幅 | CSS 隐藏 App 下载横幅、反馈/客服/扫码悬浮窗、底部引导条 |
| 4. 广告、盐选与弹窗 | `dismissLoginModal` | ✅ | 未登录态全站 | JS + CSS 自动关闭非主动触发的强制登录弹窗并恢复滚动 |
| 5. 红点通知与社交焦虑 | `hideNotifications` | ✅ | 顶栏铃铛/私信与标签页标题 | JS 清除 `document.title` 未读前缀，CSS 隐藏消息红点数字角标 |
| 5. 红点通知与社交焦虑 | `hideComments` | ⬜ | 回答与专栏底部 | 可选隐藏评论区（深度阅读预设开启） |
| 5. 红点通知与社交焦虑 | `hideEngagementMetrics` | ⬜ | 回答与专栏交互区 | 可选隐藏赞同数/评论数等数字指标（深度阅读预设开启） |
| 6. 视觉排版干扰 | `centerReadingLayout` | ✅ | 问题页、搜索页、专栏、首页 | 隐藏侧栏后将主阅读列居中并限制为可调节的舒适阅读宽度 |
| 6. 视觉排版干扰 | `grayscaleMode` | ⬜ | 全站 | 可选启用低饱和灰度模式降低高对比图像刺激（深度阅读预设开启） |

---

## 二、逐类详细剖析与技术策略

### 第一类：首页算法与热榜黑洞

- **为什么会分神**：
  用户原本只想在知乎查一个具体技术问题或看某条收藏，但一打开 `https://www.zhihu.com/` 就会被无限滚动的“推荐流”（`.Topstory-recommend`）和情绪化标题党“热榜”（`.HotList`）捕获注意力，原本 2 分钟的任务往往演变成 30 分钟的被动刷屏。
- **影响 URL**：`https://www.zhihu.com/`、`https://www.zhihu.com/hot`、`https://www.zhihu.com/explore`、`https://www.zhihu.com/zvideo`
- **净化策略**：
  1. `hideHomeFeed`：通过 `html[data-zf-enabled="true"][data-zf-hide-home-feed="true"]` 隐藏 `.Topstory-recommend`、`.TopstoryMain`、`.Topstory-feeds` 等首页算法信息流容器（在首页路由 `route="home"` 下生效，不破坏关注页 `/follow`）。
  2. `hideHotList`：隐藏 `/hot` 热榜主体（`.HotList`、`[class*="HotList"]`）、顶栏“热榜”标签（`a[href*="/hot"]`）及首页热榜卡片。
  3. `hideNavDistractions`：精简顶部导航 `.AppHeader-Tabs`，隐藏“知乎直答”“想法（/pin）”“视频（/zvideo）”“发现（/explore）”“知学堂”等入口及 `.SearchBar-askButton`（提问按钮），仅保留“首页”与搜索功能。
  4. **极简替换面板**：当在首页或热榜页信息流被隐藏时，由挂载在 `document.body` 下、独立于 React `#root` 的 `#zhihu-focus-home-panel` 呈现一个干净居中的搜索框与常用入口（我的关注、我的收藏），并提供**“本次临时显示”**按钮作为安全逃生口。

### 第二类：搜索诱饵与热搜劫持

- **为什么会分神**：
  即便带着明确关键词去搜索，知乎顶栏搜索框的 `placeholder` 也常预设热点八卦诱导词；鼠标刚点进搜索框，下拉浮层就会立刻弹出“知乎热搜榜”和“猜你想搜”，极易在输入前被带偏。
- **影响 URL**：`https://www.zhihu.com/*`、`https://zhuanlan.zhihu.com/*`
- **净化策略**：
  1. `cleanSearchPlaceholder`：JS 查找 `.SearchBar-input input`、`input[type="search"]`、`input[role="combobox"]` 等搜索输入框，将原始诱饵占位词备份至 `dataset.zfOrigPlaceholder` 后统一替换为平静的 `"搜索知乎..."`；关闭规则时无损还原原占位词。
  2. `hideSearchHotSuggestions`：CSS 隐藏 `.SearchBar-searchHint`、`.TopSearch`、`[class*="HotSearch"]` 等热搜面板，同时由 JS 在输入框为空时对动态弹出的搜索热搜浮层标记 `data-zf-hidden="true"`；一旦用户开始输入文字，则正常放行输入补全联想。

### 第三类：侧栏与延伸推荐诱饵

- **为什么会分神**：
  阅读具体问题或专栏文章时，右侧栏（`.Question-sideColumn`、`.Post-sideColumn`、`.GlobalSideBar`）充斥着“相关问题”“热门推荐”“盐选专栏广告”和“创作中心激励”；读完一篇回答后，页面底部（`.Recommendations-Main`、`.Question-bottom`）又会推送大量“更多精彩推荐”；而正文里高频闪烁的蓝色“实体词”链接（`.RichContent-EntityWord`）配带搜索小图标，会不断诱使读者点击跳转出当前阅读上下文。
- **影响 URL**：`https://www.zhihu.com/question/*`、`https://zhuanlan.zhihu.com/p/*`、`https://www.zhihu.com/search*`、`https://www.zhihu.com/*`
- **净化策略**：
  1. `hideSidebars`：CSS 隐藏 `.GlobalSideBar`、`.Topstory-sideColumn`、`.Question-sideColumn`、`.Post-sideColumn`、`.Search-sideColumn`、`[class*="SideColumn"]` 等非核心侧边栏。
  2. `hideBottomRecommendations`：CSS 隐藏 `.Recommendations-Main`、`[class*="RelatedReadings"]`、`[class*="MoreAnswers"]` 等延伸推荐容器。
  3. `neutralizeEntityWords`：不删除 DOM 节点，也不让文字消失，而是将 `.RichContent-EntityWord` 的字体颜色重置为 `inherit`、禁用下划线/图标（`svg { display: none !important; }`）与指针跳转（`pointer-events: none !important; cursor: text !important;`），让句子恢复自然纯文本阅读感。

### 第四类：商业广告、盐选引流、知乎直答与强制弹窗

- **为什么会分神**：
  穿插在问题回答之间和列表中的广告卡、MCN 带货商品卡（`.MCNLinkCard`）、品牌商业卡（`.Pc-Business-Card`）、盐选会员购买引导（`market.zhihu.com` / `.KfeCollection-PcView-advertContainer`）、“知乎直答”AI 悬浮/插入卡片，以及未登录浏览数秒后弹出的全屏强制登录遮罩（`.signFlowModal`）和锁定页面滚动的样式，都是高频中断源。
- **影响 URL**：`https://www.zhihu.com/*`、`https://zhuanlan.zhihu.com/*`
- **净化策略**：
  1. `hideAdsAndPromos`：结合静态 CSS（`.Pc-feedAd-container`、`.AdblockBanner`、`.AdvertCard`、`.MCNLinkCard`、`.Ecommerce`、`.KfeCollection-PcView-advertContainer`、`[data-za-module*="ZhihuAnswers"]` 等）与 JS `MutationObserver` 动态扫描（`isDistractingFeedCard`），对动态插入的广告/带货/盐选/直答卡片统一标记 `data-zf-hidden="true"`，**绝不调用 `.remove()` 破坏 React 虚拟 DOM 树**。
  2. `hideFloatingClutter`：隐藏 App 下载提示（`.App-downloadLink`、`.OpenInAppButton`）、右下角冗余悬浮按钮（保留必要结构外隐藏反馈/扫码/直答浮标）以及广告横幅。
  3. `dismissLoginModal`：通过 `isLoginModalElement()` 精确区分“强制登录弹窗”与“查看全部评论/图片预览/收藏夹”等正常业务弹窗。对于非用户主动点击“登录/注册”触发的登录弹窗，优先模拟一次关闭按钮点击，若无关闭按钮则标记 `data-zf-login-hidden="true"` 隐藏并恢复 `html`/`body` 的滚动状态；若用户在过去 5 秒内主动点击了登录/注册按钮（`allowLoginUntil`），则自动放行，保障正常登录流程。

### 第五类：红点通知与社交焦虑

- **为什么会分神**：
  浏览器标签页标题开头动辄出现 `(9+ 条消息)` 或 `(3 封私信)`，顶栏铃铛和私信图标挂着鲜红数字角标，回答下方高亮显示的“1.2 万赞同”容易引发情绪波动与从众心态，评论区也常演变成情绪化争吵黑洞。
- **影响 URL**：全站
- **净化策略**：
  1. `hideNotifications`：JS 使用正则仅剥离知乎标准未读前缀 `(\d+\+?\s*(?:条消息|封私信|条通知)...)`（避免误伤类似 `(2026) 指南` 的正常标题），CSS 隐藏 `.AppHeader-notifications` / `.AppHeader-messages` 中的未读徽标与红点。
  2. `hideComments`（默认关闭，深度阅读开启）：按需隐藏 `.Comments-container` 与内联评论折叠区，避免陷入评论对线。
  3. `hideEngagementMetrics`（默认关闭，深度阅读开启）：隐藏赞同数/喜欢数等数字统计标签，仅保留阅读内容本身。

### 第六类：视觉排版干扰

- **为什么会分神**：
  当右侧边栏隐藏后，如果主阅读列仍停留在原本偏左的位置，视觉重心会失衡；高饱和色彩的图片与角标也会增加视觉刺激。
- **影响 URL**：问题页、专栏页、搜索页、首页
- **净化策略**：
  1. `centerReadingLayout`：将 `.Question-main`、`.Question-mainColumn`、`.Post-NormalMain`、`.Post-Main`、`.Search-container`、`.Topstory-container` 自动居中，并将最大阅读宽度绑定至 CSS 变量 `--zf-reading-width`（默认 `820px`，可在设置页 `640px`–`1080px` 自由调节）。
  2. `grayscaleMode`（默认关闭，深度阅读开启）：为页面根元素施加适度灰度滤镜，弱化炫目图片与按钮对比度。

---

## 三、刻意保留的核心能力（反“一刀切”）

为了确保“专注”不等于“不可用”，以下能力被明确保留：

1. **主动搜索能力**：顶栏搜索框与首页替换面板搜索框始终可用；搜索结果页主列表完整保留，输入过程中保留自动补全联想。
2. **深度阅读体验**：问题标题、完整问题描述、全部回答正文、专栏文章正文、代码块、数学公式、图片与目录均完整保留并居中排版。
3. **关注与个人资产**：`/follow`（关注动态）、`/collections/*`（收藏夹）、个人主页核心动态与回答列表保留可用。
4. **正常交互弹窗与主动登录**：点击图片放大预览、收藏回答、展开全部评论、以及用户主动点击登录按钮触发的登录弹窗均不会被误杀。
5. **一键可逆与安全逃生**：支持工具栏弹窗一键开关、快捷键 `Alt+Shift+Z` 切换、5/15 分钟临时暂停，以及首页/热榜面板的“本次临时显示”按钮。
