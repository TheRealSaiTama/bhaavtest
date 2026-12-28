/** A score in an address, such as 6-8. Returns null for anything impossible. */
export function readCard(card: string): { right: number; of: number } | null {
  const [, right, of] = /^(\d{1,2})-(\d{1,2})$/.exec(card) ?? [];
  const score = { right: Number(right), of: Number(of) };
  return score.of >= 1 && score.of <= 12 && score.right <= score.of ? score : null;
}
