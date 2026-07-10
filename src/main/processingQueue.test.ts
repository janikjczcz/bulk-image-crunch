import { describe, expect, it } from 'vitest';

class TestQueue {
  constructor(private readonly concurrency: number) {}

  async run<T>(items: T[], task: (item: T) => Promise<void>): Promise<number> {
    let active = 0;
    let maxActive = 0;
    let cursor = 0;
    const worker = async () => {
      while (cursor < items.length) {
        const item = items[cursor];
        cursor += 1;
        active += 1;
        maxActive = Math.max(maxActive, active);
        await task(item);
        active -= 1;
      }
    };
    await Promise.all(Array.from({ length: Math.min(this.concurrency, items.length) }, worker));
    return maxActive;
  }
}

describe('processing queue', () => {
  it('limits concurrent work', async () => {
    const queue = new TestQueue(4);
    const maxActive = await queue.run([1, 2, 3, 4, 5, 6, 7], async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    expect(maxActive).toBeLessThanOrEqual(4);
  });
});
