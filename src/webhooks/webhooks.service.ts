import { Inject, Injectable } from '@nestjs/common';
import { type Database, DB } from '../database/database.module.js';
import { webhookEvents } from '../database/schema.js';
import { OrderEventsProcessor } from './order-events.processor.js';
import type { OrderWebhook, WebhookReceipt } from './webhooks.schemas.js';

@Injectable()
export class WebhooksService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly processor: OrderEventsProcessor,
  ) {}

  async receiveOrderEvent(body: OrderWebhook): Promise<WebhookReceipt> {
    const eventId = body.event_id;

    const inserted = await this.db
      .insert(webhookEvents)
      .values({ eventId, payload: body })
      .onConflictDoNothing({ target: webhookEvents.eventId })
      .returning({ id: webhookEvents.id });

    if (inserted.length === 0) {
      return { status: 'duplicate', eventId };
    }

    this.processor.scheduleDrain();
    return { status: 'accepted', eventId };
  }
}