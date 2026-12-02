export interface OrderedDrawPair {
  displayOrder: number;
  giver: string;
  receiver: string;
}

/**
 * Generates a cryptographically secure integer in [0, maxExclusive)
 * using rejection sampling to eliminate modulo bias.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 0xffffffff) {
    throw new RangeError('maxExclusive must be a positive 32-bit integer');
  }
  if (maxExclusive === 1) return 0;

  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);

  while (true) {
    crypto.getRandomValues(buf);
    const value = buf[0]!;
    if (value < limit) {
      return value % maxExclusive;
    }
  }
}

/**
 * Single-cycle Secret Santa draw using CSPRNG Fisher-Yates shuffle.
 *
 * Properties:
 * 1. Forms a single Hamiltonian cycle (A -> B -> ... -> A): no self-draws, no sub-cycles.
 * 2. Every distinct pair (i, j) has uniform probability 1 / (n - 1).
 * 3. Returns pairs strictly in the original input order (displayOrder = 0..n-1)
 *    so the displayed list NEVER leaks the draw cycle.
 */
export function performSingleCycleDraw(orderedNames: readonly string[]): OrderedDrawPair[] {
  const n = orderedNames.length;
  if (n < 2) {
    return [];
  }

  // Create index permutation via CSPRNG Fisher-Yates
  const cycle = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = cycle[i]!;
    cycle[i] = cycle[j]!;
    cycle[j] = tmp;
  }

  // Map giverIndex -> receiverIndex along the single cycle
  const receiverByGiver = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    const giverIdx = cycle[k]!;
    const receiverIdx = cycle[(k + 1) % n]!;
    receiverByGiver[giverIdx] = receiverIdx;
  }

  // Emit results strictly in original input order (0..n-1)
  return orderedNames.map((giver, displayOrder) => ({
    displayOrder,
    giver,
    receiver: orderedNames[receiverByGiver[displayOrder]!]!,
  }));
}
