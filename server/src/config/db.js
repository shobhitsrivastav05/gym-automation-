import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;

export async function connectDB() {
  const envUri = (process.env.MONGODB_URI || '').trim();
  const uri = envUri || 'mongodb://127.0.0.1:27017/ironpulse_gym';
  const allowFallback =
    process.env.ALLOW_MEMORY_DB_FALLBACK === 'true' ||
    (!process.env.RENDER && process.env.ALLOW_MEMORY_DB_FALLBACK !== 'false');

  if (process.env.RENDER && !envUri && !allowFallback) {
    throw new Error(
      'MONGODB_URI is not set in Render Environment Variables. Add your MongoDB Atlas URI as MONGODB_URI (or set ALLOW_MEMORY_DB_FALLBACK=true for temporary demo storage).'
    );
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: process.env.RENDER ? 8000 : 2500,
    });
    console.log(`[DB] Connected to MongoDB at ${uri}`);
    return { mode: 'external', uri };
  } catch (err) {
    if (!allowFallback) {
      console.error(
        '[DB] Failed to connect to MongoDB. On Render/production, set MONGODB_URI to your MongoDB Atlas connection string:',
        err.message
      );
      throw err;
    }

    console.warn(`[DB] External MongoDB unreachable (${err.message}). Starting embedded MongoDB...`);
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(__dirname, '../../.mongo-data');
    const localBinary = path.resolve(__dirname, '../../.mongo-bin/mongod.exe');
    fs.mkdirSync(dbPath, { recursive: true });

    const binaryConfig = fs.existsSync(localBinary)
      ? { systemBinary: localBinary }
      : undefined;

    try {
      memoryServer = await MongoMemoryServer.create({
        binary: binaryConfig,
        instance: {
          dbName: 'ironpulse_gym',
          dbPath,
          storageEngine: 'wiredTiger',
          args: ['--wiredTigerCacheSizeGB=0.25'],
        },
      });
    } catch {
      console.log('[DB] Using ephemeralForTest embedded MongoDB engine.');
      memoryServer = await MongoMemoryServer.create({
        binary: binaryConfig,
        instance: {
          dbName: 'ironpulse_gym',
          storageEngine: 'ephemeralForTest',
        },
      });
    }

    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[DB] Connected to embedded MongoDB (${memUri})`);
    return { mode: 'embedded', uri: memUri };
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
