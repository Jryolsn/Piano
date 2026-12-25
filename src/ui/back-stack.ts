type Win = Pick<Window, 'history' | 'addEventListener'>;

/**
 * Screens and panels that the browser's or phone's back button closes, topmost first.
 * Each open layer has its own history entry, whose state holds how many layers are open.
 */
export class BackStack {
  private layers: { onClose: () => void }[] = [];

  constructor(private readonly win: Win = window) {
    // After a reload the first screen is shown, whatever the entry said.
    if (this.depthInHistory() > 0) win.history.replaceState(null, '');
    win.addEventListener('popstate', () => {
      const depth = this.depthInHistory();
      this.closeDownTo(depth);
      // The browser's forward button can't reopen a closed layer, so step back again.
      if (depth > this.layers.length) win.history.go(this.layers.length - depth);
    });
  }

  /** Adds a layer. Returns a function that closes it, and any layer above it, from within the app. */
  open(onClose: () => void): () => void {
    const layer = { onClose };
    this.layers.push(layer);
    this.win.history.pushState({ depth: this.layers.length }, '');
    return () => {
      const index = this.layers.indexOf(layer);
      if (index === -1) return;
      const entries = this.layers.length - index;
      this.closeDownTo(index);
      this.win.history.go(-entries);
    };
  }

  private closeDownTo(depth: number): void {
    while (this.layers.length > depth) this.layers.pop()!.onClose();
  }

  private depthInHistory(): number {
    return (this.win.history.state as { depth?: number } | null)?.depth ?? 0;
  }
}
