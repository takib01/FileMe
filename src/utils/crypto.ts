/* Web Crypto + encoding utilities for client-side encryption */

export const KDF_ITERATIONS = 100000;

const enc = new TextEncoder();
const dec = new TextDecoder();

export function getRandomBytes(len = 16): Uint8Array {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return arr;
}

export function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToBuf(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateUserKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function exportPublicKeyJwk(pub: CryptoKey): Promise<JsonWebKey> {
  return crypto.subtle.exportKey("jwk", pub);
}

export async function exportPrivateKeyJwk(priv: CryptoKey): Promise<JsonWebKey> {
  return crypto.subtle.exportKey("jwk", priv);
}

export async function importPublicKeyFromJwk(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    true,
    ["encrypt"]
  );
}

export async function importPrivateKeyFromJwk(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    true,
    ["decrypt"]
  );
}

async function getKeyMaterialFromPassword(password: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
}

export async function deriveAesKeyFromPassword(
  password: string,
  salt?: Uint8Array,
  iterations = KDF_ITERATIONS
): Promise<{ key: CryptoKey; salt: Uint8Array; iterations: number }> {
  const actualSalt = salt ?? getRandomBytes(16);
  const keyMaterial = await getKeyMaterialFromPassword(password);
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: actualSalt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  return { key, salt: actualSalt, iterations };
}

export async function encryptAesGcm(
  key: CryptoKey,
  data: ArrayBuffer
): Promise<{ ciphertext: ArrayBuffer; iv: Uint8Array }> {
  const iv = getRandomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );
  return { ciphertext, iv };
}

export async function decryptAesGcm(
  key: CryptoKey,
  ciphertext: ArrayBuffer,
  iv: Uint8Array
): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
}

export async function encryptPrivateKeyWithPassword(
  privateJwk: JsonWebKey,
  password: string
): Promise<{ encryptedB64: string; saltB64: string; ivB64: string; iterations: number }> {
  const { key, salt, iterations } = await deriveAesKeyFromPassword(password);
  const plaintext = enc.encode(JSON.stringify(privateJwk));
  const { ciphertext, iv } = await encryptAesGcm(key, plaintext.buffer);
  return {
    encryptedB64: bufToBase64(ciphertext),
    saltB64: bufToBase64(salt.buffer),
    ivB64: bufToBase64(iv.buffer),
    iterations,
  };
}

export async function decryptPrivateKeyWithPassword(
  encryptedB64: string,
  saltB64: string,
  ivB64: string,
  password: string,
  iterations = KDF_ITERATIONS
): Promise<JsonWebKey> {
  const salt = new Uint8Array(base64ToBuf(saltB64));
  const iv = new Uint8Array(base64ToBuf(ivB64));
  const { key } = await deriveAesKeyFromPassword(password, salt, iterations);
  const plaintextBuf = await decryptAesGcm(key, base64ToBuf(encryptedB64), iv);
  const json = dec.decode(plaintextBuf);
  return JSON.parse(json);
}

export async function generateFileAesKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function exportAesRaw(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey("raw", key);
}

export async function importAesRaw(raw: ArrayBuffer): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptFileKeyWithPassphrase(
  aesKeyRaw: ArrayBuffer,
  passphrase: string
): Promise<{ encryptedB64: string; saltB64: string; ivB64: string; iterations: number }> {
  const { key, salt, iterations } = await deriveAesKeyFromPassword(passphrase);
  const { ciphertext, iv } = await encryptAesGcm(key, aesKeyRaw);
  return {
    encryptedB64: bufToBase64(ciphertext),
    saltB64: bufToBase64(salt.buffer),
    ivB64: bufToBase64(iv.buffer),
    iterations,
  };
}

export async function decryptFileKeyWithPassphrase(
  encryptedB64: string,
  saltB64: string,
  ivB64: string,
  passphrase: string,
  iterations = KDF_ITERATIONS
): Promise<ArrayBuffer> {
  const salt = new Uint8Array(base64ToBuf(saltB64));
  const iv = new Uint8Array(base64ToBuf(ivB64));
  const { key } = await deriveAesKeyFromPassword(passphrase, salt, iterations);
  return decryptAesGcm(key, base64ToBuf(encryptedB64), iv);
}

export async function encryptFileKeyWithRSA(
  aesKeyRaw: ArrayBuffer,
  publicKey: CryptoKey
): Promise<string> {
  const ciphertext = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publicKey, aesKeyRaw);
  return bufToBase64(ciphertext);
}

export async function decryptFileKeyWithRSA(
  encryptedB64: string,
  privateKey: CryptoKey
): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: "RSA-OAEP" }, privateKey, base64ToBuf(encryptedB64));
}
