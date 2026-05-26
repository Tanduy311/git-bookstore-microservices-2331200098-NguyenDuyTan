import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from './db.js';

const app = express();
app.use(express.json());

function signToken(user) {
  const payload = { id: user._id, username: user.username };
  return jwt.sign(payload, process.env.JWT_SECRET || 'devsecret', { expiresIn: '2h' });
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'devsecret');
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

async function ensureDefaultAdmin() {
  try {
    const username = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
    const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin';
    const existingUser = await User.findOne({ username });

    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(password, 10);
      await User.create({ username, password: hashedPassword });
      console.log(`Default admin user created: ${username}`);
    }
  } catch (err) {
    console.error('Default admin seed error:', err.message);
    setTimeout(ensureDefaultAdmin, 5000);
  }
}

ensureDefaultAdmin();

// Register
app.post(['/register', '/users/register'], async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'username and password required' });
    }

    const normalizedUsername = username.trim();
    const existingUser = await User.findOne({ username: normalizedUsername });
    if (existingUser) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: normalizedUsername,
      password: hashedPassword,
    });

    res.status(201).json({
      message: 'User created',
      token: signToken(user),
      user: { id: user._id, username: user.username },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login
app.post(['/login', '/users/login'], async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token: signToken(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Current user
app.get(['/me', '/users/me'], auth, async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  res.json(user);
});

const PORT = 8001;
app.listen(PORT, () => console.log(`User Service running on ${PORT}`));
