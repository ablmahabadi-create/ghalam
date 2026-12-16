/** Invalidates saves queued before a conflict, even after the user resolves it. */
export class SaveConflictGate {
  private generation = 0
  private blocked = false

  snapshot(): number { return this.generation }
  canSave(snapshot: number): boolean { return !this.blocked && snapshot === this.generation }
  isBlocked(): boolean { return this.blocked }
  block(): void {
    this.blocked = true
    this.generation += 1
  }
  resolve(): void {
    this.generation += 1
    this.blocked = false
  }
}
