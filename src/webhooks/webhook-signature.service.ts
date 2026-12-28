import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { config } from '../config.js';
import { verifyWebhookSignature } from './webhook-signature.js';

@Injectable()
export class WebhookSignatureService {
  assertValid(req: RawBodyRequest<Request>): void {
    const signature = req.header('x-signature') ?? undefined;
    if (!verifyWebhookSignature(req.rawBody, signature, config.WEBHOOK_SECRET)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
  }
}