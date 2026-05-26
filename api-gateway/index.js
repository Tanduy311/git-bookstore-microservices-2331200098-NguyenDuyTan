import express from 'express';
import morgan from 'morgan';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
app.use(morgan(process.env.LOG_LEVEL === 'debug' ? 'dev' : 'tiny'));

// Proxy API routes
const apiRoutes = [
  { route: '/api/users', target: 'http://user-service:8001', rewriteTo: '/users' },
  { route: '/api/products', target: 'http://product-service:8002', rewriteTo: '/products' },
  { route: '/api/orders', target: 'http://order-service:8003', rewriteTo: '/orders' },
];

for (const { route, target, rewriteTo } of apiRoutes) {
  app.use(route, createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: { [`^${route}`]: rewriteTo },
  }));
}

app.use('/', createProxyMiddleware({
  target: 'http://frontend:3000',
  changeOrigin: true,
}));

const PORT = 8000;
app.listen(PORT, () => console.log(`API Gateway running on ${PORT}`));
