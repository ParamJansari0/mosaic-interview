import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { config } from '../src/config.js';
import { type Database, DB } from '../src/database/database.module.js';
import {
  processedEvents,
  webhookEvents,
} from '../src/database/schema.js';
import { signWebhookPayload } from '../src/webhooks/webhook-signature.js';

describe('/webhooks/orders', () => {
  let app: INestApplication<App>;
  let db: Database;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      rawBody: true,
    });
    await app.init();
    db = app.get(DB);
  });

  beforeEach(async () => {
    await db.delete(processedEvents);
    await db.delete(webhookEvents);
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  const postOrder = (payload: object, signature?: string) => {
    const body = JSON.stringify(payload);
    const raw = Buffer.from(body, 'utf8');
    const sig =
      signature ?? signWebhookPayload(raw, config.WEBHOOK_SECRET);
    return http()
      .post('/webhooks/orders')
      .set('Content-Type', 'application/json')
      .set('X-Signature', sig)
      .send(body);
  };

  const waitForProcessed = async (eventId: string, attempts = 40) => {
    for (let i = 0; i < attempts; i++) {
      const [row] = await db
        .select()
        .from(processedEvents)
        .where(eq(processedEvents.eventId, eventId))
        .limit(1);
      if (row) return row;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error(`processed_events row missing for ${eventId}`);
  };

  it('accepts a signed event and processes it asynchronously', async () => {
    const eventId = 'evt-order-001';
    const res = await postOrder({
      event_id: eventId,
      type: 'order.updated',
      order_id: 'ord-99',
    }).expect(200);

    expect(res.body).toEqual({ status: 'accepted', eventId });

    await waitForProcessed(eventId);

    const [stored] = await db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.eventId, eventId));
    expect(stored?.status).toBe('processed');
  });

  it('deduplicates redeliveries with the same event_id', async () => {
    const eventId = 'evt-order-dup';
    await postOrder({ event_id: eventId, order_id: 'ord-1' }).expect(200);
    const dup = await postOrder({ event_id: eventId, order_id: 'ord-1' }).expect(
      200,
    );

    expect(dup.body).toEqual({ status: 'duplicate', eventId });

    await waitForProcessed(eventId);

    const processed = await db
      .select()
      .from(processedEvents)
      .where(eq(processedEvents.eventId, eventId));
    expect(processed).toHaveLength(1);
  });

  it('rejects requests with a bad signature', async () => {
    await postOrder({ event_id: 'evt-bad-sig' }, 'deadbeef').expect(401);
  });

  it('rejects malformed payloads after signature check', async () => {
    const raw = Buffer.from('{"event_id":""}', 'utf8');
    const sig = signWebhookPayload(raw, config.WEBHOOK_SECRET);
    await http()
      .post('/webhooks/orders')
      .set('Content-Type', 'application/json')
      .set('X-Signature', sig)
      .send(raw.toString('utf8'))
      .expect(400);
  });
});