# 隐几先生 · 敲盆两帧

2026-12-26　使用内置 image_gen 编辑原画。采用第二次修订的[透明双帧原稿](yin-v2.png)，图像大小为 1774 × 887。源绘朝右，序幕和庭院里朝左。两帧都以瓦盆为定位点，左格抬手，右格落棍。

近侧的手臂搭在矮几上，腕部放松下垂。远侧的袖子顺着肩肘往前，虎口和拇指夹住竹棍。两帧切换时仅绘制当前帧，避免出现两只持棍的手。每轮在 0、0.46、0.92 秒落棍，两轻一重，间隔 4.6 秒进入下一轮。

## 重打图集

`tools/drawings.mjs` 与 `tools/clarity/pack.mjs` 直接引用本页的 PNG。其他素材仍取自原来的源绘目录。详见[画单交接](../画单交接.md)和[高清画面接入](../高清画面接入.md)。运行游戏无需安装图集打包器。

```sh
node tools/drawings.mjs <源绘目录>
node tools/drawings.mjs <源绘目录> --hd
node tools/clarity/pack.mjs <源绘目录>
node --test tests/drawings.test.mjs tests/detail.test.mjs
```

## 生成记录

第一步以原画单中的 `yin.png` 为参照，分开前后两只衣袖。

```text
Precise anatomy correction to an existing transparent 2D game sprite sheet. Edit the attached artwork in place. Preserve TWO side-by-side frames in one horizontal transparent 2:1 PNG, matching the original 1774 by 887 layout. Both figures still face the viewer's RIGHT. Preserve the exact same man, closed eyes, hairpin, leaf, face, expression, seated pose, robe outline, hem and terracotta basin, same placement, scale and lighting, same clean and fine Chinese gongbi watercolor linework. No changes except the arms, sleeve folds, hands and their grip.
Fix the anatomical mistake: both arms currently appear to spring from a single sleeve. Each man has only TWO arms, distinctly traceable to opposite shoulders. His near arm on image left rests back on an unseen low table: ONE flowing near sleeve descends from the near shoulder towards the image LEFT elbow, one wrist draped through its cuff with a naturally relaxed elegant hand hanging down. The hand has four slightly tapered, softly bent fingers at subtly different lengths and a shorter opposable thumb tucked in on its correct side. His OTHER, far arm reaches forward FROM THE FAR SHOULDER on image RIGHT of his chest. Make the white overlapping lapels continue clearly down the center of his torso to his belt. Keep the near upper arm separate from the stick-arm with these lapels. The stick-holding wrist must emerge from its own smaller far-side cuff on the RIGHT of the lapel, NOT from an offshoot of the hanging sleeve. Show one slender anatomically correct hand loosely but securely gripping the thin wooden beater with thumb opposing the curled fingers, no floating rod. Natural, unforced wrist. Show the shaft exiting the grip aimed at the bowl. Frame 1 raised, tip hovering slightly above the rim; frame 2 lowered, tip touching the rim, same grip throughout. Do not shift head, bowl, or either seated silhouette between frames. Both hanging hands identical. No extra limbs, no detached or double wrists, no extra fingers, no claw hands, no furniture, no background, no text, no grid, no shadows outside sprites. Preserve genuine alpha.
```

第二步以上一步的结果为参照，调整握法、袖口位置和垂手方向。

```text
Localized correction to the hands and sleeves ONLY of the same original Chinese watercolor game sprite on a transparent sheet. Keep exactly TWO already-present full-body images side by side, facing screen RIGHT, same framing and same size as reference. Same closed-eyed man twice, same exact chin, beard, face, leaf, hair, torso, seated posture, belt, legs, hem, clay bowl shape and position. High fidelity white silk and pale celadon trim. The two people are two frames of ONE motion. The only change BETWEEN frames should be the tapping motion.

Important anatomical redraw for BOTH figures: give him two different correctly oriented hands, one left and one right. REDRAW the awkward hanging hand on the viewer's LEFT of each figure. Its visible back is the back of his RIGHT hand; the thumb is on the side towards his BELT. Relax the wrist and turn it slightly inward, four separate softly bent fingers forming a loose natural cascade curving toward his lap, thumb shorter and partially tucked, realistic anatomy. Make this hanging hand different from the input, no rigid splayed fingers. Its elbow still rests on a low support hidden under the same broad draped sleeve.
The beater arm is his LEFT arm on the FAR side of his body, the RIGHT of each picture. Correct the inverted grip and absurd tiny isolated round cuff sticking out of the belt: move the whole cuff AWAY from the center of his chest to the right side of the torso. Give him a visible, continuous, roomy sleeve which runs visibly from his far shoulder, goes down the far OUTER RIGHT outline of the torso to a bent elbow beside the bowl, and folds forward with the forearm OVER the bowl. Correct foreshortening. The tapping hand is out to the right clear of the body silhouette, above the center of the bowl. We see its THUMB AND PALM SIDE, NOT THE BACK OF THIS HAND. The thumb crosses the grip toward the index finger, other fingers gently wrap around a single narrow bamboo striker, a short wooden tail visible behind the fist. The man's chest and belt remain uninterrupted. Left frame beater raised a little above bowl; right frame touching bowl rim. No more than two arms per figure. Do not invent background objects, lettering, borders, logos or a table. Keep perfectly transparent background, clean edges.
```
