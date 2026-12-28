import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { WebhookSignatureService } from './webhook-signature.service.js';
import {
  type OrderWebhook,
  orderWebhookSchema,
  type WebhookReceipt,
} from './webhooks.schemas.js';
import { WebhooksService } from './webhooks.service.js';

@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    private readonly signatures: WebhookSignatureService,
  ) {}

  @Post('orders')
  @HttpCode(200)
  receiveOrder(
    @Req() req: RawBodyRequest<Request>,
    @Body({ schema: orderWebhookSchema }) body: OrderWebhook,
  ): Promise<WebhookReceipt> {
    this.signatures.assertValid(req);
    return this.webhooks.receiveOrderEvent(body);
  }
}