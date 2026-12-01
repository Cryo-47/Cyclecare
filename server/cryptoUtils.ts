import crypto from 'node:crypto';

const CIPHER_PREFIX = 'v1';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error('DATA_ENCRYPTION_KEY no está configurada en las variables de entorno del servidor.');
  }

  // Si es exactamente 64 caracteres hexadecimales (32 bytes), usar directamente
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }

  // Fallback seguro: derivar clave de 32 bytes mediante SHA-256
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function encryptSensitiveJson(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  // Evitar guardar cadenas vacías innecesarias
  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }

  if (Array.isArray(value) && value.length === 0) {
    return null;
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const plaintext = JSON.stringify(value);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${CIPHER_PREFIX}:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSensitiveJson<T>(payload: string | null | undefined, fallback: T): T {
  if (!payload || typeof payload !== 'string') {
    return fallback;
  }

  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    return fallback;
  }

  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(parts[1], 'base64');
    const authTag = Buffer.from(parts[2], 'base64');
    const ciphertext = Buffer.from(parts[3], 'base64');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch (err) {
    console.error('Error al desencriptar dato sensible del servidor:', err instanceof Error ? err.message : 'Error');
    return fallback;
  }
}
