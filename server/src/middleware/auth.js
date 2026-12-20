import jwt from 'jsonwebtoken';

export function authenticateToken(req, res, next) {
  const match = req.get('authorization')?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    req.auth = jwt.verify(match[1], process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}
