# 《间蝶 · 归鞘》交接给 Antigravity

> 历史交接记录。2026-12-26 起由 Codex 接回美术和合并。请以[逐关打磨](逐关打磨.md)、[最新画单](剧情/画单.md)和[高清画面接入](高清画面接入.md)为准。

更新于 2026-12-25。仓库 [xemaya/guiqiao](https://github.com/xemaya/guiqiao)。这是本轮交接快照，开工前先刷新远端引用。

## 先做哪一步

**接手第一关「濠梁苇岸 / 四时坊」的美术。战斗已交付，第一关新增的 8 组图已核对，尚未出新稿。** Claude Code 负责敌人行为、关卡、谜题、剧情对白和本地试玩版接入。你接手玩家战斗、美术和后续过场。过场排最后。第一关是否已通过用户试玩，交接时还没有确认。

1. 先看交接包里的 `画单交付/第一关·换画核对.html`。默认打开断戈卫，点「白 · 横戈」「红 · 直刺」来回比较。这里展示旧图集原帧，程序绘制的甲片、靠旗、伞等效果没有叠加。另打开 `参考/正样本·蝶·半寸.png` 对齐人物质感。
2. 读 [Claude 最新画单](https://github.com/xemaya/guiqiao/blob/e29ebff/docs/剧情/画单.md#L5-L30)、[动作尺寸与锚点](https://github.com/xemaya/guiqiao/blob/e29ebff/docs/敌人/序幕与第一章.md#L83-L176) 和 [逐关打磨](https://github.com/xemaya/guiqiao/blob/e29ebff/docs/逐关打磨.md)。旧分支 `drawing-lists` 停在第一批。若进度总表与专项画单冲突，先查更新日期和实际代码。
3. Claude 的制作顺序从朱漆柱开始。**上一轮我建议先拿断戈卫做人物风格验证，用户尚未选定这个顺序。** 他是站了一百年还在等换班的守卫。第一张可以画朝右、全身、无背景、完整胸甲、拄断戈的站姿。先让用户看一张，再展开动作和分件。别一次出整批。若关卡仍在改，按双方确认的节奏先定远景或守柱首领定妆。
4. 核实 Claude 的运行分支是否已推。交接时远端只有文档，仓库里的四梦原型不能代表他手里的七章试玩版。可以先独立验图，实际接线、关卡时长和冲突等拿到该版再测。

## 版本与入口

| 分支 | 交接时的内容基线 | 用途 |
| --- | --- | --- |
| `main` | `c7805b5` | 四梦原型与七章设定。下列三条功能分支均从这里分出，均未合入 main |
| `codex/guiqiao-drawing-assets` | `5b54ab2` | 新画从这里接。两张图集、共 56 个独立零件、庭院与树洞。[画单交接](https://github.com/xemaya/guiqiao/blob/5b54ab2/docs/画单交接.md) |
| `codex/guiqiao-prologue-art` | `95c41b8` | 濠梁苇岸分层与交互道具。[场景接入](https://github.com/xemaya/guiqiao/blob/95c41b8/docs/濠梁苇岸场景接入.md) |
| `codex/guiqiao-combat-core` | `499073e` | 单刀、气、破刃、断柱、化蝶。[玩家战斗规则与接入](https://github.com/xemaya/guiqiao/blob/499073e/docs/玩家战斗规则与接入.md) |
| `claude/story-and-foes` | `e29ebff` | 七章剧情、敌人设计与第一关补画单。相对 main 的更新全在 docs 下 |

旧的 `codex/guiqiao-combat` 有双刀实验，已经放弃。新工作建议另开分支，避免碰到本机已有工作树。从已有仓库根目录执行下列命令，目录名或分支名已占用时换一个新名字。

```sh
git fetch origin --no-tags
git status -sb
git worktree list
git log -1 --oneline origin/claude/story-and-foes
git show origin/claude/story-and-foes:docs/剧情/画单.md
git show origin/claude/story-and-foes:docs/敌人/序幕与第一章.md
git worktree add -b antigravity/guiqiao-ch1-art ../guiqiao-ch1-art origin/codex/guiqiao-drawing-assets
cd ../guiqiao-ch1-art
npm ci
node tools/drawing-room/build.mjs
node --test tests/drawings.test.mjs
```

打开 `.shots/drawing-room.html` 可拖动、翻面、查锚点。验图、试打都用支持 WebGL 2 的浏览器。若从别的设备接手，先克隆仓库。交接包里的成品预览可直接离线打开。

## 第一关待画清单

前六组按 Claude 专项文档排序。每一组可能包含多个动作和独立部件。表里的受击尺寸是半宽 × 全高，路人和柱子的尺寸是整幅宽 × 高，单位均为世界单位。

| 项目 | 现用素材 | 交付要点 |
| --- | --- | --- |
| 朱漆柱 | `ding / pier` | 98 × 800。剥漆处露白石，完好、断茬上下截，半裂可选。中段可拼接，六柱共骨架。金缝离地 82、长 170，另由程序画 |
| 雷公 `lei` | `foes / brute.*` | 46 × 238，倍率 1.12。长柄槌，背鼓圆心高约 200、半径 96。鼓框、外皮、内皮、破空框分层。八颗铜钉可逐颗点亮 |
| 断戈卫 `ge` | `ding / ward.*` | 44 × 236，倍率 1.16。斗笠盔、断戈、左右独立胸甲组合四态。白横扫和红直刺目前共用 `ward.sweep`，分开画出蓄势和出手。跪姿胸缝高 86。红白对应哪一侧甲片需与实现核对 |
| 青衣蝉侍 `chan` | `foes / fan.*` | 24 × 172。过膝水袖，翼根高 138，透明翼长约 150。完整与裂壳可辨，脱下的空衣、短袖独立 |
| 铜面武生 `wu` | `foes / spear.*` | 30 × 192，倍率 1.16。铜面、平枪、四面靠旗。旗根高 118、杆长 128。能逐面掉落和掷出，失衡时露背要清楚 |
| 伶人 · 宴春秋 | `boss / actor.veil → strike` | 新增缠袖的平端起手、拉直出手和丑相踉跄站姿。绕身两圈的水袖要能单独表现 |
| 卖花人 | `foes / fan.sleep` | `people / flower.stand`，约 100 × 170。春街 x=2090，扁竹篮离地约 75，几枝桃花。移除程序占位花篮 |
| 撑伞看客 | 同一睡姿翻面 | `people / rain.stand0`、`rain.stand1`，各约 145 × 220。夏榭 x=7395、7520。一红一青，每人只有一把撑开的伞，避免旧收伞和临时伞重叠 |

路人都朝右绘制，灯脸熄灭，冷淡于可攻击的灯人。三个路人各一帧，轻摆由程序做。折柳花旦列为后补。敌人表中的借用帧名和像素坐标供参照，新动作的正式键名要与 Claude 对齐，尤其是共用旧帧的横扫与直刺。

## 美术定调与交付

- 东方幻想水墨。大块干净的墨色、有限主色、轮廓先读清，再把精细用笔留给面具、手、兵器等焦点。服装完整，别把飞白画成破布。远山分大层，芦苇合成浪，少碎花、亮点、杂色。保留横移视差、水面反射和归鞘瞬间的反馈。
- 人物与场景分开审，成品按图层、零件拼装。用户选定的蝶是女性，全程戴面具。红绦在腰外兜住木鞘，检查剑鞘遮挡、虎口、握柄和刀尖。其他人参考用笔与质感，保留自己的剪影和配色。蝶的游戏图集另有讨论，动 `hero` 前先核实并行改动。
- 庖丁是手艺人，有大夫问诊的气质。静态持普通玉尺，出招才悬丝，避开锯形轮廓。试打里的旧菜刀仍是占位。宵烛参与探索解谜，战斗时退到远处。剧情遵循[七章设定](https://github.com/xemaya/guiqiao/blob/c7805b5/docs/七章世界观与剧情设定.md)，旧视频和旧台词暂不沿用。
- `src/cast.json` 中 `r` 为图集矩形，`o` 脚底，`h` 头，`t` 刃尖或动作点。后三者为单帧左上角起算的源像素，向右、向下为正。世界坐标从脚底向上为正。画朝右，朝左由程序翻转。新 `people` 帧每世界单位 2 像素，`s=0.5`。旧图倍率不统一，换画后重新量锚点，保留原受击框和时点。
- 已有打包器 `tools/drawings.mjs` 会重写 `people`、`valley` 和部分场景。先留存原稿，更新打包清单再运行。原稿在交接包的源稿 ZIP 中。确保 Node 可解析 `sharp@0.34.5`，运行 `node tools/drawings.mjs <解压后的源绘目录>`。普通验图无需重打包。保留原图集键顺序，检查新图集注册、着色器受光和预览打包。
- Claude 记录已在本地接入濠梁苇岸、隐几、琴师、宵烛、断弦、断桥、碎冰和两种灯。第二章已有剑侍与内身、司炉、玉骸五件、金池、树洞，待换入。支离疏、玉人、日晷和光桥等见逐关表。上述接入状态还需对照他的运行代码确认。

## 玩家战斗交接

核心法则是「穿过去的路就是刀痕，归鞘那一声响，路上的东西才断。」一把武器，轻量 HP、气和归鞘成长。保留简洁操作。参数读 `src/combat/tuning.js`。

- J 四连压破刃，S + J 蓄力收伤害。白横星用 J 格，空心圈用 J 返，红招迎着 K 穿。初始 100 气，普通 K 耗 25，迎红成功退还。L 归鞘。敌人侧判蓄满调用 `isChargedStrike(a)`，避免把落斩和返箭算作蓄满。
- 真柱缝调用 `g.combat.armPillar(index, gap)`，玩家手动收鞘才记一次，每柱归鞘伤害 +5%，上限 +30%。承重缝设 `bearing=true`，化蝶不能代断。正式章节重击由支离疏授艺，化蝶第五章解锁。试打提前开放。
- U 满槽一键自动「两轻一重」。两轻各 0.13 秒，沿同一条直线贴地往返，定势分别 0.45、0.28 秒。按蝶脚底上方 82 出刀，极矮或悬空目标只调刀气。庖丁试打单程约 781，收刀仍检查安全位置。避免跳起、落下、交叉 X、匀细直线和全程慢动作。
- 展翼、宽幅重穿、倒影、屏息、宣纸破墨保留。按 U 算第 0 帧，60 fps 下第 129–133 帧静止，第 134 帧合鞘结算，第 162 帧交还控制。最近修了多敌换姿残影和刀尾漏判。若换主角图，重点看 `run0 / run4 / skid / glide / land / sh1` 和握剑高度，收招后确认散蝶无黑块。

## 验证与交付边界

| 所在分支 | 运行命令 | 检查结果 |
| --- | --- | --- |
| 美术 | `node tools/drawing-room/build.mjs`、`node --test tests/drawings.test.mjs` | 画册与 8 项专项测试 |
| 序幕 | `node tools/haoliang/build.mjs`、`node --test tests/haoliang.test.mjs` | `.shots/haoliang.html`，5 项专项测试 |
| 战斗 | `node tools/combat/build.mjs`、`node tools/combat/build.mjs --butterfly` | `.shots/combat.html`、`.shots/butterfly.html`。U 发动，R 重试，1–6 切场 |
| 各工作树 | `npm test`、`npm run build` | 先装依赖。最近战斗分支 112 项通过，三条功能分支加 Claude 文档的临时合测 125 项通过 |

临时合测没有合入 main，也没有覆盖 Claude 未推送的七章代码。Claude 提前试合时记录四个旧首领、`flow.js`、`tools/build.mjs`、`tools/headless.mjs` 可能冲突。拿到最新代码后再判定，注意保留剧情、阶段保护和唯一结算入口。重新量已实现敌人的用时，旧无耗气数据不可沿用。新图回交时附原图、可单独预览的图集、动作和锚点对照、验证结果与分支提交号，写清哪些仅为样稿、哪些已接入。
