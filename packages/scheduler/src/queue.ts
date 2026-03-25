import { getLogger, type TweetResult } from '@poxter/core';

interface QueueItem {
  id: string;
  text: string;
  retryCount: number;
  scheduledAt: Date;
}

export class PostQueue {
  private queue: QueueItem[] = [];
  private processing = false;
  private logger = getLogger();

  enqueue(id: string, text: string, scheduledAt: Date): void {
    this.queue.push({ id, text, retryCount: 0, scheduledAt });
    this.queue.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
    this.logger.debug('Item enqueued', { id, queueLength: this.queue.length });
  }

  dequeue(): QueueItem | undefined {
    return this.queue.shift();
  }

  peek(): QueueItem | undefined {
    return this.queue[0];
  }

  size(): number {
    return this.queue.length;
  }

  clear(): void {
    this.queue = [];
  }

  isProcessing(): boolean {
    return this.processing;
  }

  setProcessing(value: boolean): void {
    this.processing = value;
  }
}
