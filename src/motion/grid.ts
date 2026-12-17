const CELL = 12

interface Entry<T> {
  value: T
  stamp: number
}

/** Static XZ index. The result array is borrowed until the next call on this grid. */
export class Grid<T> {
  private readonly columns = new Map<number, Map<number, Entry<T>[]>>()
  private readonly result: T[] = []
  private stamp = 0
  private minX = Infinity
  private maxX = -Infinity
  private minZ = Infinity
  private maxZ = -Infinity

  add(value: T, x0: number, z0: number, x1: number, z1: number) {
    const entry = { value, stamp: 0 }
    const left = Math.floor(x0 / CELL), right = Math.floor(x1 / CELL)
    const top = Math.floor(z0 / CELL), bottom = Math.floor(z1 / CELL)
    this.minX = Math.min(this.minX, left)
    this.maxX = Math.max(this.maxX, right)
    this.minZ = Math.min(this.minZ, top)
    this.maxZ = Math.max(this.maxZ, bottom)
    for (let x = left; x <= right; x++) {
      let row = this.columns.get(x)
      if (!row) this.columns.set(x, row = new Map())
      for (let z = top; z <= bottom; z++) {
        let bin = row.get(z)
        if (!bin) row.set(z, bin = [])
        bin.push(entry)
      }
    }
  }

  query(x: number, z: number, r: number, dx = 0, dz = 0): T[] {
    const left = Math.max(this.minX, Math.floor((x + Math.min(dx, 0) - r) / CELL))
    const right = Math.min(this.maxX, Math.floor((x + Math.max(dx, 0) + r) / CELL))
    const top = Math.max(this.minZ, Math.floor((z + Math.min(dz, 0) - r) / CELL))
    const bottom = Math.min(this.maxZ, Math.floor((z + Math.max(dz, 0) + r) / CELL))
    this.result.length = 0
    this.stamp++
    for (let i = left; i <= right; i++) {
      const row = this.columns.get(i)
      if (!row) continue
      for (let j = top; j <= bottom; j++) {
        const bin = row.get(j)
        if (!bin) continue
        for (const entry of bin) {
          if (entry.stamp === this.stamp) continue
          entry.stamp = this.stamp
          this.result.push(entry.value)
        }
      }
    }
    return this.result
  }
}
