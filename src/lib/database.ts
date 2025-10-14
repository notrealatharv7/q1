/**
 * @fileOverview This file defines the storage provider interface and provides an in-memory implementation.
 * To use a different storage solution (e.g., MongoDB), create a new class that implements
 * the `StorageProvider` interface and export an instance of it as the `storageProvider`.
 */
import {nanoid} from 'nanoid';
import fs from 'fs/promises';
import path from 'path';

export type ContentType = 'text' | 'file';

export interface SharedContent {
  type: ContentType;
  content: string; // Text content or base64 encoded file
  filename?: string;
  mimetype?: string;
  senderName: string;
}

interface StoredItem extends SharedContent {
  expiresAt: number;
}

const EXPIRY_DURATION = 24 * 60 * 60 * 1000; // 24 hours
const ACCESS_CODE_FILE = '.access_code.txt';
const DEFAULT_ACCESS_CODE = 'STUDENT456';

/**
 * Defines the contract for a storage provider.
 * Implement this interface to connect a different database like MongoDB.
 */
export interface StorageProvider {
  /**
   * Stores content and returns a unique ID.
   * @param item The content to store.
   * @returns A promise that resolves to the unique ID for the stored content.
   */
  setContent(item: SharedContent): Promise<string>;

  /**
   * Retrieves content by its ID.
   * @param id The ID of the content to retrieve.
   * @returns A promise that resolves to the content, or null if not found or expired.
   */
  getContent(id: string): Promise<SharedContent | null>;

  /**
   * Sets the student access code.
   * @param code The new access code.
   * @returns A promise that resolves when the code is set.
   */
  setAccessCode(code: string): Promise<void>;

  /**
   * Retrieves the student access code.
   * @returns A promise that resolves to the current access code.
   */
  getAccessCode(): Promise<string>;
}

// --- In-Memory Storage Implementation (Default) ---
// The access code is now stored on the file system to persist across instances.

class InMemoryStorage implements StorageProvider {
  private storage = new Map<string, StoredItem>();
  private accessCodeFilePath = path.join(process.cwd(), ACCESS_CODE_FILE);

  constructor() {
    // Periodically clean up expired items.
    setInterval(() => {
      const now = Date.now();
      for (const [id, item] of this.storage.entries()) {
        if (now > item.expiresAt) {
          this.storage.delete(id);
        }
      }
    }, 60 * 60 * 1000); // every hour
  }

  async setContent(item: SharedContent): Promise<string> {
    const id = nanoid(8);
    const expiresAt = Date.now() + EXPIRY_DURATION;
    this.storage.set(id, {...item, expiresAt});
    return id;
  }

  async getContent(id: string): Promise<SharedContent | null> {
    const item = this.storage.get(id);

    if (!item) {
      return null;
    }

    if (Date.now() > item.expiresAt) {
      this.storage.delete(id);
      return null;
    }

    return {
      type: item.type,
      content: item.content,
      filename: item.filename,
      mimetype: item.mimetype,
      senderName: item.senderName,
    };
  }

  async setAccessCode(code: string): Promise<void> {
    try {
      await fs.writeFile(this.accessCodeFilePath, code, 'utf8');
    } catch (error) {
        console.error('Failed to write access code to file:', error);
        // Fallback or error handling
    }
  }

  async getAccessCode(): Promise<string> {
     try {
      const data = await fs.readFile(this.accessCodeFilePath, 'utf8');
      return data.trim();
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, create it with the default code
        await this.setAccessCode(DEFAULT_ACCESS_CODE);
        return DEFAULT_ACCESS_CODE;
      }
      console.error('Failed to read access code from file:', error);
      return DEFAULT_ACCESS_CODE; // Fallback to default
    }
  }
}

/**
 * The single instance of the storage provider used throughout the application.
 *
 * TO CONNECT MONGODB:
 * 1. Create a `MongoDbStorage` class that implements `StorageProvider`.
 * 2. Implement the `setContent` and `getContent` methods using the MongoDB driver.
 * 3. Replace the line below to export an instance of your new class:
 *    export const storageProvider = new MongoDbStorage();
 */
export const storageProvider: StorageProvider = new InMemoryStorage();
