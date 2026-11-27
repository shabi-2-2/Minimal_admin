import "server-only";
import bcrypt from "bcryptjs";

const ADMIN_SLOTS = [1, 2, 3] as const;
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$.{53}$/;

export class AuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigurationError";
  }
}

export interface PublicAdminUser {
  id: string;
  username: string;
}

interface AdminUserRecord extends PublicAdminUser {
  passwordHash: string;
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new AuthConfigurationError(
      `Missing required authentication environment variable: ${name}.`
    );
  }
  return value;
}

function loadConfiguredAdminRecords(): readonly AdminUserRecord[] {
  const records: AdminUserRecord[] = [];
  const seenUsernames = new Set<string>();

  for (const slot of ADMIN_SLOTS) {
    const usernameVar = `ADMIN_${slot}_USERNAME`;
    const hashVar = `ADMIN_${slot}_PASSWORD_HASH`;

    const username = readRequiredEnv(usernameVar);
    const passwordHash = readRequiredEnv(hashVar);

    if (!BCRYPT_HASH_PATTERN.test(passwordHash)) {
      throw new AuthConfigurationError(
        `Invalid bcrypt password hash format in ${hashVar}.`
      );
    }

    const normalizedUsername = username.toLowerCase();
    if (seenUsernames.has(normalizedUsername)) {
      throw new AuthConfigurationError(
        `Duplicate administrator username configured across ADMIN_*_USERNAME variables.`
      );
    }

    seenUsernames.add(normalizedUsername);
    records.push({
      id: `admin-${slot}`,
      username,
      passwordHash,
    });
  }

  return records;
}

/**
 * Verifies that all three administrator accounts and SESSION_SECRET are valid.
 * Throws AuthConfigurationError without exposing any secret values.
 */
export function validateAuthConfiguration(): void {
  const secret = readRequiredEnv("SESSION_SECRET");
  if (secret.length < 32) {
    throw new AuthConfigurationError(
      "SESSION_SECRET must be at least 32 characters long."
    );
  }
  loadConfiguredAdminRecords();
}

export function findConfiguredAdminByUsername(
  username: string
): PublicAdminUser | null {
  const normalized = username.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  const records = loadConfiguredAdminRecords();
  const match = records.find(
    (record) => record.username.toLowerCase() === normalized
  );

  return match ? { id: match.id, username: match.username } : null;
}

/**
 * Verifies submitted credentials against the three configured bcrypt hashes.
 * Uses constant-flow bcrypt comparison even when the username is unknown
 * to avoid revealing whether a username exists.
 */
export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<PublicAdminUser | null> {
  const records = loadConfiguredAdminRecords();
  const normalized = username.trim().toLowerCase();

  const matchedRecord = records.find(
    (record) => record.username.toLowerCase() === normalized
  );

  // Always run bcrypt.compare against a configured hash so timing does not leak user existence.
  const hashToCompare = matchedRecord?.passwordHash ?? records[0].passwordHash;
  const isPasswordValid = await bcrypt.compare(password, hashToCompare);

  if (!matchedRecord || !isPasswordValid) {
    return null;
  }

  return {
    id: matchedRecord.id,
    username: matchedRecord.username,
  };
}
