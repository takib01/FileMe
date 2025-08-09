import { FileRecord, ShareRecord, UserRecord } from "@/types";

const USERS_KEY = "users";
const CURRENT_USER_KEY = "currentUserEmail";
const SHARES_KEY = "shares";

function filesKey(email: string) {
  return `files_${email}`;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const db = {
  // Users
  getUsers(): UserRecord[] {
    return readJSON<UserRecord[]>(USERS_KEY, []);
  },
  getUser(email: string): UserRecord | undefined {
    return this.getUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
  },
  saveUser(user: UserRecord) {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.email.toLowerCase() === user.email.toLowerCase());
    if (idx >= 0) users[idx] = user; else users.push(user);
    writeJSON(USERS_KEY, users);
  },
  setCurrentUserEmail(email: string) {
    localStorage.setItem(CURRENT_USER_KEY, email);
  },
  getCurrentUserEmail(): string | null {
    return localStorage.getItem(CURRENT_USER_KEY);
  },
  logout() {
    localStorage.removeItem(CURRENT_USER_KEY);
  },

  // Files
  getFiles(email: string): FileRecord[] {
    return readJSON<FileRecord[]>(filesKey(email), []);
  },
  saveFile(email: string, file: FileRecord) {
    const files = this.getFiles(email);
    const idx = files.findIndex((f) => f.id === file.id);
    if (idx >= 0) files[idx] = file; else files.unshift(file);
    writeJSON(filesKey(email), files);
  },
  getFileById(ownerEmail: string, fileId: string): FileRecord | undefined {
    return this.getFiles(ownerEmail).find((f) => f.id === fileId);
  },

  // Shares
  getShares(): ShareRecord[] {
    return readJSON<ShareRecord[]>(SHARES_KEY, []);
  },
  addShare(share: ShareRecord) {
    const shares = this.getShares();
    shares.unshift(share);
    writeJSON(SHARES_KEY, shares);
  },
  getSharesForUser(recipientEmail: string): ShareRecord[] {
    return this.getShares().filter(
      (s) => s.recipientEmail.toLowerCase() === recipientEmail.toLowerCase()
    );
  },
  getSharesByOwner(ownerEmail: string): ShareRecord[] {
    return this.getShares().filter(
      (s) => s.ownerEmail.toLowerCase() === ownerEmail.toLowerCase()
    );
  },
};

export function genId(prefix = "id"): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}
