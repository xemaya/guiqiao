// The morning: only the film that leads into it.
export default {
  // the film that leads into this dream: assets/film/room.mp4. caps: [from, to, words, place]; cues: [second, sound, value]
  film: {
    caps: [
      [0.8, 3.0, '坐进这个梦。'],
      [3.5, 6.0, '然后，等下一只蝶。'],
      [8.4, 10.2, '醒不了的。', 'ctr'],
      [10.6, 13.2, '做梦的人，只能换。', 'ctr'],
    ],
    cues: [
      [1.9, 'mask'],
      [3.2, 'tune', 0],
      [6.4, 'breath'],
      [8.6, 'tune', 1],
      [14.2, 'bird'],
      [15.0, 'tune', 2],
      [16.9, 'bird'],
    ],
  },
};
