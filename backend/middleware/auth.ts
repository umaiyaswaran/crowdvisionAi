import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'operator';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: '12h' }
  );
}

export function verifyAuthToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    if (!decoded || typeof decoded.sub !== 'string') return null;
    return {
      id: decoded.sub,
      name: String(decoded.name || ''),
      email: String(decoded.email || ''),
      role: decoded.role === 'admin' ? 'admin' : 'operator',
    };
  } catch {
    return null;
  }
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication token required' });
    return;
  }

  const user = verifyAuthToken(token);
  if (!user) {
    res.status(401).json({ success: false, message: 'Invalid or expired session token' });
    return;
  }

  req.user = user;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      message: 'Administrator privileges required for this action',
    });
    return;
  }
  next();
}
