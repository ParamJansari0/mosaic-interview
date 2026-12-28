import { z } from 'zod';

export const orderWebhookSchema = z
  .object({
    event_id: z.string().trim().min(1),
    type: z.string().optional(),
    order_id: z.string().optional(),
  })
  .loose();

export type OrderWebhook = z.infer<typeof orderWebhookSchema>;

export type WebhookReceipt =
  | { status: 'accepted'; eventId: string }
  | { status: 'duplicate'; eventId: string };