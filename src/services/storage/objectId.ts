let objectIdCounter = Math.floor(Math.random() * 0xffffff);

/**
 * Generates a MongoDB-compliant 24-character hexadecimal ObjectId / Putman ID
 * 4-byte timestamp (seconds) + 5-byte random entropy + 3-byte incrementing counter
 */
export function generateObjectId(): string {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const random = Array.from({ length: 5 }, () =>
    Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
  ).join('');
  objectIdCounter = (objectIdCounter + 1) % 0xffffff;
  const counterHex = objectIdCounter.toString(16).padStart(6, '0');
  return `${timestamp}${random}${counterHex}`;
}

/**
 * Validates whether a given string is a valid 24-character hexadecimal ObjectId
 */
export function isValidObjectId(id?: string | null): boolean {
  if (!id || typeof id !== 'string') return false;
  return /^[0-9a-fA-F]{24}$/.test(id);
}
