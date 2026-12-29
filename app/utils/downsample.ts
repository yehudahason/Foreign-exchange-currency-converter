export function downsample<T>(arr: T[], maxPoints: number): T[] {
  if (maxPoints <= 0) return [];
  if (arr.length <= maxPoints) return arr;
  if (maxPoints === 1) return [arr[arr.length - 1]];

  // Sample evenly across the full range, including both endpoints.
  return Array.from({ length: maxPoints }, (_, i) =>
    arr[Math.round((i * (arr.length - 1)) / (maxPoints - 1))],
  );
}
