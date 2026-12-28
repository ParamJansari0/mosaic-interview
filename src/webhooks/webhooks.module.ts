import { Module } from '@nestjs/common';
import { OrderEventsProcessor } from './order-events.processor.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhookSignatureService } from './webhook-signature.service.js';
import { WebhooksService } from './webhooks.service.js';

@Module({
  controllers: [WebhooksController],
  providers: [WebhooksService, OrderEventsProcessor, WebhookSignatureService],
})
export class WebhooksModule {}