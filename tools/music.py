#!/usr/bin/env python3
"""Scores for the five cues, all grown from one motif (蝶). Prints a track list for ACE Music.
usage: python3 tools/music.py > tracks.json      then render with the resident batch tool, seeds as listed."""
import json, re, sys
LEN = {}
def bar(s):
    n = 0
    for m in re.finditer(r"([=^_]?[A-Ga-gz][,']*)(\d+)", s): n += int(m.group(2))
    assert n == 32, (n, s); return s
def score(title, key, bpm, parts):
    o = [f'X:1\nT:{title}\nM:4/4\nL:1/32\nQ:1/4={bpm}\nV: Vocal clef=treble name="Vocal Melody" snm="Vocal"\nV: Ins clef=treble name="Ins Melody" snm="Inst."\nK:{key}']; bars = 0
    for name, chords, mel in parts:
        assert len(chords) == len(mel), name
        for i in range(0, len(mel), 4):
            v = '|'.join(''.join(f'"{c}"z{32 // len(ch.split())}' for c in ch.split()) for ch in chords[i:i + 4]); m = '|'.join(bar(x) for x in mel[i:i + 4]); o.append(f'% {name}\nV: Vocal\n{v}|\nV: Ins\n{m}|')
        bars += len(mel)
    return '\n'.join(o) + '\n', round(bars * 240 / bpm)
# ---- the butterfly: rises a fourth, hangs, folds its wings
DIE = ["A8c4d4e16", "g8e4d4c8A8", "d8e4g4a12g4", "e32", "a8g4e4g8a8", "c'8a4g4e8d8", "c4d4e8d4c4A4G4", "A32"]; DIEc = ["Am", "Em", "Dm7", "Em7", "Am", "F", "G", "Am"]
DIEv = ["A4A2c2d4e4e8d4e4", "g4g2e2d4c4A8c8", "d4d2e2g4a4a8g4e4", "e8g4a4e16", "a4a2g2e4g4a8c'8", "c'4a2g2a4g4e8d8", "c4d4e4g4e4d4c4G4", "A8c4d4e8g8"]
LIFT = ["a12g4e8g8", "a8c'8d'16", "c'8a4g4e8g8", "a32", "g12e4d8e8", "g8a8e16", "d4e4g8e4d4c4A4", "c16d8e8"]; LIFTc = ["F", "G", "Em", "Am", "F", "G", "Dm", "Esus4 E"]
RIFF = ["A2A2e2A2c2A2d2A2e2A2c2A2d2c2A2G2", "A2A2e2A2c2A2d2A2g2e2d2c2d2c2A2G2"] * 2; RIFFc = ["Am", "Am", "F", "G"]
four, d4 = score("Four Seasons in One Night", "Am", 144, [("Intro", RIFFc, RIFF), ("Verse 1", DIEc, DIE), ("Verse 2", DIEc, DIEv), ("Chorus", LIFTc, LIFT), ("Interlude", RIFFc, RIFF), ("Verse 3", DIEc, DIEv), ("Chorus", LIFTc, LIFT), ("Chorus", LIFTc, LIFT), ("Outro", RIFFc, RIFF)])
OP = ["d4e2d2B4A4d4e4f4a4", "b4a2f2e4d4e16", "a2b2a2f2e2f2e2d2B4d4e8", "d24z8", "d'4b2a2b4a4f4a4b8", "a2f2e2d2e4f4a16", "b2a2f2e2f2e2d2B2A4B4d4e4", "d24z8"]; OPc = ["D", "A", "Bm", "D", "G", "D", "Em A", "D"]
OP2 = ["a8b4d'4a16", "f8a4f4e16", "d8e4f4a8b8", "a32", "d'8b4a4b8d'8", "e'16d'8b8", "a4b4a4f4e4d4B4A4", "d24z8"]; OP2c = ["G", "A", "Bm", "F#m", "G", "A", "Em A", "D"]
OPr = ["d2z2d2d2e2d2B2A2d2z2d2d2f2e2d2B2", "A2B2d2e2f2a2f2e2d2e2d2B2A8"] * 2
actor, da = score("One Life, One Act", "D", 160, [("Intro", ["D", "A", "D", "A"], OPr), ("Verse 1", OPc, OP), ("Verse 1", OPc, OP), ("Chorus", OP2c, OP2), ("Interlude", ["D", "A", "D", "A"], OPr), ("Verse 2", OPc, OP), ("Chorus", OP2c, OP2), ("Chorus", OP2c, OP2), ("Outro", ["D", "A", "D", "D"], OPr[:3] + ["d32"])])
K1 = ["E8B16A8", "B24d8", "e12d4B8A8", "B32", "G8A8B8d8", "e16g16", "a12g4e8d8", "e32"]; K1c = ["Em", "G", "C", "Bm7", "Em", "C", "D", "Em"]
K2 = ["b16a8g8", "a24b8", "d'16b8a8", "b32", "g16a8b8", "d'16e'16", "d'8b8a8g8", "e32"]; K2c = ["C", "D", "G", "Em", "C", "D", "Bm7 D", "Em"]
kun, dk = score("The Fish Becomes a Bird", "Em", 124, [("Intro", K1c[:4], ["E32", "B32", "E32", "B32"]), ("Verse 1", K1c, K1), ("Chorus", K2c, K2), ("Verse 2", K1c, K1), ("Chorus", K2c, K2), ("Chorus", K2c, K2), ("Outro", ["Em", "D", "C", "Em"], ["B16A16", "G16A16", "E32", "E32"])])
P1 = ["A24z8", "c8d4e4z16", "e24z8", "g4e4d8A16", "A24z8", "a8g4e4z16", "d8c4A4G16", "A32"]; Pr = ["A4z4A4A4z8G4A4", "c4z4A4A4z8d4c4"] * 2
paper, dp = score("The Other One", "Am", 132, [("Intro", ["Am"] * 4, P1[:4]), ("Verse 1", DIEc, P1), ("Interlude", ["Am"] * 4, Pr), ("Verse 2", DIEc, DIEv), ("Chorus", LIFTc, LIFT), ("Interlude", ["Am"] * 4, Pr), ("Verse 2", DIEc, DIE), ("Chorus", LIFTc, LIFT), ("Outro", ["Am"] * 4, P1[:3] + ["A32"])])
calm, dc = score("The Sleeper", "Am", 66, [("Intro", ["Am9", "Fmaj7"], ["A32", "e32"]), ("Verse 1", DIEc, DIE), ("Chorus", LIFTc, LIFT), ("Verse 1", DIEc, DIE), ("Outro", ["Fmaj7", "Am9"], ["c16d16", "A32"])])
END = " Rich, full, live-recorded sound with a deep low end, crisp plucked strings and wide stereo. Purely instrumental, no voices."
CAP = {
 'four': "Instrumental wuxia action theme for a fast Chinese ink-and-moonlight sword-fighting game. Driving pipa tremolo and guzheng runs race over thundering Chinese dagu drums, taiko and woodblocks, a full string orchestra plays urgent staccato ostinatos and a bold low brass bass line. A singing erhu and a bright bamboo dizi share a proud, flowing pentatonic melody that soars in the chorus with the whole orchestra. Fast, elegant, dangerous, exhilarating, never pausing." + END,
 'actor': "Instrumental boss battle theme built on Peking opera: furious jinghu fiddle, yueqin and pipa play a swaggering pentatonic tune, the opera percussion section of clappers, small gong, cymbals and big gong hammers the classic patterns, a suona cries out in the chorus, and a full modern symphony orchestra with huge drums and low brass drives underneath. Theatrical, dazzling, proud, wild, very fast." + END,
 'kun': "Instrumental sky-battle theme: a gigantic fish turns into a bird above a sea of moonlit cloud. Soaring horsehead fiddle and full string orchestra carry a broad, long-breathed pentatonic melody, French horns answer, xiao flute floats on top, rolling dagu drums and galloping percussion push forward, harp and guzheng sweep like wind. Immense, free, airborne, ecstatic in the chorus." + END,
 'paper': "Instrumental duel theme for two identical assassins in a world of white paper and black ink. A deep resonant guqin plays bare, tense phrases, low taiko and dagu drums strike with hard silences between them, a xiao flute breathes, then racing pipa, shamisen-like plucks and a dark string orchestra burst in and the duel turns furious. Stark, tense, noble, razor sharp." + END,
 'calm': "Instrumental title theme for a dream: a warm, close guqin and guzheng play a slow pentatonic melody, a xiao flute takes it over, a soft full string orchestra and harp hold wide warm harmonies all the time, a distant temple bell rings. Tender, moonlit, spacious, a little sad, a butterfly landing on a sleeper's sleeve." + END,
}
out = []
for k, sc, sec, seeds in [('four', four, d4, (11, 12, 13)), ('actor', actor, da, (21, 22, 23)), ('kun', kun, dk, (31, 32, 33)), ('paper', paper, dp, (41, 42, 43)), ('calm', calm, dc, (51, 52))]:
    for s in seeds: out.append(dict(id=f'{k}-s{s}', seed=s, duration=sec + 4, score=sc, caption=CAP[k], plan_caption=CAP[k], lyrics=''))
print(json.dumps(out, ensure_ascii=False, indent=1)); print({k: v for k, v in zip(CAP, (d4, da, dk, dp, dc))}, file=sys.stderr)
