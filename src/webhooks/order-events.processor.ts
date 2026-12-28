import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { type Database, DB } from '../database/database.module.js';
import {
  processedEvents,
  webhookEvents,
} from '../database/schema.js';

@Injectable()
export class OrderEventsProcessor implements OnModuleInit {
  private readonly log = new Logger(OrderEventsProcessor.name);
  private draining = false;
  private scheduled = false;

  constructor(@Inject(DB) private readonly db: Database) {}

  onModuleInit() {
    this.scheduleDrain();
  }

  /** Runs after an event is accepted, and on startup for retries hours later. */
  scheduleDrain(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    setImmediate(() => {
      this.scheduled = false;
      this.drainPending().catch((err) =>
        this.log.error('Failed draining pending webhooks', err),
      );
    });
  }

  private async drainPending(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      for (;;) {
        const handled = await this.processNextPending();
        if (!handled) break;
      }
    } finally {
      this.draining = false;
    }
  }

  private async processNextPending(): Promise<boolean> {
    const [event] = await this.db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.status, 'pending'))
      .orderBy(webhookEvents.receivedAt)
      .limit(1);

    if (!event) return false;

    this.log.log(
      `Processing order webhook event_id=${event.eventId} payload=${JSON.stringify(event.payload)}`,
    );

    await this.db.transaction(async (tx) => {
      const [already] = await tx
        .select({ id: processedEvents.id })
        .from(processedEvents)
        .where(eq(processedEvents.eventId, event.eventId))
        .limit(1);
      if (already) {
        await tx
          .update(webhookEvents)
          .set({ status: 'processed' })
          .where(eq(webhookEvents.id, event.id));
        return;
      }

      await tx.insert(processedEvents).values({ eventId: event.eventId });
      await tx
        .update(webhookEvents)
        .set({ status: 'processed' })
        .where(eq(webhookEvents.id, event.id));
    });

    return true;
  }
}