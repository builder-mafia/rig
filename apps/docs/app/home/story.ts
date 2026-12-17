// All times are in seconds. Audio, gaze and card motion follow this same clock.
const review = [
  ['notify', 0.86],
  ['check', 0.72],
  ['reject', 1.72],
  ['dismiss', 0.46],
] as const;
const sequence = [
  ['idle', 0.48],
  ...review,
  ...review,
  ...review,
  ['overload', 1.78],
  ['rage', 1.25],
  ['why', 2.45],
  ['burst', 1.6],
  ['scorched', 2.65],
] as const;

export const arrivals = [0, 0.18, 0.33, 0.45, 0.54] as const;
export type Beat = (typeof sequence)[number][0];
export const storyDuration = sequence.reduce(
  (sum, [, duration]) => sum + duration,
  0,
);
export function frameAt(time: number) {
  let age = Math.min(time, storyDuration);
  let task = -1;
  for (const [beat, duration] of sequence) {
    if (beat === 'notify') task++;
    if (age < duration || beat === 'scorched') {
      const index = Math.max(0, task);
      return { beat, age, index, side: index % 2 === 0 ? -1 : 1 };
    }
    age -= duration;
  }
  throw new Error('Incomplete animation sequence');
}
export type Frame = ReturnType<typeof frameAt>;
