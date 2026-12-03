import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import {
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  countUsers,
  createUserRecord,
  findUserByEmail,
  findUserById,
  listUsersSafe,
  updateUserPasswordHash,
} from '../services/dataStore.ts';
import { safeString } from '../utils/sanitize.ts';

export async function getBootstrapStatus(_req: Request, res: Response): Promise<void> {
  const totalUsers = await countUsers();
  res.json({
    success: true,
    data: {
      needsSetup: totalUsers === 0,
      totalUsers,
    },
  });
}

export async function bootstrapAdmin(req: Request, res: Response): Promise<void> {
  const totalUsers = await countUsers();
  if (totalUsers > 0) {
    res.status(409).json({
      success: false,
      message: 'Initial administrator has already been configured. Please sign in.',
    });
    return;
  }

  const name = safeString(req.body?.name, 100);
  const email = safeString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!name || !email.includes('@') || password.length < 8) {
    res.status(400).json({
      success: false,
      message: 'Provide a valid name, email address, and password (minimum 8 characters).',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUserRecord({
    name,
    email,
    passwordHash,
    role: 'admin',
  });

  const token = signAuthToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    },
  });
}

export async function registerUser(req: Request, res: Response): Promise<void> {
  const name = safeString(req.body?.name, 100);
  const email = safeString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!name || !email.includes('@') || password.length < 8) {
    res.status(400).json({
      success: false,
      message: 'Valid name, email, and password (min 8 chars) are required.',
    });
    return;
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    res.status(409).json({
      success: false,
      message: 'An account with this email address already exists.',
    });
    return;
  }

  // First user registered when empty becomes Admin; subsequent self-registrations are Operator
  const totalUsers = await countUsers();
  const role: 'admin' | 'operator' = totalUsers === 0 ? 'admin' : 'operator';

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await createUserRecord({
    name,
    email,
    passwordHash,
    role,
  });

  const token = signAuthToken({
    id: created.id,
    name: created.name,
    email: created.email,
    role: created.role,
  });

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        createdAt: created.createdAt,
      },
    },
  });
}

export async function loginUser(req: Request, res: Response): Promise<void> {
  const email = safeString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
    return;
  }

  const user = await findUserByEmail(email);
  if (!user) {
    res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
    return;
  }

  const token = signAuthToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    },
  });
}

export async function getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const record = await findUserById(req.user.id);
  if (!record) {
    res.status(404).json({ success: false, message: 'User profile not found' });
    return;
  }

  res.json({
    success: true,
    data: {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      createdAt: record.createdAt,
    },
  });
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (newPassword.length < 8) {
    res.status(400).json({
      success: false,
      message: 'New password must be at least 8 characters.',
    });
    return;
  }

  const record = await findUserById(req.user.id);
  if (!record) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  const matches = await bcrypt.compare(currentPassword, record.passwordHash);
  if (!matches) {
    res.status(401).json({ success: false, message: 'Current password is incorrect' });
    return;
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await updateUserPasswordHash(record.id, hash);
  res.json({ success: true, message: 'Password updated successfully' });
}

export async function listUsers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const users = await listUsersSafe();
  res.json({ success: true, data: users });
}
