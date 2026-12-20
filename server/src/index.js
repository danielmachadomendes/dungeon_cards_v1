import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from './db/pool.js';
import adminRoutes from './routes/adminRoutes.js';
import playerRoutes from './routes/playerRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

for (const name of ['ADMIN_PASSWORD', 'JWT_SECRET']) {
  if (!process.env[name]) {
    throw new Error(`${name} is required`);
  }
}

const port = Number(process.env.PORT ?? 3001);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/admin', adminRoutes);
app.use('/api', playerRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('Database health check failed:', error);
    return res.status(503).json({ status: 'error' });
  }
});

app.post('/api/auth/login', (req, res) => {
  if (req.body?.password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

  return res.status(200).json({ token });
});

app.use((req, res) => {
  return res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

app.listen(port, () => {
  console.log(`DungeonCards API listening on port ${port}`);
});
