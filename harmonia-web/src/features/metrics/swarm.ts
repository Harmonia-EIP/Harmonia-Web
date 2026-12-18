/**
 * Place des points sur une ligne sans qu'ils se recouvrent : chaque point garde
 * sa valeur en x et s'écarte de l'axe juste ce qu'il faut.
 */
export function swarm(xs: number[], radius: number): number[] {
  const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b])
  const ys = new Array<number>(xs.length).fill(0)
  const placed: number[] = []
  const size = 2 * radius
  for (const i of order) {
    const near = placed.filter((j) => xs[i] - xs[j] < size)
    const free = (y: number) =>
      near.every((j) => Math.hypot(xs[i] - xs[j], y - ys[j]) >= size - 1e-6)
    const candidates = [0]
    for (const j of near) {
      const dy = Math.sqrt(size ** 2 - (xs[i] - xs[j]) ** 2)
      candidates.push(ys[j] + dy, ys[j] - dy)
    }
    candidates.sort((a, b) => Math.abs(a) - Math.abs(b))
    ys[i] = candidates.find(free) ?? 0
    placed.push(i)
  }
  return ys
}
