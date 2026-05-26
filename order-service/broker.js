import amqplib from 'amqplib';

let channel = null;
let connection = null;
let connectionPromise = null;

export async function connectToBroker() {
  if (channel) return channel;
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    try {
      const url = process.env.RABBITMQ_URL || 'amqp://message-broker:5672';
      connection = await amqplib.connect(url);
      connection.on('close', () => {
        channel = null;
        connection = null;
        connectionPromise = null;
        setTimeout(() => connectToBroker().catch(() => {}), 5000);
      });
      connection.on('error', err => console.error('RabbitMQ connection error:', err.message));
      channel = await connection.createChannel();
      console.log('Connected to RabbitMQ');
      return channel;
    } catch (err) {
      channel = null;
      connection = null;
      connectionPromise = null;
      console.error('RabbitMQ connection error:', err.message);
      setTimeout(() => connectToBroker().catch(() => {}), 5000);
      throw err;
    }
  })();

  try {
    return await connectionPromise;
  } finally {
    if (!channel) connectionPromise = null;
  }
}

export async function publishMessage(queue, message) {
  const activeChannel = channel || await connectToBroker();
  await activeChannel.assertQueue(queue, { durable: true });
  const sent = activeChannel.sendToQueue(queue, Buffer.from(typeof message === 'string' ? message : JSON.stringify(message)), {
    persistent: true
  });
  if (!sent) {
    console.warn(`RabbitMQ publish buffer is full for queue ${queue}`);
  }
  return sent;
}

export default { connectToBroker, publishMessage };
