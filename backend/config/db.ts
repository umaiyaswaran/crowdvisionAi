import mongoose from 'mongoose';
import { env } from './env.ts';

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  status: 'connected' | 'disconnected' | 'not_configured' | 'error';
  storageMode: 'mongodb-atlas' | 'unavailable';
  message: string;
  lastCheckedAt: string;
}

let lastErrorMessage = '';
let lastCheckedAt = new Date().toISOString();

export async function connectDatabase(): Promise<boolean> {
  lastCheckedAt = new Date().toISOString();

  if (!env.mongoUri) {
    lastErrorMessage = 'MONGODB_URI is not configured in server environment';
    return false;
  }

  try {
    if (mongoose.connection.readyState === 1) {
      lastErrorMessage = '';
      return true;
    }

    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    lastErrorMessage = '';
    return true;
  } catch (err) {
    lastErrorMessage =
      err instanceof Error ? err.message : 'Unable to connect to MongoDB Atlas';
    console.error('[MongoDB] Connection error:', lastErrorMessage);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus(): DatabaseStatus {
  const connected = isMongoConnected();
  if (connected) {
    return {
      configured: true,
      connected: true,
      status: 'connected',
      storageMode: 'mongodb-atlas',
      message: 'Connected to MongoDB Atlas',
      lastCheckedAt,
    };
  }

  if (!env.mongoUri) {
    return {
      configured: false,
      connected: false,
      status: 'not_configured',
      storageMode: 'unavailable',
      message: 'MONGODB_URI is not configured. Configure MongoDB before starting the backend.',
      lastCheckedAt,
    };
  }

  return {
    configured: true,
    connected: false,
    status: 'error',
    storageMode: 'unavailable',
    message: lastErrorMessage || 'MongoDB Atlas disconnected',
    lastCheckedAt,
  };
}
