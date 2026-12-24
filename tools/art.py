#!/usr/bin/env python3
"""Paints the scene layers listed in PLATES with the image service (tools/imagegen.sh). Skips files that exist.
   python3 tools/art.py [name ...]      needs OPENAIROUTER_BASE_URL / OPENAIROUTER_API_KEY in the environment"""
import subprocess, sys, os, concurrent.futures as cf
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = os.path.join(root, 'assets/raw')
STYLE = ("Painted in the manner of classical Chinese blue-green mineral-pigment landscape scrolls (qinglü shanshui) fused with modern cinematic game concept art: "
  "luminous mineral colour, crisp fine brush contour, soft atmospheric mist, tiny flecks of gold leaf, strong depth, exquisite detail. Side-scrolling action game background. "
  "No people, no animals, no text, no seal, no signature, no border.")
CUT = ("Isolated on a fully transparent background, clean alpha edges, nothing else in the picture, no ground shadow. ")
P = {}
def bg(n, s): P[n] = ('1536x1024', 'opaque', s + ' ' + STYLE)
def cut(n, size, s): P[n] = (size, 'transparent', s + ' ' + CUT + STYLE)
# far plates: sky + distant mountains; horizon low, bottom third calm mist so nearer layers can sit on it
W = "Wide distant panorama seen straight on at eye level, sky fills the upper 60 percent, layered karst peaks in the middle, the bottom quarter dissolves into plain soft mist. "
bg('far_spring', W + "Early spring dawn: rose and apricot sky, a huge pale sun disc behind thin cloud bands, malachite green and azurite peaks, tiny distant pagodas, whole valleys of blossoming peach like pink clouds.")
bg('far_summer', W + "Midsummer night: deep teal and emerald sky, an enormous luminous full moon low in the sky, stylised curling clouds with silver edges, tall jade peaks with thin waterfalls glowing in moonlight.")
bg('far_autumn', W + "Late autumn sunset: blazing vermilion, persimmon and gold sky, huge red sun, long curling gold-edged cloud bands, mountains covered in crimson maple, purple shadows.")
bg('far_winter', W + "Deep winter night: ultramarine and indigo sky, large cold white moon with a halo, snow covered peaks with pale blue light, a few stars, silver clouds, distant temple roofs under snow.")
# mid strips: transparent above
M = "A long horizontal strip of scenery for a parallax middle layer, running edge to edge across the full width, sitting in the lower half of the picture, everything above it transparent, the bottom edge fading into mist. "
cut('mid_spring', '1536x1024', M + "A grove of blossoming peach trees on blue-green rocks with a small vermilion pavilion among them, pink petals, soft mist between the trunks.")
cut('mid_summer', '1536x1024', M + "A lotus lake shore at night: tall willows with hanging branches, giant lotus leaves and glowing pink lotus flowers, a waterside pavilion with lit paper lanterns, deep teal and jade.")
cut('mid_autumn', '1536x1024', M + "Rows of crimson and orange maples with a stepped temple hall with golden roof tiles and a stone pagoda between them, warm backlight.")
cut('mid_winter', '1536x1024', M + "Snow-laden pines and bare plum trees with a few red blossoms, a temple bell tower roof under thick snow, pale blue night light. No moon, no sky.")
# trees standing near the path
T = "A single full tree, whole trunk down to the root visible, trunk leaning slightly, side view, elegant twisted silhouette, backlit with a glowing rim. "
cut('tree_spring', '1024x1536', T + "An old peach tree in full pink and white blossom, dark trunk.")
cut('tree_summer', '1024x1536', T + "An old weeping willow with long hanging jade green branches, dark trunk, cool night light. Only the tree: no moon, no sky, no clouds.")
cut('tree_autumn', '1024x1536', T + "An old maple with dense blazing vermilion and gold leaves, dark trunk.")
cut('tree_winter', '1024x1536', T + "An old bare plum tree covered with snow with a few vivid red blossoms, dark trunk, cold moonlight.")
# architecture on or beside the path
A = "Side-on front elevation view, flat orthographic like a stage set, dark lacquer wood and warm lit paper windows. "
cut('gate', '1024x1024', A + "A tall ornate Chinese memorial archway (paifang) with two pillars, upturned tiled roofs, hanging tassels; the opening between the pillars is empty and transparent.")
cut('pavilion', '1024x1024', A + "An open six-corner Chinese waterside pavilion with upturned roof, thin pillars, hanging lanterns, transparent between the pillars.")
cut('hall', '1536x1024', A + "A long two-storey Chinese wooden theatre corridor building at night with rows of glowing red lanterns and lattice windows, upturned eaves, transparent sky.")
cut('stage', '1536x1024', A + "A magnificent traditional Chinese opera stage pavilion (xitai): huge curved roof with golden tiles and carved beams, red silk curtains tied to both sides, a painted back screen glowing softly in the middle, rows of red lanterns under the eaves, wide empty stage floor at the very bottom.")
# foreground framing
F = "Out-of-focus dark foreground framing element for the edge of a film frame, seen very close, darker than its surroundings. "
cut('fore_spring', '1536x1024', F + "A drooping peach branch with large pink blossoms entering from the upper left corner and reaching two thirds across the top.")
cut('fore_summer', '1536x1024', F + "Large lotus leaves and two pink lotus buds on tall stems rising from the bottom edge, the upper half empty.")
cut('fore_autumn', '1536x1024', F + "A maple branch with red leaves entering from the upper right corner and reaching two thirds across the top.")
cut('fore_winter', '1536x1024', F + "A snow covered pine branch entering from the upper left corner and reaching two thirds across the top.")
# ground: the causeway seen exactly side-on
G = "A perfectly straight horizontal side-on strip of a raised causeway, orthographic side elevation, running edge to edge across the full width, its flat top edge exactly horizontal in the middle of the picture, about one fifth of the picture tall, transparent above and transparent below, dark overall with a lighter top edge. "
cut('ground_stone', '1536x1024', G + "Built of old carved dark stone blocks with cloud pattern reliefs, moss and small ferns hanging over the edge.")
cut('ground_wood', '1536x1024', G + "Built of dark lacquered wooden bridge planks and beams with vermilion posts below and gilded metal fittings.")
# second dream: the Kun and the Peng
bg('far_cloudsea', W + "High above the world at night: an endless sea of rolling silver-blue clouds, ultramarine sky, a gigantic pale moon touching the cloud horizon, a bright river of stars, a few azurite mountain tips piercing the clouds like islands.")
bg('far_dawn', W + "High above the world at sunrise: an endless sea of rolling clouds lit gold and coral from below, huge blazing white-gold sun on the cloud horizon, turquoise upper sky, long curling gold-edged cloud bands.")
cut('kun', '1536x1024', "A colossal mythical whale-fish, the Kun of Zhuangzi, exact side view facing right, body stretching across the full width, its long back almost flat and horizontal like a mountain ridge with tiny pines, rocks and a small pagoda growing on it, scales like layered azurite and malachite mountains edged in gold, flowing silk-like fins and tail, a calm small golden eye.")
cut('peng', '1536x1024', "A colossal mythical bird, the Peng of Zhuangzi, seen from the side in gliding flight facing right, immense wings spread upward, feathers like layered azurite, vermilion and gold clouds, trailing long silk-like tail feathers.")
cut('cloud_a', '1536x1024', M + "Rolling stylised Chinese cloud bank with curling spirals, silver blue with fine gold edges, only clouds.")
# third dream: blank paper
bg('far_paper', "Wide distant panorama of an almost blank sheet of old xuan paper: the faintest pale grey ink-wash mountains far away in the lower middle, one pale empty circle of a sun, vast empty warm white paper, visible paper fibre, extremely minimal, monochrome ink only, no colour, no gold.")
cut('mid_paper', '1536x1024', M + "Loose dry-brush black ink sketch of bare leaning trees and a small thatched study hut with a round window, monochrome ink only, unfinished edges dissolving to nothing, no colour, no gold.")
cut('ground_kun', '1536x1024', G.replace('a raised causeway', 'the long flat back of a colossal mythical fish') + "Rows of huge overlapping azurite and malachite scales, each edged in fine gold, with thin moss and tiny flowers growing along the top edge.")
# the cook's dream: a mulberry forest, then a hall so large that nobody sees what it is
B = "Everything built of colossal weathered ivory-white stone and dark ink-teal jade, joints drawn as hair-thin old gold lines; quiet, sacred, immense, purely architectural. "
bg('far_grove', W + B + "Dusk over an ancient mulberry forest: pale jade and old-gold sky, a huge low veiled sun, far away a row of colossal curved ivory stone arches as large as mountains stands half buried in the forest, evenly spaced, azurite and malachite hills between them.")
bg('far_ribs', B + "Inside an immense nave seen straight on at eye level: evenly spaced colossal curved ivory stone arches rise from both sides and meet high above along one long central ridge, between the arches deep ink-teal darkness, shafts of pale gold light falling through the openings, far small hanging stone chimes, the bottom quarter dissolves into dark mist.")
bg('far_void', B + "The same immense nave seen straight on, but flooded with light: luminous empty warm white space, the evenly spaced arches only as the faintest pale ivory shapes with hair-thin gold joints, nothing else, extremely minimal, the bottom quarter plain white mist.")
cut('mid_grove', '1536x1024', M + "Old mulberry trees with broad dark jade leaves turning gold, long white silk threads hanging and drifting between the branches, low curved ivory stones half buried among the roots, a few small hanging stone chimes.")
cut('mid_ribs', '1536x1024', "A long horizontal colonnade for a parallax middle layer, running edge to edge across the full width: evenly spaced tall curved ivory stone arches leaning the same way like a row of ship frames, hair-thin gold joints, dark hanging stone chimes on long cords between them, fully transparent between the arches, the feet fading into mist. " + B)
cut('tree_sang', '1024x1536', T + "An old mulberry tree with a thick gnarled dark trunk, broad jade green leaves turning old gold, long white silk threads trailing from the branches.")
cut('arch', '1024x1536', "One single colossal curved ivory-white stone half arch, side-on, rising from the bottom left corner and bending over toward the upper right corner, weathered like old jade, hair-thin gold veins at its joints, a little moss at the foot, two dark stone chimes hanging from it on long cords. " + B)
cut('ground_bone', '1536x1024', G.replace('a raised causeway', 'an ancient causeway') + "Built of huge interlocking pale ivory stone blocks shaped like a long spine of saddle stones, each joined to the next by one hair-thin gold line, dark ink-teal jade stone beneath, moss and tiny white flowers along the top edge.")
cut('knives', '1536x1024', "A very long low rack of dark lacquered wood standing on the ground, exactly frontal view, holding thirteen antique Chinese kitchen cleavers hanging upright side by side: at the far left an enormous thick heavy rusted chipped one, each next one smaller, thinner, cleaner and lighter, the last at the right only a hair-thin line of steel, and after it one empty notch. ")
P['room'] = ('1536x1024', 'opaque', "Interior of a quiet ancient Chinese scholar's study at dawn, seen straight on: a middle-aged scholar in plain robes asleep, head resting on folded arms on a low writing desk with bamboo scrolls and an ink stone, face hidden; a large round moon window behind the desk open to a pale garden, thin curtain, an empty wooden sword rack on the wall. Soft warm morning light, very calm, painted like a fine classical Chinese silk painting with modern cinematic light. No text, no seal, no signature, no border.")
def run(n):
    out = os.path.join(raw, n + '.png')
    if os.path.exists(out): return n + ' kept'
    size, back, prompt = P[n]
    env = dict(os.environ, BG=back, QUALITY=os.environ.get('QUALITY', 'high'))
    for k in range(3):
        r = subprocess.run([os.path.join(root, 'tools/imagegen.sh'), 'gen', out, size, prompt], env=env, capture_output=True, text=True)
        if os.path.exists(out): return n + ' ok'
    return n + ' FAILED ' + (r.stderr + r.stdout)[-300:]
names = sys.argv[1:] or list(P)
with cf.ThreadPoolExecutor(6) as ex:
    for f in cf.as_completed([ex.submit(run, n) for n in names]): print(f.result(), flush=True)
