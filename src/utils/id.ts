/**
 * Small, dependency-free id generator.
 *
 * Ids only need to be unique within one device's local database, so a timestamp
 * prefix plus randomness is sufficient and avoids pulling in a uuid polyfill
 * (which on React Native also requires `react-native-get-random-values`).
 */
export function createId(): string {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${time}-${random}`;
}
