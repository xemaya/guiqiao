import sys,os
from PIL import Image
R='assets/raw/film/'
T=" Painted 2D animation in the style of the picture, classical Chinese mineral-pigment painting, ink contour lines stay crisp and stable. One continuous shot, no cuts, no text, no letters, no new people."
I=" Animated Chinese ink wash painting on white paper. One continuous shot, no cuts, no text, no letters, no new objects."
S={
'o1':(1,5,11,"The heavy drop of black ink falls quickly and strikes the still white water. Black ink bursts outward in rings and splashes up; out of the splash the ink gathers itself and snaps open into a large butterfly with glowing azure-cyan inner wings, which beats its wings once and settles. Fixed camera."+I),
'o2':(0,5,12,"The butterfly beats its wings briskly and lands on the blade; the moment it touches the steel a bright line of light runs along the whole blade from the guard to the tip, the cinnabar tassel swings in a gust of wind, the mist streams fast to the left, small rings spread on the black water. The camera pushes in steadily."+T),
'o3':(0,5,13,"The camera flies fast and low forward along the stone path, following the glowing butterfly, straight through the first open gate; peach petals rush past; ahead of us the second blue gate swings its two doors wide open and white light pours out, the camera races on into the white light."+T),
'o4':(0,5,14,"She walks briskly away from us through the open doors into the golden light, step after step, her robe hem swinging; behind her the long red silk sash slips over the stone threshold and is lifted and rippled by the wind, petals blow past quickly. The camera stays low on the threshold and does not follow."+T),
'o5':(0,5,15,"The camera glides forward quickly over the dark water towards the small lit doorway far away; the butterflies fly ahead of us towards the light, the golden reflection ripples, dark teal clouds part on both sides. The figure asleep at the desk inside the doorway does not move."+T),
'o6':(1,5,16,"The opera performer stays bent in a deep bow and does not move at all while the seasons rush past him in a few seconds: a gust tears all the pink blossom off the branches, the petals whirl away, red leaves blow through, the lanterns go out one after another, then snow falls hard and covers roof, stage and branches in white. The pheasant feathers sway in the wind. Fixed camera."+T),
'o7':(0,5,17,"The great eye of the whale opens wide and looks up, the green mountains on its back rise and tilt as it moves, the waterfalls sway, clouds stream past fast, the tiny figure's red sash whips in the wind. The camera pulls back quickly."+T),
'o8':(1,5,18,"The gigantic whale leaps out of the sea of clouds; as it rises its fins spread and turn into enormous feathered wings and with one powerful wingbeat it becomes a gigantic bird soaring in front of the sun; waterfalls and clouds pour off its body."+T),
'o9':(0,5,19,"The paper dragon kite whips its long body and lunges with open jaws; the masked swordswoman runs very fast along its scaly back towards the head, blade trailing light, red sash streaming, ribbons cracking in the wind. The camera races alongside."+T),
'o10':(0,5,20,"The winged masked figure snaps the huge ragged butterfly wings fully open with one violent beat, black butterflies burst outward and ink splashes over the white paper, the red cords whip, then the blade is raised and pointed at us. The mask never moves and stays featureless. The camera pushes in."+T),
'o11':(0,5,21,"Close-up on the hips: the hand slides the bright blade steadily home into the black scabbard until the golden guard meets the scabbard mouth with a click and a small flash of light, then everything holds perfectly still; the red sash and tassel swing and settle. Fixed camera."+T),
'p1':(0,5,31,"She walks briskly to the right along the dark path, step after step, robe and hair swinging, the bare blade glinting at her side; far behind her the last lantern on the empty stage flickers and goes out, petals blow over the boards. The camera moves sideways with her."+T),
'p2':(0,5,32,"The cook draws the white cloth along the blade in one long even stroke, turns the blade over and tilts his head as if listening; the stone chimes far above sway and swing, shafts of golden light and mist move fast across the hall. The camera glides forward."+T),
'p4':(0,5,33,"The hand draws the white cloth along the thin blade in one quick even stroke from the handle to the tip and lifts it away; a bright line of light runs along the edge, the thin steel shines through like paper, dust whirls in the light. Fixed camera."+T),
'p3':(0,5,34,"The glowing butterfly flies fast straight into the thin golden line in the stone and slips through it; at that moment the golden line flares brightly from end to end; mist streams past, leaves and her hair and robe blow in a gust. The stone does not move. The camera pushes in quickly towards the golden line."+T),
'a1':(0,5,22,"The hand lifts the dripping bundle of bamboo slips up out of the dark pond, water runs off it in bright drops, rings spread on the water, snow falls fast and slantwise, mist drifts. The hand stays closed around the cord. Fixed camera, slight push in."+T),
'a2':(2,5,23,"The bamboo slips lie still. Snowflakes fall and melt, the lantern light flickers warmly over the wood, pink petals tremble in the wind and one blows away. Nothing is written on the wood, the wood stays completely blank. Fixed camera."+T),
'a3':(0,5,24,"She walks away from us through the gate towards the sea without looking back, step after step, robe and hair blowing; the red silk sash tied around the pillar in the foreground streams and cracks in the snowstorm; beyond the gate the dark mountain-high wave rises. The camera stays behind and slowly sinks towards the sash."+T),
'b1':(0,5,25,"She falls fast through the open sky, clouds and torn scraps of red paper kite rush upward past her, her robe and hair stream upward, a snapped golden string whips past. The camera falls with her."+T),
'b2':(0,5,26,"The surface of the water is a perfect mirror. Rings run outward from her feet across the reflection, the reflection of the sleeping man trembles and becomes clear again; he breathes in his sleep and does not wake. Her hair and sleeves move in the wind. The camera sinks towards the reflection."+T),
'b3':(1,5,27,"The azure-blue colour runs out of the robe like water and flows away over the white paper in long wet streams, until she is only black ink on white; the pool of azure spreads and takes the shape of a wing. Fixed camera."+I),
'c1':(1,5,28,"The figure at the desk lowers the white mask with both hands and lays it on the desk, the head sinks forward onto the folded arms and falls asleep, the face stays hidden; the dark butterfly wings fold, fade and turn into a plain grey robe, two glowing blue butterflies fly up and out through the round window, the lamp flame goes out and a thread of smoke rises. Fixed camera."+T),
'd1':(0,5,29,"Morning light grows stronger through the window. The hands lying on the desk stir, the fingers close a little and open again; dust floats in the light; a small white butterfly walks a step over the paper and opens its wings. Fixed camera."+T),
}
ids=sys.argv[1:] or list(S); jobs=[]
def put(n,o):
    p=R+n+'.png'
    if not os.path.exists(p): return False
    i=Image.open(p).convert('RGB'); w,h=i.size; H=round(w*768/1344)
    if H<=h: i=i.crop((0,(h-H)//2,w,(h-H)//2+H))
    else: W=round(h*1344/768); i=i.crop(((w-W)//2,0,(w-W)//2+W,h))
    i.resize((1344,768),Image.LANCZOS).save('up/'+o+'.jpg',quality=95); return True
for k in ids:
    m,sec,seed,p=S[k]
    if not put(k,k): print('no',k); continue
    e='-'
    if m==1:
        if not put(k+'_z',k+'_end'): print('no end',k); continue
        e=k+'_end.jpg'
    if m==2: e=k+'.jpg'
    open(f'up/p_{k}.txt','w').write(p); jobs.append(f'{k}\t{k}.jpg\t{e}\t{sec}\t{seed}')
open('up/jobs_%s.tsv'%os.environ.get('B','1'),'w').write('\n'.join(jobs)+'\n'); print('\n'.join(jobs))
