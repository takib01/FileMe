export type KeyEncryptionMethod = "passphrase" | "rsa";

export interface UserRecord {
  email: string;
  publicKeyJwk: JsonWebKey;
  encryptedPrivateKeyB64: string; // AES-GCM encrypted JWK JSON bytes
  saltB64: string; // PBKDF2 salt for private key encryption
  ivB64: string; // AES-GCM IV for private key encryption
  kdfIterations: number;
  createdAt: string;
}

export interface FileRecord {
  id: string;
  ownerEmail: string;
  name: string;
  size: number;
  type: string;
  createdAt: string;
  encryptedContentB64: string;
  contentIvB64: string;
  sha256Hex: string; // hash of original plaintext
  keyEncryption: KeyEncryptionMethod;
  encryptedFileKeyB64: string; // if passphrase: AES-GCM of raw AES key; if rsa: RSA-OAEP of raw AES key
  keySaltB64?: string; // only for passphrase
  keyIvB64?: string; // only for passphrase
  passphraseKdfIterations?: number; // only for passphrase
}

export interface ShareRecord {
  id: string;
  fileId: string;
  ownerEmail: string;
  recipientEmail: string;
  encryptedFileKeyForRecipientB64: string; // RSA-OAEP for recipient
  createdAt: string;
}
