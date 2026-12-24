#!/usr/bin/env python3
"""Paints the character pose sheets listed in SHEETS with the image service (tools/imagegen.sh), each from a design picture.
   python3 tools/chars.py [name ...]    skips sheets that exist; needs OPENAIROUTER_BASE_URL / OPENAIROUTER_API_KEY"""
import subprocess, sys, os, concurrent.futures as cf
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); raw = os.path.join(root, 'assets/raw/char')
def sheet(who, cols, rows, poses, extra=''):
    n = len(poses)
    return (f"Game sprite pose sheet of exactly the same character as in the reference picture: {who} "
      f"{n} full-body action poses arranged in a clean grid of {cols} columns and {rows} rows, read left to right, top to bottom. Every figure is drawn at the same scale, always seen from the side facing RIGHT, "
      "whole body, hair, cloth and complete weapon visible, each well inside its own cell with wide empty gaps between the figures so nothing touches or overlaps a neighbour or the picture edge. "
      "Costume, colours, mask and proportions stay identical in every pose. Dynamic, exaggerated, weighty action animation key poses with a strong clear silhouette and a clear line of action. "
      + ' '.join(f"Pose {i + 1}: {p}." for i, p in enumerate(poses)) + ' ' + extra +
      " Same painting style as the reference: fine confident ink contour, rich painterly shading, mineral pigments, tiny touches of gold. No motion trails, no slash effects, no glow, no ground, no shadow, no text, no numbers, no grid lines. Fully transparent background.")
DIE = ("a slender adult woman assassin with a smooth moon-white full face mask with a thin gold crack, long ink-black high ponytail tied with a cinnabar cord, midnight-indigo battle robe with gold trim and azurite-blue lining, translucent lilac butterfly-wing gauze sleeves, cinnabar silk sash with two long trailing ends, white wrapped shins, dark soft boots, "
       "a long slender straight sword in her right hand and its black lacquer scabbard with gold fittings worn at her left hip under the sash.")
SHEETS = {
  'die_ground': ('d1.png', '1536x1024', sheet(DIE, 3, 2, [
    'calm ready stance, knees slightly bent, sword held low behind her pointing back and down, free hand loosely forward, sash hanging and drifting back',
    'wind-up: weight on the back foot, torso coiled, sword raised high behind her head ready to cut',
    'just after a fast diagonal downward cut: deep forward lunge on the right leg, sword arm fully extended forward and low, sword pointing forward and down, hair and sash whipping behind',
    'just after a rising backhand cut: lunge, torso upright and open, sword arm swept up and forward, sword pointing up and forward',
    'middle of a full spinning horizontal cut: low wide stance, body twisting, sword stretched out horizontally to the right, sleeves, robe and sash flaring out in a circle around her',
    'heavy finishing blow: very deep low lunge, both hands on the hilt, sword brought down to the ground in front of her, back and hair flung up behind'])),
  'die_air': ('d1.png', '1536x1024', sheet(DIE, 3, 2, [
    'leaping upward: body stretched, one knee raised, sword trailing below behind her, robe and sash streaming downward',
    'floating weightless at the top of a jump: legs gently folded beneath her, arms and wing sleeves spread open like a butterfly, sword held out lightly to the front, hair and sash floating upward',
    'falling: legs trailing up behind, sleeves and robe billowing upward, sword held out to the side, looking down',
    'tight tucked somersault: knees to chest, head down, curled into a ball, sword along the body, hair and sash wrapping in a circle',
    'airborne slash: body arched forward in mid-air, both legs bent behind, sword arm swung down fully extended to the front, sword pointing forward and down',
    'diving straight down: body vertical, both hands gripping the hilt, sword pointing straight down below her feet, knees pulled up, hair, robe and sash streaming straight up'])),
  'die_cut': ('d1.png', '1536x1024', sheet(DIE, 3, 2, [
    'flying dash thrust: whole body stretched perfectly horizontal like an arrow in flight, sword arm straight ahead, sword horizontal pointing right, legs together straight behind, hair, robe and sash streaming flat behind her',
    'landing glide after a dash: low on one bent knee, other leg stretched far behind, sword arm swept back, head low looking ahead',
    'sheathing the sword: half kneeling, head bowed, scabbard held horizontally at her hip in the left hand, right hand sliding the blade into the scabbard, blade three quarters in, utterly calm',
    'sword fully sheathed: half kneeling, head bowed, right hand on the hilt pressed home at the hip, no bare blade visible, hair and sash settling',
    'rising launcher cut: springing up from a crouch, body stretched tall on her toes, sword swung straight up overhead, robe spiralling',
    'struck by a blow: body bent backward, head thrown back, arms flung forward, one foot off the ground'])),
  'die_run': ('d1.png', '1536x1024', sheet(DIE, 4, 2, [
    'right foot striking the ground far ahead, left leg stretched behind', 'weight sinking onto the bent right leg, left foot lifted behind', 'right leg pushing straight under the body, left knee passing forward', 'both feet off the ground, left knee high in front, right leg stretched behind',
    'left foot striking the ground far ahead, right leg stretched behind', 'weight sinking onto the bent left leg, right foot lifted behind', 'left leg pushing straight under the body, right knee passing forward', 'both feet off the ground, right knee high in front, left leg stretched behind'],
    'Together the eight poses form one smooth looping cycle of a very fast low assassin run (ninja run): torso leaning strongly forward, sword arm stretched straight back behind her with the sword pointing backward, head level and steady, hair and sash streaming back horizontally.')),
}
SHEETS['die_more'] = ('d1.png,die_air.png', '1536x1024', sheet(DIE, 3, 2, [
    'landing from a height: deep crouch, one hand touching the ground, sword held out behind, robe and sash still floating up',
    'skidding to a stop: leaning far back, front leg braced straight ahead, sword arm trailing behind',
    'airborne rising backhand cut: in mid-air, legs trailing, back arched, sword arm swept up and forward, sword pointing up and forward',
    'airborne spinning cut: horizontal in mid-air, body twisting like a drill, sword stretched far out to the front, robe, sleeves and sash whirling in a circle',
    'defeated: sunk on both knees, sword fallen from her hand onto the ground, head and shoulders hanging, hair over the mask',
    'deflecting: upright side stance, sword held vertically in front of her face with both hands to turn a blow aside']))
SHEETS['die_drink'] = ('d1.png,die_ground.png', '1536x1024', sheet(DIE, 3, 1, [
    'standing with a light step forward, the sword held reversed in her right hand flat along the back of her arm, left hand raising a small round blue-green porcelain bottle to her chin and nudging the lower edge of the mask up by a finger, the face stays completely hidden',
    'drinking: back arched, head thrown far back, left arm raised high and tipping the small round porcelain bottle over her mouth, the lilac wing sleeve falls across and hides the lower face, mask still on, sword reversed behind her in the right hand, ponytail hanging straight down behind, sash swinging',
    'after the last drop: the left arm flung out behind her letting the empty little bottle fly away, mask back in place, chest open, weight already on the front foot, sword swinging forward again in the right hand'],
    'All three figures stand on the same ground line.'))
SELF = ("a slender pale assassin with a smooth moon-white full face mask, two long fine silver antennae, a long black braid tied with cinnabar cord, a huge ragged mantle made of black swallowtail butterfly wings whose inner side glows cyan and violet, dark lacquered lamellar armour with thin gold edges, cinnabar cords round forearms and waist, "
        "a long slender straight sword in the right hand and its black scabbard at the left hip.")
SHEETS['self_a'] = ('d3.png', '1536x1024', sheet(SELF, 3, 2, [
    'calm menacing stance, upright, mantle hanging closed around the body like folded wings, sword low pointing down',
    'very fast low run: torso leaning far forward, sword arm stretched back, mantle streaming behind',
    'wind-up: sword raised high behind the head, mantle opening',
    'huge diagonal downward cut: deep forward lunge, sword arm fully extended forward and low, mantle whipping behind',
    'full spinning horizontal cut: low wide stance, sword stretched out horizontally to the right, mantle flaring in a circle',
    'flying dash thrust: whole body stretched perfectly horizontal like an arrow, sword straight ahead, mantle streaming flat behind']))
SHEETS['self_b'] = ('d3.png', '1536x1024', sheet(SELF, 3, 2, [
    'hovering high in the air: all wings of the mantle spread wide open to full span like an enormous butterfly, legs together, sword held out low, terrible and beautiful',
    'diving straight down: both hands gripping the hilt, sword pointing straight down below the feet, wings streaming up',
    'half kneeling, head bowed, sliding the sword into the scabbard held horizontally at the hip, blade three quarters in',
    'sword fully sheathed, half kneeling, head bowed, hand on the hilt, no bare blade visible',
    'struck by a blow: body bent backward, head thrown back, arms flung forward, wings torn',
    'beaten: sunk on one knee, leaning on the sword planted in the ground, mask cracked, wings drooping']))
STYLE = "The reference picture is ONLY a reference for the painting technique and level of finish; do not draw the woman from it. Invent this new character instead. "
LAMP = "Instead of a head there is a large glowing old paper lantern, pale warm ivory paper with a simple brush-painted sleeping face, dark wooden caps with gold rims at top and bottom and a red tassel hanging below it. "
def foe(who, poses, extra=''): return sheet(who, 4, 2, poses, extra).replace('Game sprite pose sheet of exactly the same character as in the reference picture: ', STYLE + 'Game sprite pose sheet of one single enemy character for a dark Chinese dream action game: ')
SHEETS['spear'] = ('d1.png', '1536x1024', foe("a lean ghostly palace guard. " + LAMP + "He wears layered dark wine-red and black lamellar armour with worn gold trim over a ragged crimson robe, a torn cape, and carries a very long spear with a broad steel leaf blade and a red horsehair tassel.", [
    'asleep on his feet: shoulders slumped, lantern head drooping forward, spear planted upright on the ground as a support', 'advancing in fighting stance, spear levelled horizontally forward at the waist, left leg forward', 'advancing in fighting stance, spear levelled horizontally forward, right leg forward',
    'coiled wind-up for a thrust: weight far back, spear drawn far back, blade beside the front hand', 'full long thrust: deep lunge, both arms extended, spear horizontal reaching as far right as possible', 'leaping in the air, spear raised overhead with both hands, knees up',
    'landing slam: crouched low, spear smashed down on the ground in front', 'struck: body thrown backward, arms open, lantern head jerked back, spear loose'], 'Keep the spear at the same length in all poses.'))
SHEETS['bow'] = ('d1.png', '1536x1024', foe("a tall thin ghostly archer. " + LAMP + "The lantern is narrow and tall. The archer wears a long dark teal and black layered robe with silver cloud embroidery, one shoulder guard of lacquer, a quiver of long red-feathered arrows at the back, and carries a huge ornate gilded recurve bow.", [
    'asleep on the feet: head drooping, bow hanging down in one hand', 'alert walking stance, bow held ready in front, an arrow nocked low', 'alert walking stance, other leg forward, bow held ready in front, an arrow nocked low', 'drawing the bow fully to the right, arrow horizontal, wide powerful stance',
    'just after the release: bow arm still extended to the right, string hand open behind the head, robe blown back', 'bow aimed steeply upward to the sky, fully drawn, body leaning back', 'jumping backwards in the air away from the right, bow in front', 'struck: body thrown backward, bow dropped low, lantern head jerked back']))
SHEETS['fan'] = ('d1.png', '1536x1024', foe("a graceful ghostly court dancer. " + LAMP + "The lantern is small and round with a flower painted on it. She wears a flowing crimson and gold many-layered dance gown, long floating silk ribbons round the arms, and carries one enormous round-spread folding fan as large as her torso with razor sharp steel ribs, painted with peonies.", [
    'asleep standing: head tilted, fan closed and hanging', 'guard stance: the great fan fully open held upright in front of her as a shield', 'gliding forward on tiptoe behind the open fan, ribbons streaming', 'wind-up: body twisted back, open fan drawn far behind her',
    'whirling like a top: arms out, fan stretched out horizontally, gown and ribbons flaring into a circle', 'throwing the open fan forward: arm fully extended to the right, hand empty, no fan in the picture', 'dancing stance without a fan, both empty hands with ribbons raised, waiting', 'struck: body thrown backward, arms open, fan falling']))
SHEETS['brute'] = ('d1.png', '1536x1024', foe("a gigantic hulking ghostly temple guardian general, twice as broad as a man. " + LAMP + "The lantern is big, round and squat like a drum with a fierce painted guardian face. He wears massive black iron and bronze armour with beast-face shoulder guards and belly plate, a tattered dark red skirt of cloth strips, and carries a colossal bronze mace like a temple bell on a thick pole.", [
    'asleep standing: head sunk on the chest, both hands resting on the mace planted head-down', 'heavy march stance, mace over the shoulder, left leg forward', 'heavy march stance, mace over the shoulder, right leg forward', 'huge wind-up: mace raised high overhead with both hands, body arched back',
    'crushing blow: mace slammed onto the ground in front, body bent low', 'side wind-up: body twisted far back, mace drawn back at waist height', 'enormous horizontal sweep: mace swung out to the right at full arm length, skirt flying', 'staggered: sunk on one knee, head drooping, one hand on the ground']))
ACTOR = ("a tall slender Chinese opera spirit performer, a dan role: white painted opera face with crimson eye shadow, a dazzling headdress of pearls, blue kingfisher feather ornaments and two enormously long pheasant tail feathers curving back, a sumptuous black, cinnabar and gold embroidered robe with peonies and phoenixes, layered skirt, and extremely long flowing white silk water sleeves that hide the hands. ")
SHEETS['actor_a'] = ('d1.png', '1536x1024', foe(ACTOR, [
    'composed opening pose: standing tall in profile, one sleeve raised gracefully near the chin, the other trailing on the ground', 'wind-up: body twisted back, both long sleeves swept far behind',
    'sleeve strike: deep elegant lunge, one arm thrust straight out to the right with the white sleeve shooting out horizontally like a spear', 'whirling dance spin: both sleeves stretched out in a great horizontal circle, skirt flaring',
    'soaring leap: high in the air, both sleeves flung upward like wings, knees bent', 'double sleeve slam: bending forward, both sleeves whipped down onto the ground in front']).replace('4 columns', '3 columns'))
SHEETS['actor_b'] = ('d1.png,actor_a.png', '1536x1024', foe("exactly the opera performer of the second reference picture: " + ACTOR, [
    'changing face: one wide sleeve raised to hide the whole face, other arm behind the back', 'holding a long red-tasselled opera spear, spinning it behind the back in a wind-up stance',
    'spear thrust: deep lunge, long opera spear fully extended horizontally to the right', 'exhausted: sunk on one knee, sleeves pooled on the floor, headdress bowed',
    'struck: body bent back, headdress feathers whipping, sleeves flung forward', 'curtain call: a deep graceful final bow with both sleeves folded']).replace('4 columns', '3 columns'))
KITE = "Painted silk and bamboo Chinese festival dragon kite, spectacular and fierce, cinnabar red and gold with azurite scales, visible fine bamboo hoops, side view facing RIGHT, "
END = " Fine confident ink contour, rich painterly shading, mineral pigments, touches of gold, same painting technique as the reference picture but none of its content. Isolated on a fully transparent background, no ground, no shadow, no text."
SHEETS['kite_head'] = ('d1.png', '1536x1024', KITE + "only two heads side by side with a wide gap between them, same scale: on the left the dragon head with closed jaws, on the right the same head roaring with jaws wide open; long whiskers, flowing silk mane, golden horns, blazing eyes; each neck ends in a clean vertical bamboo hoop on its left side." + END)
SHEETS['kite_body'] = ('d1.png', '1536x1024', KITE + "only a perfectly straight horizontal length of its body running edge to edge across the full width of the picture with constant thickness, about one third of the picture tall, no head, no tail, no legs: overlapping painted scales, a row of golden dorsal fins on top, pale ribbed belly along the bottom, evenly spaced bamboo hoops with small gold bells; the left and right ends match so that it tiles." + END)
SHEETS['kite_tail'] = ('d1.png', '1536x1024', KITE + "only two separate parts with a wide gap between them: above, the tapering tail end of the body with a clean vertical hoop at its RIGHT side, ending on the left in a fan of long streaming silk ribbons; below, one clawed dragon foreleg with golden claws reaching to the right." + END)
SHEETS['wings'] = ('d1.png', '1536x1024', "Using the translucent lilac butterfly-wing sleeves of the reference only as a guide for the style of ornament, paint ONLY butterfly wings, no person, no body, no antennae: a pair of large magical butterfly wings made of thin glowing azure and pale cyan gauze with fine gold veins, white pearl spots near the rims and long swallowtail ends, seen from the side in three-quarter view as they would grow out of the back of somebody who faces RIGHT, so the near wing is large and the far wing shows partly behind it, both sweeping back to the LEFT from one shared root point. Four separate stages of one slow wing beat in a clean grid of 2 columns and 2 rows, same size, wide empty gaps between them: 1 both wings raised high and wide open; 2 both wings half lowered, spread out straight behind; 3 both wings swept down; 4 both wings folded back, long and streamlined like a swallow at full speed. Delicate, elegant, luminous, fine ink contour, mineral pigments, tiny touches of gold. No glow halo around them, no text, no shadow. Fully transparent background.")
SHEETS['sleeve'] = ('actor_a.png', '1536x1024', "Take only the long white translucent water sleeve of the opera singer in the reference, nobody and no body in the picture. Paint two separate horizontal parts, one above the other with a wide gap between them. Above: one long perfectly straight horizontal length of this white silk sleeve stretched tight from the LEFT picture edge to the RIGHT picture edge, constant height along the whole width, soft long folds running along it, embroidered with golden line peonies at even spacing, gently wavy golden hems above and below; the left and right ends must match so the strip can be repeated side by side without a visible seam. Below: the free END of the same sleeve, coming in from the LEFT picture edge with the same height and folds and finishing on the right in a fluttering, curling, split silk tip. Same painting style as the reference: fine confident ink contour, rich painterly shading, mineral pigments, touches of gold. No person, no hands, no text, no shadow, no glow. Fully transparent background.")
if __name__ == '__main__':
    names = sys.argv[1:] or list(SHEETS)
    def run(n):
        ref, size, p = SHEETS[n]; out = os.path.join(raw, n + '.png')
        if os.path.exists(out): return n + ' exists'
        r = subprocess.run(['zsh', os.path.join(root, 'tools/imagegen.sh'), 'edit', out, size, p] + [os.path.join(raw, f) for f in ref.split(',')], capture_output=True, text=True, env={**os.environ, 'BG': 'transparent'})
        return n + ': ' + (r.stdout + r.stderr).strip()[-300:]
    with cf.ThreadPoolExecutor(8) as ex:
        for f in cf.as_completed([ex.submit(run, n) for n in names]): print(f.result(), flush=True)
