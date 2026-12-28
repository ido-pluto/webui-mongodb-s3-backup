import path from 'node:path';

const { WEBSITE_PASSWORD: password, WEBSITE_SECRET, MONGO_INITDB_ROOT_USERNAME = '', MONGO_INITDB_ROOT_PASSWORD = '' } = process.env;
if (!password) {
    throw new Error('WEBSITE_PASSWORD is required');
}

export const WEBSITE_PASSWORD = password;

// The password is part of the secret, so changing it signs everyone out.
export const SESSION_SECRET = new Bun.CryptoHasher('sha256')
    .update(JSON.stringify([WEBSITE_SECRET || crypto.randomUUID(), WEBSITE_PASSWORD]))
    .digest('hex');

export const STORAGE_PATH = path.resolve('storage');
export const DEFAULT_CONNECTION_STRING = `mongodb://${encodeURIComponent(MONGO_INITDB_ROOT_USERNAME)}:${encodeURIComponent(MONGO_INITDB_ROOT_PASSWORD)}@localhost:27017/`;
