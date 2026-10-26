Original prompt: 改为二开最快能跑的 HTML5 版 sherryvs/fishJoy。Canvas + 原生 JS，直接打开就能玩，素材也有；仅内部学习/玩耍，不商用。

## 2026-06-29 房间级配置

- 已新增房间级覆盖配置：全局 `game_config` 仍作为默认值，每个房间可在 `lobby_rooms.config_json` 保存自己的难度、经济、Boss、局时长等覆盖项。
- 服务端新增有效配置合并：`getRoomConfig(roomState)` = 全局默认 + 房间覆盖；房间快照返回 `config`、`configOverrides`、`customConfig`。
- 大厅房间列表新增 `customConfig` 标记，后台可看出哪些房间使用独立配置。
- 已新增后台 API：`GET /api/admin/room-config?roomId=...`、`POST /api/admin/room-config`、`POST /api/admin/room-config/reset`。
- 房间配置保存/重置已写入后台审计：`room_config_update`、`room_config_reset`，审计筛选和动作名称已接入 `admin.html`。
- `admin.html` 的“同房服务与 Boss”面板新增“房间配置 ID”、加载房间配置、保存为房间配置、恢复房间默认。保存房间配置只提交服务端支持字段，不会把单机 `initialAmmo`、`ammoRewardStep`、`bgmTrack` 混入房间配置。
- 房间内实时逻辑已改用有效配置：游客初始金币/炮台等级、炮台等级上限、开炮费用、子弹速度、捕鱼奖励、刷鱼概率、鱼速、命中半径、Boss 开关/刷新/血量/奖励/技能/鱼潮/MVP/稀有掉落、下一局局时长。
- 当前局正在进行时，保存房间配置不会强制重开；开炮、奖励、后续刷鱼会即时按新配置走，局时长和 Boss 首刷在下一局更明显。
- API 验证：创建房间 A/B，仅给 A 保存覆盖配置；A 快照 `customConfig=true` 且开炮成本、游客初始金币、炮台上限、下一局时长按房间配置生效；B 继续使用全局配置。测试房间已归档。
- 持久化验证：创建 `rcfg_persist_qyt6p1w`，保存房间覆盖配置，真实重启 `server.js` 后配置仍恢复；随后已重置并归档该测试房间。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`admin.html` 内联脚本检查、房间配置 API、审计日志 API、Chrome headless 后台截图。
- 截图：`C:\tmp\fishjoy-room-config\admin-room-config.png`。
- `develop-web-game` 的 Playwright 客户端仍因本机缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`；本轮用 API、语法检查和 Chrome headless 截图替代验证。
- 当前服务运行在 `8090`，PID `15368`；本机大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：做管理员登录/权限分级，让审计记录具体管理员；或继续 Boss 阶段化和长期伤害明细。
## 2026-06-29 后台审计日志

- 已新增 SQLite 表 `admin_audit_logs`，字段包含动作、对象类型、对象 ID/名称、摘要、前后 JSON、变化 JSON、来源 IP、User-Agent 和创建时间。
- 已新增审计查询接口：`GET /api/admin/audit-logs?action=...&targetType=...&q=...&limit=80`。
- 已新增审计 CSV：`GET /api/admin/export/audit-logs.csv`。
- `admin.html` 新增“后台审计”面板，支持按动作、对象类型、关键字搜索、刷新和导出审计 CSV。
- 审计目前覆盖：
  - `config_update`：保存同房服务配置。
  - `config_reset`：恢复服务端默认配置。
  - `account_update`：后台更新账号昵称/金币/封禁状态。
  - `skin_update`：后台更新皮肤价格、上下架、素材等配置。
  - `room_archive`：大厅归档房间。
- API 验证：临时保存/恢复配置、创建测试账号并后台改名/改金币、临时修改 `neon` 皮肤价格并恢复、创建并归档测试房间后，审计日志能查到 `config_update`、`account_update`、`skin_update`、`room_archive`。
- CSV 验证：`/api/admin/export/audit-logs.csv?limit=20` 返回 200，`Content-Type: text/csv; charset=utf-8`，首行包含“创建时间,动作,对象类型,对象ID,对象名称,摘要,变化,IP,User-Agent”。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`admin.html` 内联脚本语法检查。
- Chrome/Edge headless 直接截图本轮出现空灰图，CDP 调试端口也未稳定启动；本轮后台 UI 主要通过内联脚本检查和 API 验证确认。截图空图位于 `C:\tmp\fishjoy-admin-audit\admin-audit-direct.png`，不能作为视觉通过依据。
- 当前服务已重启在 `8090`，PID `20376`；本机大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：做房间级配置，或补管理员登录/权限分级，让审计日志能记录具体管理员身份。

## 2026-06-29 Boss 强化：技能、鱼潮、掉落、伤害榜、MVP

- Boss 技能第一版已接入：默认开启，按 `bossSkillIntervalMs` 周期判定，按 `bossSkillChance` 概率释放。
- 当前 Boss 技能包含：
  - `boss_fish_tide` / 召唤鱼潮：一次生成 `bossFishTideCount` 条普通鱼，并广播顶部公告。
  - `boss_skill` / 激流冲刺：Boss 短时间加速并显示能量环。
- Boss 伤害统计已接入：每次 Boss 命中会按实际扣血记录到 `damageBy`，快照返回 `damageRanking`，前端画面显示“Boss 伤害榜”。
- Boss 击杀时会计算伤害第一名为 MVP，按 `bossMvpBonusMultiplier` 发额外金币，登录账号会写入 `wallet_transactions.type='boss_mvp'`。
- Boss 击杀者有概率获得稀有金币包，概率由 `bossRareDropChance` 控制，登录账号会写入 `wallet_transactions.type='boss_drop'`。
- `admin.html` 的“同房服务与 Boss”新增配置：Boss 技能开关、技能间隔、技能触发概率、鱼潮数量、稀有掉落概率、MVP 奖励倍率。
- `admin.html` 的“运营数据”流水筛选新增“Boss 稀有掉落”和“Boss MVP 奖励”。
- `RoomClient` 新增 Boss 伤害榜绘制、冲刺能量环、鱼潮/技能/MVP/掉落事件弹字；`render_game_to_text()` 的 `bosses` 返回 `activeSkill`、`nextSkillAt`、`damageRanking`。
- API 验证：临时配置 5 秒技能间隔、100% 技能概率、鱼潮数量 6 后，Boss 触发 `boss_fish_tide`，快照中 `tideFish=6`。
- API 验证：两个登录测试账号打同一条 Boss，A 打 7 点伤害成为 MVP，B 击杀；事件包含 `boss_hit`、`boss_mvp`、`boss_drop`、`boss_kill`，流水分别写入 `boss_mvp` 和 `boss_drop`。
- Chrome CDP 验证：同房页 `render_game_to_text().bosses[0].damageRanking` 非空，鱼潮事件触发，控制台错误 0。
- 截图：`C:\tmp\fishjoy-boss-advanced\boss-advanced.png`。
- 验证创建的 `bossvisual_*`、`bossmvp_*`、`bossskill_*` 临时房间已通过大厅归档接口隐藏。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/GameConfig.js`、`admin.html` 内联脚本语法检查。
- 当前服务已重启在 `8090`，PID `9148`；本机大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：做后台审计日志，或继续 Boss 阶段化：半血护盾、狂暴、专属掉落库存、长期伤害明细和 Boss 击杀统计。

## 2026-06-29 Boss/稀有鱼第一版

- 已把 `catchFish` 大型鱼素材接入 Boss 池：`fish16`、`fish17`、`fish18`，以及对应死亡帧 `fishDead16`、`fishDead17`、`fishDead18`。
- `tools/extract_catchfish_fish.ps1` 已扩展到可重新裁切 6/7/8/9/10/16/17/18 号鱼素材。
- 服务端普通鱼池仍是 1-10；Boss 独立使用 16/17/18，默认同屏最多 1 条，按首刷延迟、刷新间隔和概率单独判定。
- Boss 有 `hp/maxHp`，子弹命中先扣血；未击杀时只广播 `boss_hit` 并消耗子弹，不发金币；击杀时广播 `boss_kill`，按 Boss 分值发奖并记录钱包流水和命中明细。
- Boss 出生点已放到左右安全区，避免刚出现时被侧边 HUD 遮住；前端会绘制 Boss 血条、受击闪白、Boss 出现公告、Boss 击杀死亡帧和伤害数字。
- `render_game_to_text()` 新增 `bosses` 列表，包含 id、type、bossName、hp、maxHp、x、y，方便自动化验证。
- 后台“同房服务与 Boss”已新增 Boss 配置：开关、首刷延迟、刷新间隔、出现概率、血量倍率、奖励倍率。
- 这些 Boss 配置走 `game_config` SQLite 键值表，不需要改数据库结构；老库启动后会用默认值补齐。
- API 配置实测：临时设置 5 秒首刷、2 倍血、2 倍奖励，新房间刷出的 16 号 Boss 为 36 血、1300 分；随后已恢复默认 12 秒首刷、1 倍血、1 倍奖励。
- API 实战回归：临时设置 0.5 倍 Boss 血量后，7 级炮能先触发 `boss_hit` 到 2 血，再触发 `boss_kill`，玩家获得 650 奖励。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/GameConfig.js`、`admin.html` 内联脚本语法检查、`R.txt` JSON 解析。
- Boss 图片资源 HTTP 200：`fish16`、`fish17`、`fish18`、`fishDead16`、`fishDead17`、`fishDead18`。
- Chrome headless/CDP 验证同房页：WebSocket 正常、Boss 出现、`render_game_to_text().bosses` 非空、控制台错误 0。
- 截图：`C:\tmp\fishjoy-boss-visual\boss-visual-final.png`、`C:\tmp\fishjoy-boss-visual\admin-boss-config-direct.png`。
- 验证创建的 `boss*` 临时房间已通过大厅归档接口隐藏，当前大厅只剩 `main`。
- `develop-web-game` 的 Playwright 客户端仍因本机缺少 `playwright` 包无法运行，本轮继续用 Chrome CDP、Chrome headless 截图和 API 脚本验证。
- 当前服务已重启在 `8090`，PID `26428`；本机大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：给 Boss 加特殊技能/鱼潮事件/稀有掉落，或者做后台审计日志，记录管理员调金币、封禁、皮肤上下架和配置修改。

## 2026-06-29 趋势图和更多鱼类素材

- 已新增后台趋势接口：`GET /api/admin/room-trends?roomId=...&days=14`，按天返回已结算战绩的局数、玩家数、得分、开炮、命中、命中率、消耗、收益和净额。
- 趋势接口兼容当前 `matches.finished_at` 的毫秒时间戳格式，也兼容后续可能出现的 ISO 字符串格式。
- 已新增趋势 CSV：`GET /api/admin/export/room-trends.csv`。
- `admin.html` 的“房间统计”区域新增“按天趋势”面板，支持近 7/14/30/60 天切换、刷新趋势、导出趋势；房间 ID 留空看全部，填写房间 ID 看单房间。
- 已新增 `tools/extract_catchfish_fish.ps1`，可从 `catchFish/assets/res/atlas/fish_move1.*` 和 `fish_dead.*` 裁切普通鱼游动帧和死亡帧。
- 已生成并注册 5 种新鱼：`fish6` 到 `fish10`，资源位于 `images/fish/catchfish/`。
- 已生成并注册新鱼死亡帧：`fishDead6` 到 `fishDead10`，命中时会优先绘制死亡帧，再叠加原有金色冲击圈和奖励文字。
- 服务端鱼池扩展到 10 种普通鱼，新增鱼分值为 90、120、100、150、180；刷鱼随机上界改为跟随 `FISH_SIZE.length`，后续继续加鱼不用再改随机上界。
- `RoomClient` 支持每种鱼独立动画帧数；旧鱼从固定 4 帧改为按 8 帧播放，新鱼按 12/13 帧播放。
- `render_game_to_text()` 新增 `fishTypes`，方便自动化确认当前鱼池是否刷出新鱼。
- 验证：`node --check server.js`、`node --check js/RoomClient.js`、`R.txt` JSON 解析和 `admin.html` 内联脚本检查通过。
- API 实测：`/api/admin/room-trends?days=14` 返回 14 天数据且已有历史日非空；`/api/admin/export/room-trends.csv` 返回 CSV；新鱼 PNG 资源 HTTP 200。
- Chrome CDP 验证：后台趋势图非空、趋势表可见、控制台错误 0；房间页 WebSocket 正常，鱼池出现 6/7/8/9/10 型新鱼，`fishDead10` 加载完成，控制台错误 0。
- 截图：`C:\tmp\fishjoy-trend-fish\admin-trend.png`、`C:\tmp\fishjoy-trend-fish\room-new-fish.png`。
- `develop-web-game` 的 Playwright 客户端脚本存在，但本机仍缺 `playwright` 包，本轮继续用 Chrome CDP 做浏览器验证。
- 当前服务运行在 `8090`；本地大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：继续做 Boss/稀有鱼体系、按房间/账号的趋势筛选增强，或增加后台审计日志。

## 2026-06-29 CSV 导出

- 已新增服务端 CSV helper：统一处理字段转义、UTF-8 BOM、`text/csv` 响应头和 `attachment` 下载。
- 新增后台导出接口：`GET /api/admin/export/wallet-transactions.csv`、`GET /api/admin/export/skin-purchases.csv`、`GET /api/admin/export/hit-records.csv`、`GET /api/admin/export/room-stats.csv`。
- 运营数据导出沿用当前后台筛选：账号搜索、房间 ID、战绩 matchId、流水类型；皮肤购买导出沿用账号搜索。
- 房间统计导出沿用当前房间 ID 筛选；留空时导出全部已结算房间汇总。
- `admin.html` 新增“导出流水 / 导出购买 / 导出命中 / 导出统计”按钮，点击后直接下载 CSV，不在磁盘生成临时导出文件。
- 导出上限：运营明细类默认最多 5000 条，房间汇总默认最多 500 个房间，避免一次性导出拖垮内网小服务。
- 验证：`node --check server.js` 通过；`admin.html` 内联脚本检查通过。
- API 实测 4 个 CSV 导出接口均返回 200、`Content-Type: text/csv; charset=utf-8`、`Content-Disposition: attachment`。
- Chrome headless/CDP 验证后台按钮存在、运营数据和房间统计加载完成、控制台错误 0；截图：`C:\tmp\fishjoy-csv-export\admin-csv-export.png`。
- 当前服务运行在 `8090`；本地大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：继续迁入更多鱼类动画和捕获特效素材，或做按天趋势图。

## 2026-06-29 房间级统计

- 已新增后台接口：`GET /api/admin/room-stats`。
- 统计口径来自已结算战绩 `matches` + `match_players`，不包含当前进行中但未结算的局。
- 接口返回房间汇总、房间详情、玩家表现和最近战绩。
- 房间汇总包含：总局数、活跃玩家、总得分、总开炮、总命中、总消耗、总收益、净收益、总时长、常胜玩家。
- 玩家表现包含：局数、胜场、胜率、最高分、总分、开炮、命中、消耗、收益、净额。
- `admin.html` 新增“房间统计”面板，支持查看全部房间、按房间 ID 查询、点击房间查看详情。
- 验证：`node --check server.js`、`admin.html` 内联脚本检查通过。
- API 实测 `GET /api/admin/room-stats?limit=20` 返回 `opscheck_yhkn25`、`persistcheck_ygqjzf`、`main` 三个有战绩房间；指定 `opscheck_yhkn25` 返回 1 局、1 玩家、净额 -1。
- Chrome headless/CDP 验证后台房间统计面板控制台错误 0；截图：`C:\tmp\fishjoy-room-stats\admin-room-stats.png`。
- 当前服务运行在 `8090`；本地大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：继续迁入更多鱼类动画和捕获特效素材，或做按天趋势图。

## 2026-06-29 运营数据第一版

- 已新增 SQLite 表：`wallet_transactions`、`skin_purchases`、`hit_records`。
- 已记录金币变化：新账号初始金币、同房开炮扣费、捕鱼奖励、皮肤购买、后台调金币。
- 已记录命中明细：房间、局号、玩家、鱼类型、鱼分值、奖励、炮台等级和坐标；结算时会补上 `matchId`。
- 新增接口：`GET /api/admin/wallet-transactions`、`GET /api/admin/skin-purchases`、`GET /api/admin/hit-records`；`GET /api/match?id=...` 现在返回 `hits`。
- `admin.html` 新增“运营数据”面板，支持按账号、房间、matchId、流水类型过滤；账号管理新增“查看流水”按钮。
- `room-history.html` 单局详情新增命中明细区域，老战绩没有明细时显示空态。
- 验证：`node --check server.js`、`node --check js/RoomClient.js`、`admin.html`/`room-history.html` 内联脚本语法检查均通过。
- API 实测临时账号 `ops_yhkn25` 产生 `initial_grant`、`shot`、`skin_purchase`、`admin_adjust` 四类流水，皮肤购买记录 1 条，战绩 `match_mqyhknbg_2n` 返回 `hits: []`。
- 临时房间 `opscheck_yhkn25` 已归档，大厅恢复只显示 `main`。
- Chrome headless/CDP 验证后台运营面板和房间历史页控制台错误均为 0；截图：`C:\tmp\fishjoy-ops-data\admin-ops.png`、`C:\tmp\fishjoy-ops-data\room-history-opscheck.png`。
- 当前服务运行在 `8090`；本地大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`。
- 下一步建议：房间级统计汇总、运营数据 CSV 导出、继续迁入更多鱼类动画和捕获特效素材。

## 2026-06-27

- 已克隆 `https://github.com/sherryvs/fishJoy.git` 到 `fishJoy-html5`。
- 项目是静态 HTML5 Canvas 游戏，无需 Cocos Creator，无需 npm install。
- 入口文件：`index.html`。
- 资源清单：`R.txt`。
- 主要代码目录：`js/`。
- 素材目录：`images/`、`music/`。
- 授权注意：上游仓库没有明确 license，仅用于内部学习/试玩；不要直接商用或公开分发素材。

## Next

- 用本地静态服务器打开 `index.html`。
- 验证资源、画面、点击发射、鱼碰撞、金币/分数流程。
- 后续适合优先改：窗口自适应、中文乱码标题、开始/暂停界面、炮台倍率、鱼群配置、金币数值、移动端触控。
- 已用内置 Python 启动静态服务：`http://127.0.0.1:8088/index.html`，进程 ID：`6444`。
- 已用 Chrome headless 截图确认开始界面正常显示，截图位置：`C:\tmp\fishjoy-html5-chrome.png`。
- 已新增 `admin.html` 本地后台设置页。
- 已新增 `js/GameConfig.js`，配置保存在浏览器 `localStorage`。
- 游戏已接入配置项：鱼生成概率、鱼游速倍率、命中半径倍率、鱼分值倍率、炮弹速度倍率、初始弹药、弹药奖励步长、初始炮台等级、最高炮台等级。
- 已新增 `DEVELOPMENT_PLAN.md`，记录局域网多人、账号积分、排行榜、商城皮肤、素材来源的实施路线。
- 已检查 `goodiboy/catchFish` 素材：`texture.plist` 中有 `weapon_level_1_1.png` 到 `weapon_level_7_5.png`，后续可作为炮台皮肤来源；`fish_move1.png`/`fish_dead.png` 可作为更多鱼类动画来源。
- 验证：`node --check` 通过；`admin.html` 和 `index.html` 均可通过本地服务 200 访问；Chrome 截图确认后台页和游戏页正常显示。
- 已新增打击感优化：`js/HitEffect.js` 提供命中闪光、扩散环、粒子、分数弹字；`Game.addHitFeedback()` 提供屏幕轻震。
- 已新增 `js/SoundManager.js`，开炮、金币、命中音效走音效池复用。
- 已新增 `js/MusicManager.js`，支持游戏内切换背景音乐。
- 已新增两首程序合成占位 BGM：`music/reef_loop.wav`、`music/arcade_loop.wav`。
- `admin.html` 已加入默认背景音乐配置，`index.html` 右上角已加入游戏内切歌下拉框。
- `DEVELOPMENT_PLAN.md` 已继续更新，记录打击感、音乐系统和未来 AI 音乐替换规范。
- 验证：本轮 `node --check` 通过；`index.html`、`admin.html`、`music/reef_loop.wav` 均可通过本地服务 200 访问；Chrome 截图确认游戏页和后台页正常显示。
- 金币经济系统第一版已接入：
  - `js/PlayerStore.js` 管理本地玩家、金币钱包、交易流水、回合流水、最近 30 局战绩和本地排行数据入口。
  - 发炮按炮台等级和后台 `shotCostMultiplier` 扣金币，同时保留原有弹药系统。
  - 命中鱼后按鱼分值和后台 `coinRewardMultiplier` 发金币奖励。
  - 左上角 HUD 显示玩家昵称、金币、本局盈亏、当前单发消耗和经济提示。
  - 后台新增“本地钱包”面板，可查看金币/最高分/累计获得/累计消耗/局数，支持改昵称和把钱包补回初始金币。
  - 修复命中检测旧逻辑：每颗子弹最多命中一条鱼，避免同一鱼/同一炮重复发奖。
  - 修复倍率为 `0` 时被误当作默认 `1` 的问题，`initialCoins: 0` 也会被尊重。
  - 金币不足且连 1 级炮都无法开火时自动结算本局，避免卡死；弹药用尽也带结算原因。
- 验证：
  - `node --check js/GameConfig.js js/PlayerStore.js js/Game.js js/Sence.js js/Fish.js` 均通过。
  - Chrome CDP 实测：进入游戏后连开 5 炮，金币 `1000 -> 995`，弹药 `20 -> 15`，本局消耗 `5`，无控制台异常。
  - Chrome CDP 实测：手动放置 1 条 5 分鱼后开 1 炮，金币 `1000 -> 1004`，本局 `spent=1`、`earned=5`、`net=4`，无重复奖励。
  - Chrome CDP 实测：`initialCoins=0` 且开炮费用为 1 时，点击开炮直接进入结算页，无异常。
  - 截图：`C:\tmp\fishjoy-economy-test\game.png`、`C:\tmp\fishjoy-economy-test\admin.png`。
- 当前验证缺口：
  - `develop-web-game` 的 Playwright 客户端脚本存在，但本机 Node 环境缺少 `playwright` 包；本轮使用 Chrome DevTools Protocol 进行等价浏览器验证。
- 已纠正局域网对战方向：同房不是各自独立打一局，而是同一房间、同一画面、共享鱼群、共享子弹、玩家炮台互相可见、服务端判定抢鱼归属。
- 局域网同房原型已接入：
  - `server.js`：无 npm 依赖的 Node 服务，监听 `8090`，同时提供静态文件和 `/api/room/*` 同房 API。
  - `room.html`：局域网同房页面，显示共享海底画面、玩家炮台、同房排行、炮台等级控制。
  - `js/RoomClient.js`：加载原素材，轮询服务端快照，渲染同一批鱼/子弹/玩家，发送瞄准和开炮动作。
  - `index.html` 和 `admin.html` 已增加“局域网同房”入口。
  - 当前最多 4 人同房，座位为下方、上方、左侧、右侧。
  - 服务端维护玩家金币、分数、开炮消耗、命中奖励、鱼生成、子弹移动和碰撞判定。
- 同房服务当前已启动：
  - 本机：`http://127.0.0.1:8090/room.html`
  - 局域网：`http://192.168.2.104:8090/room.html`
- 同房验证：
  - `node --check server.js js/RoomClient.js` 通过。
  - API 实测：两个玩家加入同一房间，分别拿到下方/上方座位；A 开炮后金币 `1000 -> 999`，共享状态出现同一颗子弹。
  - Chrome CDP 实测：浏览器进入 `room.html` 后能连接同房；点击开炮后服务端判定命中共享鱼，金币 `1000 -> 1049`，分数 `+50`。
  - Chrome CDP 截图确认同一画面可见多个玩家炮台：`C:\tmp\fishjoy-room-test\room-three-players.png`。
- 当前同房限制：
  - 仍是 HTTP 轮询原型，还不是 WebSocket。
  - 房间数据在内存里，重启 `server.js` 会清空。
  - 还没有账号登录、SQLite 落库、房间战绩持久化、断线重连和移动端适配。
- 同房一局生命周期已接入：
  - `server.js` 增加 `room` 状态：`playing`/`settled`、局号、开始时间、结束时间、倒计时、最后结算排名。
  - 默认每局 3 分钟，可用环境变量 `ROUND_DURATION_MS` 调整。
  - 新增同房动作：`finishRound` 手动结算，`startRound` 新一局。
  - 结算后服务端停止刷鱼、清空子弹并拒绝继续开炮；新一局清本局分数/开炮/命中/消耗/收益，但保留玩家金币。
  - `room.html` 增加局号、倒计时、结算按钮、新一局按钮和本局结算面板。
- 生命周期验证：
  - `node --check server.js js/RoomClient.js` 通过。
  - API 实测：开炮后金币 `1000 -> 999`；手动结算后 `phase=settled`；结算后开炮返回 `ok=false`；新一局后 `phase=playing`，本局分数/消耗归零。
  - Chrome CDP 实测：结算面板可见，结算按钮禁用，新一局按钮可用，倒计时为 `00:00`。
  - Chrome CDP 实测：点击新一局后结算面板隐藏，倒计时恢复 `03:00`，结算按钮恢复可用。
  - 截图：`C:\tmp\fishjoy-room-round-test\settlement.png`。
- 同房炮台布局和子弹归属已明确：
  - 当前最多 4 人联机，对应 4 个固定座位：下方、上方、左侧、右侧。
  - 服务端快照新增 `maxPlayers` 和 `seatLayout`，前端 HUD 显示“最多 4 人”和座位颜色图例。
  - 子弹快照新增 `ownerName` 和 `ownerColor`，前端用玩家座位颜色绘制子弹边框和尾迹。
  - Chrome CDP 实测：三名玩家同时在同一画面，下方/上方/左侧炮台互相可见；TopSeat 子弹为橙色，LeftSeat 子弹为紫色。
  - 截图：`C:\tmp\fishjoy-room-layout-test\layout-visible-bullets-strong.png`。
- 当前同房限制更新：
  - 房间实时状态仍在内存里，重启 `server.js` 会清空当前局，但账号/钱包/历史战绩已落 SQLite。
  - 后台难度/经济配置已迁到 SQLite，同房会使用服务端统一配置。
  - 还没有房间口令、房主权限、断线重连、观战位和移动端适配。
- 账号落库、战绩记录和 WebSocket 同房已接入：
  - `server.js` 使用 `node:sqlite` 创建 `data/fishjoy.db`，包含 `users`、`wallets`、`matches`、`match_players`。
  - 新增账号 API：`/api/account/register`、`/api/account/login`、`/api/account/rename`、`/api/account/me`、`/api/account/logout`。
  - 新增数据 API：`/api/leaderboard`、`/api/matches`。
  - 登录账号进入同房后使用数据库钱包；开炮扣币和捕获奖励会实时写回钱包。
  - 手动或倒计时结算会写入战绩，并累计更新最高分、总分、总消耗、总收益、开炮数、命中数、局数。
  - `room.html` 新增账号面板、金币榜、最近战绩，并修正账号面板与 HUD 重叠问题。
  - `js/RoomClient.js` 优先使用 `ws://<host>/ws/room`；失败时回退 HTTP 轮询。
  - WebSocket 页面关闭后服务端会释放座位；同账号在另一座位登录会踢掉旧座位。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - API 实测：注册账号、携 token 进房、开炮扣币 `1000 -> 999`、手动结算生成 `matchId`、`/api/leaderboard` 可查到该账号。
  - WebSocket 实测：Node 原生 `WebSocket` 可 join、收快照、发送开炮动作。
  - Chrome CDP 实测：浏览器页面注册账号后使用 `transport=ws`，可开炮、结算、生成 `matchId`，控制台错误为 0。
  - 最终截图：`C:\tmp\fishjoy-websocket-ui-clean.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，本轮继续用 Chrome DevTools Protocol 进行浏览器验证。
- 当前服务状态：
  - Node 同房服务已在 `8090` 重新启动。
  - 本机：`http://127.0.0.1:8090/room.html`
  - 局域网：`http://192.168.2.104:8090/room.html`
- 后续建议：
  - 做房主权限、房间口令、断线重连和观战位。
  - 继续完善皮肤素材，把当前光效皮肤替换为真实炮台贴图。
- 同房服务端配置落库已接入：
  - `server.js` 新增 `game_config` 表，启动时从 SQLite 加载配置。
  - 新增配置 API：`GET /api/config`、`POST /api/config`、`POST /api/config/reset`。
  - 服务端配置字段包含：刷鱼概率、鱼速、鱼分值、命中半径、炮弹速度、初始金币、开炮费用倍率、命中奖励倍率、初始/最高炮台等级、每局时长。
  - `admin.html` 新增“同房服务”面板，可加载服务端配置、保存到同房服务、恢复服务端默认。
  - 保存服务端配置后，难度/经济参数立即进入同房快照并影响后续刷鱼/开炮/命中；每局时长从下一局开始生效。
  - `LOCAL_SETUP.md` 和 `DEVELOPMENT_PLAN.md` 已同步当前状态。
- 本轮验证：
  - `node --check server.js`、`node --check js/GameConfig.js`、`node --check js/RoomClient.js` 通过。
  - API 实测：临时保存 `fishSpawnChance=0.05`、`shotCostMultiplier=2`、`coinRewardMultiplier=3`、`roundDurationMs=60000` 后，同房快照读取到新配置，新一局时长为 `60000`，随后恢复为原配置 `180000`。
  - Chrome CDP 实测：`http://127.0.0.1:8090/admin.html` 自动连接服务端配置；点击“保存到同房服务”后 `/api/config` 返回新值；再恢复原配置；控制台错误为 0。
  - 后台截图：`C:\tmp\fishjoy-admin-server-config.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，本轮继续使用 Chrome DevTools Protocol 做浏览器验证。
- 炮台皮肤商城第一版已接入：
  - `server.js` 新增 `skins` 和 `user_skins` 表，默认种子包含 `classic`、`coral`、`neon`、`gold`、`violet`。
  - `wallets` 增加 `selected_skin_id`，旧账号自动拥有 `classic`。
  - 新增皮肤 API：`GET /api/shop/skins`、`POST /api/shop/buySkin`、`POST /api/shop/selectSkin`。
  - 购买皮肤会从账号钱包扣金币并写入 SQLite；装备皮肤后同房快照会广播 `player.skin`。
  - `room.html` 账号侧栏新增“炮台皮肤”商城列表，显示价格、已拥有、当前装备，支持兑换/装备。
  - `js/RoomClient.js` 渲染炮台时会按皮肤叠加光圈、描边和炮口高光；皮肤只影响外观，不改变数值。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - API 实测：新账号 1000 金币购买 `coral` 皮肤后剩 700，选择后进房快照 `player.skin.id=coral`。
  - Chrome CDP 实测：浏览器同房页注册账号、兑换 `coral` 后，`render_game_to_text` 显示 `selectedSkinId=coral`、`accountCoins=700`、`playerSkinAccent=#fb7185`，控制台错误为 0。
  - 截图：`C:\tmp\fishjoy-skin-shop-coral.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，本轮继续使用 Chrome DevTools Protocol 做浏览器验证。
- 下一步建议：
  - 做房间口令、房主权限、断线重连和观战位。
  - 或继续深入皮肤：从 `catchFish` 的 `weapon_level_*` 素材生成真实炮台皮肤图集，并加后台皮肤上下架/定价。
- 房间口令和房主权限已接入：
  - `server.js` 的同房状态新增 `hostId`、`hostName`、`passwordHash`、`passwordUpdatedAt`。
  - 当前活跃玩家里优先选择最早进入的登录账号作为房主，否则选择最早活跃游客；房主离开或断线后自动转移。
  - `startRound`、`finishRound`、`setRoomPassword` 都要求房主权限，服务端强制校验。
  - 新玩家加入时如果房间已设置口令，必须在 HTTP / WebSocket join 里带正确 `roomPassword`，否则返回 `ROOM_PASSWORD_REQUIRED`。
  - `room.html` 右上角新增“房间”面板：显示房主、口令状态、口令输入、进房、设口令、清除。
  - `js/RoomClient.js` 会记住本机输入过的房间口令，加入房间时自动带上；无口令被拒时会提示输入口令。
  - 房间口令当前只保存在服务端内存中，重启 `server.js` 会清空，适合内部临时同房。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - HTTP API 实测：房主设置口令后，无口令新玩家加入返回 403；带口令可加入；非房主手动结算返回 403；房主结算成功。
  - WebSocket 实测：无口令 join 返回 `error`，`code=ROOM_PASSWORD_REQUIRED`，`status=403`；带正确口令 join 返回 `joined`。
  - Chrome headless DOM 实测：同房页能显示 `游客 / 下方`、1000 金币、`房主：你`、房间面板。
  - 截图：`C:\tmp\fishjoy-room-host-password-panel-ready.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行；本轮使用 API、原生 WebSocket 和 Chrome headless 进行验证。
- 当前服务状态：
  - Node 同房服务已在 `8090` 重新启动。
  - 当前房间为干净默认状态：`phase=playing`、`passwordRequired=false`、`players=0`。
  - 本机：`http://127.0.0.1:8090/room.html`
  - 局域网：`http://192.168.2.104:8090/room.html`
- 下一步建议：
  - 做断线重连：短时间掉线保留座位，用账号或 reconnect token 回到原炮台。
  - 做观战位：4 人满员后允许只看不打，避免朋友进不来。
  - 做多房间大厅：多个房间各自独立鱼群、房主、口令和结算。
- 断线重连和观战位已接入：
  - 服务端新增 `RECONNECT_GRACE_MS`，默认 120 秒。短线断开后座位会保留，不会马上删玩家。
  - WebSocket 断开会标记玩家离线并保留座位；同浏览器刷新/重进会回到原炮台。
  - 登录账号从新 clientId 回来时，如果旧座位没有 WebSocket 活连接，会继承旧座位和本局数据。
  - 当前仍是最多 4 个可开炮座位；满座后新玩家自动进入观战位，不再返回 409。
  - 观战玩家进入同一房间快照，能看鱼、子弹、炮台、排行，但服务端会拒绝开炮/调炮台/瞄准。
  - 在线观众在座位释放后会按进入顺序自动转成炮台玩家。
  - 前端 HUD 增加炮台/在线/观战人数；观战时左上角显示“游客 / 观战”，炮台 +/- 按钮禁用。
  - 离线保留中的炮台会半透明显示，并标注座位保留倒计时。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - HTTP API 实测：前 4 个玩家拿到 4 个座位，第 5 个玩家进入观战；观众开炮返回 `ok=false`。
  - WebSocket 实测：玩家断开后快照中 `online=false`、原座位保留、房主转移；同 clientId 重进回到原座位。
  - 账号重连实测：同账号新 clientId 回来后继承旧座位，玩家 id 切到新 clientId，本局数据不丢。
  - Chrome headless DOM 实测：满座后新页面显示 `游客 / 观战`、`等待座位`，炮台加减按钮禁用。
  - 截图：`C:\tmp\fishjoy-room-spectator-ui.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行；本轮继续使用 API、原生 WebSocket 和 Chrome headless 验证。
- 当前服务状态：
  - 后续会重启 Node 同房服务，保持默认干净房间。
  - 下一步建议：移动端适配、账号管理后台、多房间大厅。
- 移动端适配和触控输入已接入：
  - `room.html` 增加 viewport meta 和响应式 CSS，小屏会压缩 HUD、房间面板、排行和底部控制。
  - 移动端隐藏左侧账号大面板，避免手机屏幕被表单/商城撑满；后续适合做账号/商城抽屉。
  - `roomCanvas` 按 4:3 自适应窗口尺寸，手机横屏优先利用高度，竖屏会让开顶部面板和工具栏。
  - `RoomClient` 接入 PointerEvent，手机/平板点按鱼池会瞄准并开炮，拖动会更新瞄准方向；旧浏览器保留 touch/mouse fallback。
  - 工具栏新增“全屏”按钮；键盘 `f` 也可切换全屏。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - Chrome headless 截图验证桌面、手机横屏、手机竖屏布局，主要面板和底部控制可见。
  - 截图：`C:\tmp\fishjoy-mobile-desktop.png`、`C:\tmp\fishjoy-mobile-landscape.png`、`C:\tmp\fishjoy-mobile-portrait-fixed.png`。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行；本轮继续使用 Chrome headless 截图和 API 状态验证。
- 下一步建议：
  - 做账号管理后台：玩家列表、补金币、封禁/改名、战绩详情。
  - 或做多房间大厅：创建房间、房间列表、房间人数、口令进入。
- 账号管理后台已接入：
  - `server.js` 给 `users` 表新增软封禁字段：`is_banned`、`banned_reason`、`banned_at`。
  - 新增后台 API：`GET /api/admin/accounts`、`GET /api/admin/account`、`POST /api/admin/account/update`。
  - `admin.html` 新增“账号管理”面板，可搜索账号、查看最近战绩、改昵称、改金币、+1000 金币、补到 1000、封禁和解封。
  - 管理员改昵称/金币会同步当前房间里的在线账号玩家。
  - 封禁账号会把该账号玩家移出房间；被封账号不能登录，也不能继续用旧 token 作为账号进房。
  - 当前后台没有独立管理员登录，仅适合可信局域网内部学习使用，不要公网暴露 `8090`。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - API 实测：注册测试账号、账号进房、后台改昵称和金币后房间快照同步更新。
  - API 实测：后台封禁后玩家被移出房间；登录返回“账号已被封禁”；旧 token 进房也返回 400，不会绕成游客账号进房。
  - API 实测：解封后账号可重新登录。
  - Chrome headless DOM/截图验证 `admin.html` 账号管理列表可加载并显示账号详情。
  - 截图：`C:\tmp\fishjoy-admin-accounts.png`。
  - Playwright 客户端仍因本机缺少 `playwright` 包无法运行；本轮继续用 API 和 Chrome headless 验证。
- 下一步建议：
  - 做多房间大厅：创建房间、房间列表、房间口令、每房独立房主和观战人数。
  - 或做移动端账号/商城抽屉，补齐小屏登录和皮肤兑换入口。

- 多房间大厅已接入：
  - 新增 `lobby.html`，提供局域网大厅、房间列表、创建房间、输入口令进房。
  - `server.js` 已把原来的单一全局同房状态改成多房间内存实例；每个房间独立维护鱼群、子弹、玩家、房主、口令、局号、倒计时、结算和观战人数。
  - 新增 API：`GET /api/lobby/rooms`、`POST /api/lobby/create`。
  - `room.html` 仍默认进入 `main` 房间，也支持 `room.html?roomId=duel` 进入指定房间；右上角房间面板显示当前房间名和 ID。
  - `js/RoomClient.js` 的 HTTP 轮询、HTTP action 和 WebSocket join/action 都会携带 `roomId`；服务端只向同房间客户端广播快照。
  - 房间口令改为按房间独立保存；浏览器本地口令也按 `roomId` 存，避免串口令。
  - `matches` 表新增 `room_id` 和 `room_name`，新结算会记录来源房间。
  - `index.html`、`admin.html` 入口改为优先进入大厅；后台保留“默认房间”入口。
  - 空房间不会因为倒计时结束自动进入结算态；没有在线炮台玩家时会续表计时，避免大厅长期空置或只剩断线保留座位后默认房间卡在“结算”。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - API 实测：创建带口令房间 A 和无口令房间 B；无口令进 A 返回 403；带口令可进；A 房间开炮后 A 有 1 颗子弹，B 仍为 0，房间状态隔离正常。
  - WebSocket 实测：原生 Node `WebSocket` 加入 `duel`，返回 `joined.roomId=duel` 且快照 `state.room.id=duel`。
  - Chrome headless 截图验证：大厅列表正常，房间页能显示指定房间、鱼群、玩家炮台和离线保留炮台。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`。
  - 验证后已重启 `8090`，当前大厅为干净默认状态：只剩 `main` 房间，`players=0`，口令未开启。
- 当前服务：
  - 本机大厅：`http://127.0.0.1:8090/lobby.html`
  - 局域网大厅：`http://192.168.2.104:8090/lobby.html`
- 下一步建议：
  - 做移动端账号/商城抽屉，补齐小屏登录、皮肤兑换和账号信息入口。
  - 或做真实炮台皮肤素材迁入：从 `catchFish` 的 `weapon_level_*` 图集裁切/接入，再补后台皮肤上架、定价和素材路径管理。
  - 后续再做房间持久化：让大厅房间重启不丢、战绩可以按房间过滤。

- 移动端账号/商城抽屉已接入：
  - `room.html` 小屏/低高度视口下不再直接隐藏 `accountPanel`，而是改成底部抽屉。
  - 工具栏新增移动端“账号”按钮；点开后可登录/注册/退出、查看金币榜、最近战绩和炮台皮肤商城。
  - 抽屉支持遮罩点击、关闭按钮和 `Esc` 关闭；桌面端仍保持左侧常驻账号面板。
  - `RoomClient` 新增 `accountDrawerOpen` 状态，`render_game_to_text` 会返回该状态。
  - 竖屏小屏画布顶部安全间距已调大，避免工具栏多一个按钮后压住鱼池。
- 本轮验证：
  - `node --check js/RoomClient.js` 通过。
  - `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，错误仍为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`。
  - Chrome DevTools 移动端验证：390x844 宽度下“账号”按钮可见，点击后 `body.account-drawer-open` 生效，`aria-expanded=true`，抽屉内账号状态可见，皮肤行数为 5，`render_game_to_text().accountDrawerOpen=true`。
  - 工具栏底部到画布顶部间距验证为 26px，无重叠。
  - 截图：`C:\tmp\fishjoy-mobile-drawer\drawer-open-fixed.png`。
- 下一步建议：
  - 从 `catchFish` 的 `weapon_level_*` 图集裁切真实炮台皮肤，替换当前光效皮肤。
  - 增加后台皮肤管理：上架/下架、定价、素材路径、预览。
  - 后续再做房间持久化和房间历史详情页。

- 真实炮台皮肤素材已接入：
  - 新增 `tools/extract_catchfish_cannons.ps1`，可从 `catchFish/assets/res/atlas/texture.png` + `texture.plist` 裁切 `weapon_level_*` 帧。
  - 已生成 `images/skins/catchfish/catchfish_cannon1.png` 到 `catchfish_cannon7.png`，每级都是 5 帧竖向炮台图，尺寸与现有 `CANNON_SIZE` 对齐。
  - `R.txt` 新增 `catchfishCannon1` 到 `catchfishCannon7` 资源键。
  - `skins` 表新增兼容字段 `asset_prefix`、`asset_frames`；默认种子新增 `catchfish_royal` / 赤金炮台，价格 1200 币。
  - `makeSkinPayload()`、皮肤商店 API、同房快照都会返回 `assetPrefix` 和 `assetFrames`。
  - `RoomClient.drawPlayers()` 如果看到 `player.skin.assetPrefix`，会改用真实炮台图；没有素材前缀的旧皮肤仍走光圈、描边、炮口高光。
  - 皮肤商城色块支持用真实炮台首级图片做小预览。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - `R.txt` 可被 `JSON.parse` 正常读取。
  - 重新运行 `powershell -ExecutionPolicy Bypass -File tools\extract_catchfish_cannons.ps1` 成功生成 7 张炮台图。
  - API 实测：`GET /api/shop/skins` 返回 `catchfish_royal`，并带 `assetPrefix=catchfishCannon`、`assetFrames=5`。
  - 资源实测：`catchfishCannon1` 到 `catchfishCannon7` 全部 HTTP 200，类型为 `image/png`。
  - `develop-web-game` Playwright 客户端仍因缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`。
  - Chrome CDP 实测：临时账号补到 5000 币后购买并装备赤金炮台，进入 `skinverify` 房间，`render_game_to_text()` 显示 `player.skin.id=catchfish_royal`、`cannonLevel=7`、控制台错误 0。
  - 视觉截图确认赤金炮台方向和渲染正常：`C:\tmp\fishjoy-catchfish-skin\catchfish-equipped.png`。
  - 验证后已把临时测试账号 `skin_mqyfqkpsu70k` 的金币调回 0，避免影响金币榜。
- 当前服务：
  - Node 服务已在 `8090` 重启。
  - 本机大厅：`http://127.0.0.1:8090/lobby.html`
  - 局域网大厅以服务启动日志为准，本轮日志显示 `http://192.168.2.105:8090/lobby.html`。
- 下一步建议：
  - 增加后台皮肤管理：上架/下架、定价、素材路径和预览。
  - 做房间持久化和房间历史详情页。
  - 继续迁入更多鱼类动画和捕获特效素材。

- 后台皮肤管理第一版已接入：
  - `server.js` 新增管理员皮肤 API：`GET /api/admin/skins`、`GET /api/admin/skin`、`POST /api/admin/skin/update`。
  - 管理员皮肤列表会返回全部皮肤，包括已下架皮肤，并带 `ownedCount`、`selectedCount`、`enabled`、`assetPrefix`、`assetFrames`。
  - 默认皮肤种子改为 `INSERT OR IGNORE`，只补缺失皮肤，不再在服务重启时覆盖后台修改过的价格、上下架或素材配置。
  - `admin.html` 新增“皮肤管理”面板：左侧皮肤列表，右侧可编辑名称、价格、排序、描边色、光效色、素材前缀、帧数、说明和上架状态。
  - 皮肤预览会读取 `R.txt`，真实炮台皮肤优先预览 7 级炮台资源，例如 `catchfishCannon7`。
  - `classic` 经典炮台被保护：后台无法下架，保存时强制价格为 0、素材前缀为空。
  - 非经典皮肤下架后会从玩家商城隐藏；如果有玩家正在装备该皮肤，钱包选择和在线房间玩家都会切回经典炮台。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - 抽取 `admin.html` 内联脚本用 `new Function(...)` 检查通过。
  - API 实测：把 `neon` 临时改价为 555 成功；下架后 `/api/shop/skins` 不再返回 `neon`；恢复后价格回到 500 且商城重新显示。
  - 持久化实测：把 `neon` 临时改价为 501，重启 `server.js` 后价格仍为 501，随后恢复 500。
  - PowerShell 验证时曾把 `neon` 中文字段压成 `???`，已用 Unicode 转义通过 API 修回 `霓虹青 / 高亮青色尾光`。
  - `develop-web-game` Playwright 客户端仍因缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`。
  - Chrome CDP 实测：`admin.html` 皮肤管理列表 6 条，选择 `catchfish_royal` 后表单显示价格 1200、上架状态、素材前缀 `catchfishCannon`，控制台错误 0。
  - 皮肤管理截图：`C:\tmp\fishjoy-admin-skin-manager\admin-skin-manager-section.png`。
  - 预览验证：赤金炮台后台预览使用 `catchfishCannon7`，背景图为 `images/skins/catchfish/catchfish_cannon7.png`。
- 当前服务：
  - Node 服务仍在 `8090`。
  - 本机大厅：`http://127.0.0.1:8090/lobby.html`
  - 局域网大厅以服务启动日志为准，本轮日志显示 `http://192.168.2.105:8090/lobby.html`。
- 下一步建议：
  - 做房间持久化和房间历史详情页。
  - 做金币流水、皮肤购买记录和单局命中明细。
  - 继续迁入更多鱼类动画和捕获特效素材。

- 房间持久化和房间历史详情第一版已接入：
  - `server.js` 新增 `lobby_rooms` 表，保存房间 ID、房间名、口令哈希、创建时间、最后活跃时间、归档状态。
  - 服务启动时会从 `lobby_rooms` 恢复未归档房间；默认房间会自动补齐。
  - 房间创建、改名、进入、设置/清除口令、开局、结算都会更新房间元数据。
  - 实时局面仍保持内存态：重启服务会清空在线玩家、鱼群、子弹和本局进度，但大厅房间和口令状态会保留。
  - 新增归档 API：`POST /api/lobby/archive`。默认房间不能归档；有在线玩家/观众的房间不能归档；归档只隐藏大厅房间，不删除历史战绩。
  - `lobby.html` 新增顶部“房间历史”入口；每个房间行新增“历史”，非默认房间新增“归档”。
  - 新增 `room-history.html`，支持 `room-history.html` 看全部历史，或 `room-history.html?roomId=房间ID` 看单房间历史。
  - `GET /api/matches` 支持 `roomId` 参数；新增 `GET /api/match?id=...` 返回单局详情和玩家排行。
  - 修复 `lobby.html` 原本引用不存在的 `images/bg_1.jpg` 导致的 404，改用现有 `images/game_bg_2_hd.jpg`，并给大厅/历史页补空 favicon。
- 本轮验证：
  - `node --check server.js`、`node --check js/RoomClient.js` 通过。
  - `lobby.html`、`room-history.html`、`admin.html` 内联脚本语法检查通过。
  - API 实测：创建带口令临时房间 `persistcheck_ygqjzf`，进入并手动结算后生成 `match_mqygqk25_3`。
  - 重启 `server.js` 后，该房间仍在大厅恢复，且 `passwordRequired=true`；无口令进房返回 403，正确口令可进房。
  - 再次重启清空测试玩家后，调用归档 API 隐藏该房间；大厅恢复为只显示 `main`，但 `GET /api/matches?roomId=persistcheck_ygqjzf` 仍可查到历史。
  - `GET /api/match?id=match_mqygqk25_3` 返回玩家排行详情。
  - `develop-web-game` Playwright 客户端仍因缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`。
  - Chrome CDP 实测 `room-history.html?roomId=persistcheck_ygqjzf`：列表 1 局、详情显示玩家排行、控制台错误 0。
  - Chrome CDP 实测 `lobby.html`：顶部有“房间历史”，默认房间行有“历史”但没有“归档”，控制台错误 0。
  - 截图：`C:\tmp\fishjoy-room-history\room-history-persistcheck-clean.png`、`C:\tmp\fishjoy-room-history\lobby-history-entry.png`。
- 当前服务：
  - Node 服务仍在 `8090`。
  - 本机大厅：`http://127.0.0.1:8090/lobby.html`
  - 本机房间历史：`http://127.0.0.1:8090/room-history.html`
  - 局域网大厅以服务启动日志为准，本轮日志显示 `http://192.168.2.105:8090/lobby.html`。
- 下一步建议：
  - 做金币流水、皮肤购买记录和单局命中明细。
  - 做房间级统计汇总：总局数、总消耗、总收益、常驻玩家和胜率。
  - 继续迁入更多鱼类动画和捕获特效素材。
## 2026-06-29 管理员登录与权限分级

- 已新增后台管理员体系：`admin_users` 保存管理员账号、角色、密码哈希和停用状态，`admin_sessions` 保存后台登录 token，默认 12 小时滑动过期。
- 已新增三档角色：
  - `owner`：后台全权，包含管理员账号管理。
  - `operator`：可读后台，可改全局/房间配置、账号、皮肤、归档房间，但不能管理管理员。
  - `analyst`：只读后台，可看配置、账号、皮肤、流水、审计、统计和 CSV，不能写。
- 已保护后台接口：`/api/config`、`/api/admin/*`、运营 CSV 导出和 `/api/lobby/archive` 都需要管理员身份；大厅归档请求会自动带本机浏览器里的后台 token。
- 已新增认证接口：`GET /api/admin/auth/status`、`POST /api/admin/auth/bootstrap`、`POST /api/admin/auth/login`、`POST /api/admin/auth/logout`、`GET /api/admin/auth/me`。
- 已新增管理员管理接口：`GET /api/admin/users`、`POST /api/admin/users`、`POST /api/admin/user/update`，并防止停用/降级最后一个可用 `owner`。
- `admin_audit_logs` 已扩展管理员身份字段：`admin_user_id`、`admin_username`、`admin_display_name`、`admin_role`；审计列表和审计 CSV 现在能看到是谁操作的。
- `admin.html` 已接入登录门禁、首个 owner 初始化、当前身份展示、退出登录、管理员权限面板和按钮级权限置灰；未登录时主后台内容隐藏。
- 已初始化本地后台账号：
  - `owner` / `fishjoy-owner-2026`
  - `operator` / `fishjoy-operator-2026`
  - `analyst` / `fishjoy-analyst-2026`
  这些是内网学习用默认账号，后续可在“管理员权限”里改密码或停用。
- API 验证通过：未登录访问 `/api/admin/accounts` 返回 401；owner 初始化成功；operator 能写 `/api/config` 但创建管理员返回 403；analyst 能读 `/api/admin/room-stats` 但写 `/api/config` 返回 403；审计日志含 `adminUsername`。
- 浏览器验证通过：Chrome CDP 确认未登录时 `adminMainGrid.hidden=true`，owner 登录后管理员面板显示 3 个管理员且写按钮可用，analyst 登录后主后台可读但创建管理员和保存配置按钮禁用，控制台异常 0。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`admin.html/lobby.html` 内联脚本 `new Function` 检查。
- 截图：`C:\tmp\fishjoy-admin-auth\admin-owner.png`、`C:\tmp\fishjoy-admin-auth\admin-analyst.png`。
- `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`；本轮继续使用 API、语法检查和 Chrome CDP 替代。
- 当前服务已重启在 `8090`，PID `31860`；本机大厅 `http://127.0.0.1:8090/lobby.html`，后台 `http://127.0.0.1:8090/admin.html`，局域网大厅 `http://192.168.2.105:8090/lobby.html`。
- 下一步建议进入最直观的玩家体验强化：捕获打击感 2.0、Boss 阶段演出、音效分层、HUD/结算/商店 UI 重做和限时事件。

## 2026-06-29 同房体验强化：捕获打击感 2.0 第一版

- 已把同房模式接入音频与表现层：`room.html` 新增 `SoundManager.js`、`MusicManager.js`，工具栏支持 BGM 曲目切换、背景音乐音量和音效音量滑杆，音量会写入本地存储。
- `SoundManager` 已扩展为可调音量、可复用音频池、支持播放速率，并加入 WebAudio 合成提示音，用于 Boss、连击、稀有掉落等短促反馈。
- `MusicManager` 已扩展为记住曲目/音量，并支持 Boss 或技能事件触发短暂 BGM ducking，让重大音效更突出。
- `RoomClient` 新增服务端事件去重、子弹音效识别、奖励播报流、连击状态、屏幕震动、短定帧、全屏闪光和事件横幅。
- 普通捕获会按鱼分值/鱼类型增强金币喷发、震动和命中音；大鱼捕获会触发更强闪光和 85ms 左右 hit-stop；Boss 击杀会触发 150ms hit-stop、强震、金色闪光、横幅和 BGM ducking。
- 同房页右侧新增“爆分”播报面板，按玩家炮台颜色显示谁捕获/击杀/获得 MVP 或稀有掉落；小屏幕下隐藏，避免遮挡鱼池。
- `render_game_to_text()` 已暴露 `combo`、`rewardFeed` 和 `audio`，方便自动化检查当前连击、播报与音频配置。
- 验证通过：`node --check js/RoomClient.js`、`node --check js/SoundManager.js`、`node --check js/MusicManager.js`、`room.html` 内联脚本语法检查均通过。
- 浏览器验证：Chrome headless `--dump-dom` 确认 `bgmTrackSelect`、`rewardFeed` 正常渲染，BGM 曲目名显示为“经典原版 / 珊瑚慢游 / 街机追击”；截图确认桌面布局无重叠，截图位于 `C:\tmp\fishjoy-polish-room-fixed.png`。
- API 实战验证：测试房 `polishfx_mqyvypid` 通过 `/api/room/action` 自动瞄准开炮，服务端产生真实 `hit` 事件。
- VM 事件烟测：向 `RoomClient.applyState()` 连续喂 3 次真实结构的 `hit` 事件后，`rewardFeed` 生成 3 条捕获播报，`combo.count=3`，横幅为 `3 连击`，音频状态可读。
- 当前限制：本轮还没做 Boss 70%/40% 阶段切换、技能预警轨迹、Boss 击杀结算大面板和皮肤兑换仪式动画；这些是下一轮最值得继续的强视觉项。

## 2026-06-29 Boss 阶段演出 2.0 第一版

- 服务端 Boss 已支持血量阶段：默认 P1，血量低于 70% 进入 P2“怒潮阶段”，低于 40% 进入 P3“狂暴阶段”。
- 阶段切换由服务端在 Boss 受伤时判定并广播 `boss_phase`，所有同房玩家会看到同一个阶段事件，不会出现各端不同步。
- Boss 阶段会影响巡航速度：P2 小幅提速，P3 更明显提速，并短时进入冲刺/狂暴表现。
- Boss 技能释放前 1.2 秒会广播 `boss_warning`，包含技能类型 `fish_tide` 或 `surge`、Boss 坐标、朝向和提示文案。
- 前端 `RoomClient` 已绘制 Boss 阶段光环、P2/P3 血条颜色、血条阶段标记、阶段横幅、阶段闪光、技能预警圈和冲刺预警线。
- 前端事件反馈已支持 `boss_phase` 和 `boss_warning`：阶段变化会触发短定帧、强震、闪光和 BGM ducking；预警会触发轻震、短横幅和提示音。
- `render_game_to_text()` 的 `bosses[]` 已暴露 `phase` 和 `phaseEffectUntil`，方便自动化确认当前 Boss 阶段。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/SoundManager.js`、`node --check js/MusicManager.js`。
- API 实战验证：测试房 `bossphase_mqywhog9` 中 Boss 先后广播 `boss_phase phase=2 threshold=70`、`boss_phase phase=3 threshold=40`，随后广播 `boss_kill`。
- API 预警验证：测试房 `bosswarn_mqywj76p` 中 Boss 刷出后广播 `boss_warning skill=fish_tide`，文案为“深海首领 正在召唤鱼潮”。
- 本轮创建的测试房 `polishcheck`、`polishdump`、`polishshot`、`polishshotfixed`、`polishfx_mqyvypid`、`bossphase_mqywhog9`、`bosswarn_mqywj76p` 已通过后台归档隐藏。
- 当前限制：Boss 击杀后还没有独立“大结算演出面板”，预警线现在是通用画法，后续可以继续做鱼潮方向箭头、冲刺红色轨道和掉落飞向炮台动画。

## 2026-06-29 Boss 击杀结算演出第一版

- `RoomClient` 已新增 Boss 击杀大面板：Boss 死亡后在鱼池中央展示 Boss 名、击杀者、击杀奖励、分值、MVP、稀有掉落和前 4 名伤害排行，底部有自动消退进度条。
- `RoomClient` 已新增稀有掉落飞行动画：`boss_drop` 会从 Boss 坐标飞向获奖玩家炮台，并显示掉落名和奖励。
- 鱼潮预警进一步强化：`boss_warning skill=fish_tide` 和 `boss_fish_tide` 会在边缘绘制水流箭头/通道，让玩家提前知道鱼潮从侧边压过来。
- 服务端重大 Boss 事件保留时间已加长到 12 秒：`boss_kill`、`boss_drop`、`boss_mvp`、`boss_phase`、`boss_warning`、`boss_skill`、`boss_fish_tide`、`boss_spawn`，方便新加入页面也能看到关键演出。
- 前端事件 TTL 同步调整为 12 秒，并增加 `syncBossKillSummary()` 兜底：即使页面在事件产生后才加载，只要 `recentEvents` 里还有未过期 `boss_kill`，也会恢复中央结算面板。
- `render_game_to_text()` 已暴露 `bossKillSummary` 和 `dropFlights`，便于后续自动化检查 Boss 击杀演出状态。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/SoundManager.js`、`node --check js/MusicManager.js`。
- API + Chrome headless 实战验证：测试房 `bossshot1782720794113` 打出 `boss_spawn,boss_mvp,boss_drop,boss_kill`，截图确认中央 Boss 击杀面板、右侧爆分流和掉落/MVP 信息同时显示。
- 验证截图：`C:\tmp\fishjoy-boss-summary\bossshot1782720794113.png`。
- 本轮遗留的 `bossshot*`、`bosssum*`、`bosssummary*` 验证房已通过后台归档隐藏。
- 当前限制：PowerShell 直接发送中文测试昵称时会因控制台编码显示成 `?????`，真实浏览器输入中文不受这个脚本问题影响；后续验证脚本建议统一用 ASCII 测试昵称。
- 下一步建议：
  - HUD 精修：压缩左侧/右侧信息密度，把 Boss、排行、爆分流层级再整理，减少对鱼池的遮挡。
  - 皮肤兑换仪式：购买/装备炮台皮肤时增加预览转台、金币扣除动效和装备成功闪光。
  - 鱼潮方向从服务端携带实际刷出方向，前端按真实方向画箭头，而不是只做通用侧边提示。

## 2026-06-29 HUD 精修与皮肤兑换仪式第一版

- `room.html` 已做桌面 HUD 精修：左侧玩家/账号栏和右侧房间/爆分/排行栏统一压到 220px，1280 宽度下形成左栏、800px 鱼池、右栏三段布局，避免侧栏轻微压住画布。
- 面板增加 6px 圆角、半透明模糊底和更稳定的边界，整体从“调试面板”更接近游戏内 HUD。
- `RoomClient` 已新增皮肤兑换/装备仪式：`buySkin()` 成功后显示“兑换成功”，`selectSkin()` 成功后显示“装备成功”。
- 皮肤仪式在 canvas 中展示中央面板、当前等级炮台预览、光环粒子、扫光进度条，并叠加顶部横幅、闪光和短音效。
- 真实炮台素材皮肤会优先使用 `assetPrefix + 当前炮台等级` 的图片，例如 `catchfish_royal` 会展示 `catchfishCannon1-7` 对应预览；没有真实素材的皮肤走光效 fallback。
- `render_game_to_text()` 已新增 `skinCeremony`，便于自动化确认当前是否有皮肤仪式、皮肤 ID 和皮肤名称。
- 验证通过：`node --check js/RoomClient.js`、`node --check js/SoundManager.js`。
- Chrome headless 截图验证 HUD 三栏布局：`C:\tmp\fishjoy-hud-polish.png`。
- Chrome CDP 真实浏览器验证：注册临时账号 `skinfx_1782721349138`，后台补到 5000 金币，页面点击兑换 `catchfish_royal` 成功；`render_game_to_text().skinCeremony` 返回 `catchfish_royal / 赤金炮台`，截图确认兑换面板和真实炮台预览正常。
- 皮肤仪式截图：`C:\tmp\fishjoy-skin-ceremony\skinfx1782721349138.png`。
- 验证后已把临时测试账号金币调回 0，并归档临时房 `skinfx1782721349138`。
- 下一步建议：
  - 做结算页二版：突出本局净收益、命中率、最高单鱼、Boss 贡献。
  - 做限时鱼潮/任务系统，让玩家除了打 Boss 外还有短期目标。
  - 给炮台皮肤增加入场光效/击杀特效配置，让皮肤不只是外观。

## 2026-06-29 结算页二版

- `settlementPanel` 从简单排行列表升级为局内结算弹窗：宽度加大到 520px，适配桌面和小屏。
- 结算顶部新增摘要区：赢家、全房命中率、总消耗、总收益。
- 每名玩家结算行新增命中 `hits/shots`、命中率、得分、净收益和结余金币；第一名高亮显示。
- 小屏幕下结算弹窗会自动压缩列，隐藏结余列，避免文字挤出。
- 验证通过：`node --check js/RoomClient.js`、`node --check server.js`。
- API + Chrome headless 验证：临时房 `settlefx1782721637502` 中 Alpha/Beta 开炮后手动结算，截图确认结算弹窗布局正常，临时房已归档。
- 结算截图：`C:\tmp\fishjoy-settlement-v2\settlefx1782721637502.png`。
- 下一步建议：
  - 给结算页补 Boss 贡献列：Boss 伤害、MVP、稀有掉落。
  - 做限时鱼潮事件和每日任务，让每局除了结算排行还有短期目标。
  - 给皮肤增加击杀特效配置，和结算页/爆分流联动展示。

## 2026-06-29 鱼潮方向精确化第一版

- 服务端 `boss_warning` 和 `boss_fish_tide` 事件新增 `tideDirection` / `sourceEdge` 字段，目前支持 `left` / `right`。
- `spawnBossFishTide()` 会按 Boss 所在半场标记鱼潮来源：Boss 在左半场则鱼潮来自左侧，Boss 在右半场则来自右侧。
- 前端 `drawBossTelegraph()` 优先读取 `tideDirection/sourceEdge/direction`，再回退到 Boss 坐标推断，后续扩展上/下边缘时不用改事件处理链。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`。
- API 验证：临时房 `tidedir1782721962292` 触发 `boss_warning skill=fish_tide` 和 `boss_fish_tide`，二者均返回 `tideDirection=left`、`sourceEdge=left`，鱼潮数量 `count=6`。
- 临时房 `tidedir1782721962292` 已归档。
- 当前服务已重启在 `8090`，PID `32964`；本机大厅 `http://127.0.0.1:8090/lobby.html`。
- 下一步建议：
  - 把鱼潮刷鱼点也改成真正贴边刷入，而不是 Boss 周边生成。
  - 做限时鱼潮事件，把这套方向预警复用到非 Boss 的全房事件。
  - 把 Boss 贡献、MVP 和稀有掉落汇入结算页二版。

## 2026-06-29 Boss 贡献结算与限时鱼潮第一版

- 已补完本局 Boss 贡献统计：`bossDamage`、`bossKills`、`bossMvpCount`、`bossMvpReward`、`bossDropCount`、`bossDropReward` 会在玩家本局数据、房间快照和结算 standings 中返回。
- Boss 命中按实际扣血累计伤害；Boss 击杀者累计击杀；伤害第一名累计 MVP 次数和奖励；稀有掉落获得者累计掉落次数和奖励。
- 结算弹窗已显示 Boss 贡献：摘要区新增 Boss 伤害和 Boss 奖励，玩家行显示 Boss 伤害/击杀，并在分数区展示 MVP、掉落和 Boss 奖励合计。
- Boss 鱼潮刷鱼点已从“Boss 周边生成”改为真正从屏幕左/右边缘刷入，事件仍携带 `tideDirection/sourceEdge`，前端水流箭头与真实鱼群来源一致。
- 已新增限时鱼潮配置：`timedTideEnabled`、`timedTideIntervalMs`、`timedTideChance`、`timedTideFishCount`、`timedTideWarningMs`，支持全局和房间级配置，后台页面已加入输入项。
- 限时鱼潮由服务端统一排程：同房所有玩家看到同一个预警、同一方向、同一批 `event_tide` 鱼；概率在排程时决定，只有本轮真的会刷鱼才会预警，避免假警报。
- `timed_tide_warning` 事件新增 `triggerAt/warningMs`，前端公告和边缘预警会至少保持到鱼潮触发后一小段时间；Boss 技能预警也带同样字段。
- `RoomClient` 已支持限时鱼潮音效、震动、横幅、BGM duck、边缘水流箭头，并在 `render_game_to_text()` 暴露 `timedTide` 和最近鱼潮事件。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/GameConfig.js`、后台/房间内联脚本检查、限时鱼潮 API、Boss 贡献 API、Chrome headless 截图。
- 截图：`C:\tmp\fishjoy-boss-contrib\settlement-boss-contrib.png`、`C:\tmp\fishjoy-timed-tide\tidevisual1782723920908-live.png`。
- 本轮临时验证房间已归档：`tideverify1782723786849`、`bosscontrib1782723845751`、`tidevisual1782723920908`、`tidewarn1782724015195`、`tidefield1782724202234`、`tidefinal1782724380729`。
- 当前服务已重启在 `8090`，PID `28060`；本机大厅 `http://127.0.0.1:8090/lobby.html`。
- 下一步建议：做每日/每局任务系统、皮肤特效配置、房间配置模板/一键套用。

## 2026-06-29 每日任务系统第一版
- 新增账号级每日任务定义和 SQLite 表 `task_progress`，按香港/内网常用 UTC+8 日期生成 `period_key`，当前任务包括捕鱼 20 条、参与鱼潮、Boss 伤害 40、5 连击、兑换/装备皮肤。
- 新增任务 API：`GET /api/tasks?token=...` 返回今日任务进度；`POST /api/tasks/claim` 领取已完成任务奖励，奖励写入钱包并记录 `wallet_transactions.type='task_reward'`。
- 战斗事件已接入任务进度：真实捕获推进 `fish_catch`，Boss 实际扣血推进 `boss_damage`，`tide/event_tide` 鱼推进 `tide_hit`，服务器按 4 秒窗口统计 5 连击推进 `combo_5`。
- 皮肤商店已接入任务进度：兑换、已拥有皮肤切换、装备皮肤都会推进 `skin_action`；完成任务会向同房事件流推送 `task_complete`，前端可弹横幅和音效。
- `room.html` 账号侧栏新增“每日任务”面板，显示任务进度条、奖励金币、领取按钮；未登录时显示登录提示。
- `RoomClient` 新增 `refreshTasks()`、`claimTask()`、任务完成反馈、任务领奖反馈，并在 `render_game_to_text()` 暴露 `tasks/taskHint`。
- 后台运营流水筛选新增 `task_reward / 任务奖励` 类型，方便查金币来源。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`admin.html/room.html` 内联脚本语法检查、`GET /api/tasks`、皮肤任务完成+领奖 API、同房 `task_complete` 事件流、后台 `task_reward` 流水筛选。
- 截图：`C:\tmp\fishjoy-daily-tasks\room-tasks-wait.png`。临时验证房间 `taskui1782726228`、`taskroom806007` 已归档。
- 当前服务已重启在 `8090`，PID `34492`。下一步建议做“皮肤特效配置第一版”：给皮肤增加入场光效、击杀色、爆分流样式，让皮肤不只是炮台贴图。
## 2026-06-29 皮肤特效配置与肉鸽三选一第一版
- 皮肤不再只是换贴图：`skins` 已新增并接通 `entrance_effect`、`kill_effect_color`、`feed_style`，默认皮肤分别映射为 halo / bloom / pulse / coins / star / royal 等入场场光效，击杀事件、子弹颜色和右侧爆分流会优先使用击杀者皮肤色与样式。
- 后台“皮肤管理”已新增入场光效、击杀特效色、爆分样式三个配置项，保存后会更新在线玩家；预览框会跟随击杀色发光，方便调皮肤身份感。
- 房间 Canvas 已新增炮台场光效：经典光环、霓虹脉冲、珊瑚 bloom、金币轨道、星紫射线、赤金 royal 扫光；击杀圆环、金币爆散、弹道拖尾、爆分流均接入皮肤色。
- 肉鸽系统第一版已接入本局状态：玩家每局拥有 `rogueLevel/xp/buffs/pendingChoice/chestCount`；捕获鱼获得经验，升级或宝箱掉落会生成 45 秒三选一卡；选择后 buff 可叠到 5 层。
- 当前 buff：开炮消耗降低、捕获金币提升、子弹速度提升、命中半径提升、Boss 伤害提升、鱼潮奖励提升、宝箱掉落概率提升；服务端已把开炮成本、子弹速度、命中半径、Boss 伤害和金币奖励全部接到玩家 buff。
- 房间 UI 已新增左上“本局强化”HUD、中央三选一卡牌浮层、卡牌点击选择、rogue 事件横幅/震动/音效/爆分流；`render_game_to_text()` 已暴露 `rogue` 和 `rogueChoice`。
- API 验证通过：临时房间 `rogueapi1782729193047` 真实开局、自动打鱼，触发三选一并选择 `wide_net`，最终 `rogue.level=2`、`buffs[0].id=wide_net`、`pendingChoice=null`，事件包含 `hit/rogue_choice/rogue_buff`。
- 浏览器验证通过：Chrome CDP 房间截图确认三选一卡牌可见、右侧爆分流显示强化宝箱、HUD 无明显遮挡；浏览器真实点击第一张卡后 buff 生效且 pending 清空。
- 后台截图验证通过：Chrome CDP 滚动到皮肤管理区域，确认入场光效、击杀特效色、爆分样式字段可见。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/SoundManager.js`、`node --check js/MusicManager.js`、`node --check js/GameConfig.js`、`admin.html/room.html` 内联脚本检查。
- 截图：`C:\tmp\fishjoy-rogue-skin\room-rogue-choice-live.png`、`C:\tmp\fishjoy-rogue-skin\admin-skin-effects-visible.png`。
- 本轮临时房间已归档：`rogueapi1782729193047`、`roguevisual1782729267627`、`roguevisual1782729409201`、`rogueclick*`。
- 下一步建议：给 buff 做图标和稀有度翻牌动画；把肉鸽构筑写入结算页；加入“局内事件宝箱/精英鱼”；给不同皮肤补专属音色和击杀大招式特效。

## 2026-06-29 更新：皮肤身份感与肉鸽手感二版
- 皮肤击杀表现继续增强：`RoomClient` 新增 `drawSkinKillSpecial()`，按 `feedStyle` 绘制不同击杀大招式，包含 neon 电弧、gold/royal 放射与金币感、coral 花瓣绽放、violet 星芒爆裂、clean 基础冲击环。
- 皮肤音色继续增强：开炮和击杀音效会按皮肤/爆分流样式使用不同 rate、频率和波形；`neon/gold/royal/coral/violet` 不再只靠贴图和颜色区分。
- 肉鸽三选一 UI 二版：buff 增加短图标字段，卡牌加入翻开动画、图标圆章、选中锁定态；轮询刷新不会反复重置翻牌动画。
- 肉鸽 HUD 和结算页增强：HUD buff chip 显示图标；本局结算 standings 增加 `rogueBuffs`，结算弹窗显示 `Lv.` 和本局拿到的强化构筑。
- `render_game_to_text()` 的 bullets 增加 `ownerSkinId/killEffectColor/feedStyle`，方便后续自动化验证玩家弹道身份。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/SoundManager.js`。
- API 验证：临时房 `roguefxmqz3knqc` 自动打鱼触发升级三选一，选中 `wide_net`，结算 standings 返回 `rogueLevel=2`、`rogueBuffCount=1`、`rogueBuffs[0].icon=O`；临时房已归档。
- Chrome/CDP 真页面验证：临时房 `rogueui1782730480634` 真实打开房间、触发三选一、点击第一张卡、结算；卡牌数 3，选中类 `rogue-card common selected`，结算图可见 `Lv.2` 和 `-% 精准节能` 构筑；临时房已归档。
- 截图：`C:\tmp\fishjoy-rogue-polish\rogueui1782730480634-choice.png`、`C:\tmp\fishjoy-rogue-polish\rogueui1782730480634-settlement.png`。
- Playwright 技能客户端仍因本机缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`；本轮继续用 API + Chrome/CDP 验证。CDP 额外日志只有 Chrome 对密码输入框不在 form 内的 verbose 建议，不是 JS 错误。
- 当前服务已重启在 `http://127.0.0.1:8090/`，PID `31376`。
- 下一步建议：做“局内精英鱼/事件宝箱”，让宝箱不是纯随机掉落；再补皮肤专属弹道形状和击杀素材粒子，让不同皮肤在多人抢同一条鱼时更容易被认出来。

## 2026-06-29 更新：局内精英鱼 / 事件宝箱第一版

已完成：

- 服务端新增全房共享的 `rogue_elite` 强化宝箱鱼：由房间统一调度、进入 `roomState.fish`，所有同房玩家看到同一条目标，最后击破者获得 `event_chest` 三选一强化。
- 新增可配置项：`rogueEventEnabled`、`rogueEventIntervalMs`、`rogueEventChance`、`rogueEventHp`、`rogueEventRewardMultiplier`，支持全局和房间级配置；后台“同房服务与 Boss”区域已加入输入项。
- 命中逻辑扩展：普通鱼仍一枪捕获，Boss 继续扣血，宝箱鱼按炮弹等级扣血；未击破只广播 `rogue_elite_hit`，击破广播 `rogue_elite_kill` 并给击杀者三选一。
- 前端新增宝箱鱼金紫光环、脉冲场圈、目标血条、顶部预警/出现横幅、命中扣血弹字、击破爆光/震动/音效/爆分流。
- `render_game_to_text()` 新增 `rogueEvent` 和 `eliteTargets`，便于后续自动化判断房间内是否存在共享事件目标。

验证：

- `node --check server.js`
- `node --check js/RoomClient.js`
- `node --check js/GameConfig.js`
- `node --check js/SoundManager.js`
- `admin.html` 内联脚本 `new Function` 检查通过。
- API 实战房 `rogueevent_1782733210477`：强制 8 秒间隔、100% 概率、2 血宝箱鱼，成功触发 `rogue_event_warning -> rogue_elite_spawn -> rogue_elite_kill`，击杀者获得 `event_chest` 且三选一选项数为 3，选择 buff 后 pending 清空；临时房已归档。
- Chrome headless 截图房 `rogueshot_1782733126309`：确认同房画面可见宝箱目标鱼身、血条和金紫场圈；截图 `C:\tmp\fishjoy-rogue-event\rogueshot_1782733126309-target.png`，临时房已归档。
- `develop-web-game` Playwright 客户端仍因本机缺少 `playwright` 包无法运行，错误为 `ERR_MODULE_NOT_FOUND: Cannot find package 'playwright'`；本轮用 API + Chrome headless 截图替代验证。
- 当前服务已重启在 `http://127.0.0.1:8090/`，PID `24524`。

下一步建议：

1. 给宝箱鱼做专属贴图/开箱飞卡动画，让击破后强化卡从鱼身爆出飞到三选一面板。
2. 做皮肤专属弹道形状和命中粒子，强化多人抢同一目标时“谁在输出”的辨识度。
3. 做局内事件节奏面板：本局已出现几次宝箱、下次事件预计窗口、谁抢到过宝箱。
## 2026-06-30 性能节奏优化与人机陪玩

- 已把服务端仿真 tick 从 40ms 调整为 33ms，同时新增 `SNAPSHOT_MS=100`，让物理更新更顺、WebSocket 全量快照不再每 tick 广播，减少前端 JSON/DOM 压力。
- 已提高基础手感速度：默认鱼速倍率改为 `1.35`、默认炮弹速度倍率改为 `1.8`；同时基础鱼速/炮弹速度公式上调，所以旧数据库里仍是 `1.0` 倍率时也会明显比原版快。后台仍可继续设置鱼速和炮弹速度。
- `RoomClient.applyState()` 已给账号面板、座位、排行榜、结算、肉鸽 HUD/选择面板做 200ms 节流，HUD/房间时间仍即时更新；HTTP 兜底轮询从 100ms 调整到 160ms。
- 已新增同屏人机陪玩：房主可在房间页点击“加人机 / 移人机”，AI 会占真实炮台位、显示 AI 标签、自动瞄准同一批鱼并发射所有玩家都能看见的子弹；真人进房时若座位被 AI 占满，会自动移除一个 AI 腾位。
- 后台新增人机配置：`botShotIntervalMs`、`botAccuracy`、`botCannonLevel`、`botInitialCoins`，支持全局配置和房间配置覆盖；AI 初始金币只存在房间内，不写入账号钱包。
- 修复只有 AI 在线的房间无法归档的问题：后台归档判断只看真人在线，避免 bot 房间清不掉。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/GameConfig.js`、`admin.html/room.html` 内联脚本检查、房间 API 加/移人机、AI 自动开炮、Playwright 真实页面截图。最新服务运行在 `http://127.0.0.1:8090/`，PID `16128`。
- Playwright 截图：`C:\Users\27323\OneDrive\Desktop\项目\捕鱼\fishJoy-html5\output\pw-bot-ok\shot-0.png`；状态文件：`C:\Users\27323\OneDrive\Desktop\项目\捕鱼\fishJoy-html5\output\pw-bot-ok\state-0.json`。
- 本轮临时房间 `botperf_*`、`pwbot*` 已归档；历史测试房仍按原项目状态保留。
## 2026-06-30 更新：卡顿与肉鸽翻牌频率二次优化
- 已降低肉鸽默认节奏：升级基础经验改为 `18`，每级递增 `10`，普通掉箱基础概率改为 `0.035`，翻牌个人冷却 `26000ms`，普通宝箱个人冷却 `22000ms`。
- 后台“同房服务与 Boss”配置区新增肉鸽节奏字段：`rogueLevelBaseXp`、`rogueLevelXpStep`、`rogueChestChance`、`rogueChoiceCooldownMs`、`rogueChestCooldownMs`，后续可直接调翻牌频率。
- 服务端事件瘦身：房间事件总量封顶 `100`，快照只下发最近 `60` 条；肉鸽普通事件 TTL 缩短，`boss_hit` / `rogue_elite_hit` 命中事件增加 `160ms` 广播节流。
- 前端性能降噪：Canvas 渲染限制到约 `40fps`；远端/AI 子弹音效和远端命中音效限流；普通远端捕鱼不再触发爆分流、强震动和大量浮字；自己的命中反馈和 Boss/共享宝箱击杀反馈保留。
- 人机陪玩增加运行时保护下限：即使旧配置里还存着较高频率，实际开炮间隔最低按 `1100ms`，准度最高按 `0.65`，避免 AI 把事件流打爆。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`node --check js/GameConfig.js`、`admin.html/room.html` 内联脚本检查。
- API 压测：临时房间 `perfrogue_1782800697073`，2 个 AI 跑 18 秒，快照事件数 `6`，AI 分别停留在 `rogueLevel=1`、XP `8/18` 与 `9/18`，未再出现肉鸽等级暴涨。
- Playwright 真页面验证通过：截图 `C:\Users\27323\OneDrive\Desktop\项目\捕鱼\fishJoy-html5\output\pw-perf-rogue\shot-0.png`，状态 `output\pw-perf-rogue\state-0.json`；画面非空，玩家/AI 炮台可见，WS 正常。
- 注意：当前后台归档接口需要管理员登录，本轮临时验证房间未强制归档；如大厅里看到 `perfrogue_*` / `pwperf_*` 测试房，可用管理员后台清理。

## 2026-07-02 全链路回归测试
- 目标：把静态语法、核心 API、同房实战、桌面/移动端 UI、后台管理页、历史战绩页全部重新跑一遍。
- 静态检查通过：`node --check server.js`、`js/RoomClient.js`、`js/GameConfig.js`、`js/SoundManager.js`、`js/MusicManager.js` 全部通过。
- HTML 内联脚本检查通过：`index.html`、`lobby.html`、`room.html`、`admin.html`、`room-history.html` 的内联脚本均通过 `new Function(...)` 语法校验。
- API 全链路回归 `54/54` 通过：覆盖公共大厅/默认房间/排行榜/战绩、Admin owner+analyst 登录与权限、全局配置、房间统计与趋势、CSV 导出、账号注册登录改名、任务、商店购买与装备、口令房间、房间级配置、同房加人机、共享房间开局开炮、Boss/肉鸽/限时鱼潮事件、战绩落库与房间归档。
- API 实战样本：`apiroom_1782966235737` / `pwd_1782966235737`，host 与 guest 各开炮 `7` 次；事件流包含 `rogue_choice`、`rogue_buff`、`timed_tide_warning`、`timed_fish_tide`、`boss_spawn`。
- 桌面房间 UI 验证通过：`ui_smoke_1782964095` 在真实浏览器中完成“结算页 -> 新一局 -> 手动开炮 -> 加人机到 4 炮台满员”链路，确认四个炮台位（下/上/左/右）都能落位，满员后“加人机”按钮自动禁用。
- 房间内 `render_game_to_text()` 与画面状态对齐：多人同房时能看到共享 `players / seatLayout / recentEvents / rogue / timedTide / bullets` 状态；BGM 切换后的 `localStorage['fishjoy_bgm_track']` 仍然正确。
- 移动端 `390x844` 验证通过：顶部 HUD、房间侧栏、底部炮台操作条仍可用；账号面板会收纳成抽屉，不会压住主画布和底部操作区。
- Admin UI 验证通过：使用 `owner / fishjoy-owner-2026` 登录后，配置、皮肤、运营、审计、房间统计面板均能展开，导出按钮“导出流水 / 导出购买 / 导出命中 / 导出审计 / 导出统计 / 导出趋势”均可见。
- `room-history.html?roomId=ui_smoke_1782964095` 验证通过：能正常读取该房间最近战绩，左侧列表与右侧详情均能渲染。
- 视觉抽查继续通过：复查既有真页面截图 `output/pw-bot-ok/shot-0.png`，画面非空，海底背景、玩家炮台、AI 炮台与标签正常可见。
- 清理：大厅曾被历史测试房塞满到 `16` 个上限，本轮先归档一批闲置 `perfrogue_*`、`pwperf_*`、`rogue*`、`polishshotedge` 等残留测试房，再完成新一轮回归。
- 当前服务监听：`http://127.0.0.1:8090/`，本轮检查时监听 PID `28208`。
## 2026-07-02 性能剖析与同房手感优化
- 目标：直接针对“卡顿”和“命中手感”做一轮带数据的性能剖析，场景使用 `perf_1782967252000`，1 真人 + 3 AI 同房同屏。
- 结论：
  - 前端原先把 Canvas 渲染限制在 `40fps`，即便绘制成本不高，画面也会明显偏肉。
  - 同房模式下，其他玩家的 `hit` / `boss_hit` 也会触发本机抖屏，抢 Boss 或 AI 连发时体感很像“掉帧”。
  - 渲染热区主要在 `drawPlayers()`，其次是 `drawFish()`；HUD 不是最重，但原先会重复写 DOM。
- 已做优化（`js/RoomClient.js`）：
  - 将前端渲染目标从 `40fps` 提到 `60fps`。
  - 移除远端普通命中和远端 `boss_hit` 对本机的抖屏影响，只保留自己命中和房间级大事件反馈。
  - 缓存本帧 `performance.now()/Date.now()/serverTime`，减少 `drawPlayers()`、`drawFish()`、`drawHitEvents()` 的重复取时。
  - `drawFish()` 增加视口外裁剪；`drawBullets()` 增加视口外裁剪。
  - `updateHud()` 改成缓存节点 + 仅值变更时写入。
  - `updateRewardFeed()` 改成 dirty/expiry 驱动，不再每轮 render 都重建列表。
- 验证：
  - `node --check js/RoomClient.js` 通过。
  - 真页验证：`window.room.renderFrameMs = 16.666...`，前端目标已是 60fps。
  - 假事件验证：远端 `hit` 不再触发本机 `shake`；远端 `boss_hit` 不再触发本机 `shake`；自己强命中仍会触发 `shake`。
  - Playwright console `error = 0`。
- 页内 micro-bench（重载后、4 炮台场景）：
  - `render()` 平均 `0.259ms`，P95 `0.7ms`
  - `drawPlayers()` 平均 `0.415ms`，仍是主要热区
  - `drawFish()` 平均 `0.009ms`
  - `updateHud()` 平均 `0.002ms`
  - `updateRewardFeed()` 平均 `0.005ms`
- 下一步建议：
  - 继续压 `drawPlayers()`，把其他玩家的光效做轻量版。
  - 给 `render_game_to_text()` 增加一个轻量 `perf` 输出，方便以后调鱼量、AI 数量、Boss 特效时直接看数据。
  - 单独再做一轮 Boss 战压测，重点看 `drawHitEvents()` 和 `drawSkinKillSpecial()` 在高事件量下的表现。

## 2026-08-17 长期目标启动：战局节奏与性能可观测

- 新请求：`C:\Users\27323\OneDrive\Desktop\项目\捕鱼 优化性能丰富玩法，你设定一个长期goal`。
- 已设长期目标：持续把 `fishJoy-html5` 打磨成稳定、流畅、可扩展的多人捕鱼体验；性能维持可观测的 60fps 目标，玩法围绕 Boss、鱼潮、肉鸽、任务、皮肤与奖励逐步形成可重复循环，每轮都做真实浏览器回归。
- 本轮玩法增强：右侧“爆分”区升级为“战局节奏”，显示本局首领/鱼潮/宝箱出现次数、活动状态、下一事件倒计时与最近战报。
- 服务端快照新增 `bossEvent`，包含首领启用状态、下次刷新、本局生成数、活动目标数和已击败数；鱼潮/宝箱继续复用已有权威排程字段。
- `render_game_to_text()` 新增 `bossEvent`、`eventPacing` 和 `perf`；性能字段包含目标帧率、实测 FPS、平均/P95/最大渲染耗时与样本数。
- 性能优化：本机炮台继续保留完整皮肤动效；远端/AI 使用轻量身份光环；离线保留座位不再持续绘制动画光效。删除了两组已被后定义覆盖的旧 `updateHud()` / `updateRewardFeed()` 实现。
- DOM 性能：战局节奏区使用签名缓存，只在秒级状态或计数变化时重建 3 个轻量节点。
- 验证通过：`node --check server.js`、`node --check js/RoomClient.js`、`room.html` 内联脚本检查。
- `develop-web-game` Playwright 客户端验证通过：真实开炮、Boss 命中、同房 WS 状态、结算态事件计数、性能输出均正常，console error 为 0。
- 真实页面验证：桌面 `1440x900` 中节奏区与房间/排行无重叠；Boss 出现后正确显示“首领进行中 / x1”；移动端 `390x844` 继续隐藏右侧战报，Canvas 与底部控制区不重叠。
- 自然帧采样：3 炮台场景 `drawPlayers()` 平均约 `0.288ms`，P95 `0.7ms`；该采样用于后续同环境回归，不与不同机器/场景数据直接横比。
- 截图：`C:\tmp\fishjoy-longgoal\desktop-full.png`、`C:\tmp\fishjoy-longgoal\pacing-active.png`、`C:\tmp\fishjoy-longgoal\mobile-full.png`；Canvas 回归位于 `output\pw-longgoal\` 与 `output\pw-longgoal-remote\`。
- 下一步：加入“本局事件纪要/抢到者”并写入结算；随后做 Boss 高事件量压测与自适应特效档位。
