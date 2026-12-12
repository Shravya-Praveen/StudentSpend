import jwt from 'jsonwebtoken';
import 'dotenv/config';

const SECRET = process.env.JWT_SECRET || 'dev-secret';
const COOKIE = 'ss_token';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

export function setAuthCookie(res, user) {
  const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
  });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE);

/** Protects routes: sets req.userId from the httpOnly session cookie. */
export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ message: 'Please log in.' });
  try {
    req.userId = jwt.verify(token, SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}
