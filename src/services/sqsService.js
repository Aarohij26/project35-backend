const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
require('dotenv').config();

// A single reusable SQS client, configured from environment variables.
const sqsClient = new SQSClient({ region: process.env.AWS_REGION || 'ap-south-1' });

const QUEUE_URL = process.env.SQS_QUEUE_URL;

/**
 * Pushes an "order placed" event onto the queue instead of handling the
 * restaurant notification inline. This keeps the customer's "place order"
 * request fast — a separate worker picks the message up and does the
 * actual notification work (email, push notification, etc.) later.
 */
async function notifyRestaurantOfNewOrder(order) {
  if (!QUEUE_URL) {
    // Queue not configured yet (e.g. still in local dev) - log instead of failing the order.
    console.warn('SQS_QUEUE_URL not set - skipping queue notification for order', order.id);
    return;
  }

  const command = new SendMessageCommand({
    QueueUrl: QUEUE_URL,
    MessageBody: JSON.stringify({
      type: 'ORDER_PLACED',
      orderId: order.id,
      restaurantId: order.restaurantId,
      customerId: order.customerId,
      totalAmount: order.totalAmount,
      placedAt: new Date().toISOString(),
    }),
  });

  try {
    await sqsClient.send(command);
  } catch (err) {
    // We don't want a queue failure to break order placement -
    // log it so it can be investigated, but the order itself still succeeds.
    console.error('Failed to send SQS notification for order', order.id, err.message);
  }
}

module.exports = { notifyRestaurantOfNewOrder };
