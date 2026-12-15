import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(argon2);

// OWASP minimum for Argon2id: 19 MiB, 2 passes, 1 lane.
const MEMORY_KIB = 19_456;
const PASSES = 2;
const PARALLELISM = 1;

const hashWith = (password: string, salt: Buffer, memory: number, passes: number, lanes: number) =>
  derive('argon2id', {
    message: password.normalize('NFC'), // the same Vietnamese text can be typed two ways
    nonce: salt,
    parallelism: lanes,
    memory,
    passes,
    tagLength: 32,
  });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await hashWith(password, salt, MEMORY_KIB, PASSES, PARALLELISM);
  return ['argon2id', MEMORY_KIB, PASSES, PARALLELISM, salt, hash]
    .map((part) => (Buffer.isBuffer(part) ? part.toString('base64') : part))
    .join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, memory, passes, lanes, salt, hash] = stored.split('$');
  if (algorithm !== 'argon2id' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await hashWith(
    password,
    Buffer.from(salt, 'base64'),
    Number(memory),
    Number(passes),
    Number(lanes),
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
