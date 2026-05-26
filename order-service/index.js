import express from 'express';
import axios from 'axios';
import db from './db.js';
import { connectToBroker, publishMessage } from './broker.js';

const app = express();
app.use(express.json());

// RabbitMQ
connectToBroker().catch(err => console.error('Broker init error', err));

// Create order
app.post(['/', '/orders'], async (req, res) => {
  try {
    const productId = Number(req.body.productId ?? req.body.product_id);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Valid productId is required' });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: 'quantity must be a positive integer' });
    }

    const productServiceUrl = (process.env.PRODUCT_SERVICE_URL || 'http://product-service:8002').replace(/\/$/, '');
    let product;
    try {
      const response = await axios.get(`${productServiceUrl}/products/${productId}`, { timeout: 5000 });
      product = response.data;
    } catch (err) {
      if (err.response?.status === 404) {
        return res.status(404).json({ error: 'Product not found' });
      }
      console.error('Product service lookup error:', err.message);
      return res.status(502).json({ error: 'Unable to verify product' });
    }

    const result = await db.query(
      'INSERT INTO orders (product_id, quantity, status) VALUES ($1, $2, $3) RETURNING *',
      [productId, quantity, 'PENDING']
    );
    const order = result.rows[0];
    const event = {
      event: 'ORDER_CREATED',
      orderId: order.id,
      productId,
      productTitle: product.title,
      quantity,
      status: order.status,
      createdAt: order.created_at,
    };

    await publishMessage('order.created', event);
    console.log(`Published ORDER_CREATED event to RabbitMQ: ${JSON.stringify(event)}`);

    res.status(201).json({ message: 'Order created', order, product });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List orders
app.get(['/', '/orders'], async (_req, res) => {
  try {
    const r = await db.query('SELECT * FROM orders ORDER BY id DESC');
    res.json(r.rows);
  } catch (err) {
    console.error('List orders error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get order by id
app.get(['/:id', '/orders/:id'], async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order id' });
    }

    const r = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('Get order error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = 8003;
app.listen(PORT, () => console.log(`Order Service running on ${PORT}`));
