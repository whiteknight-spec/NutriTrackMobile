import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Keep individual SecureStore entries well below the ~2048-byte native limit,
// accounting for multi-byte UTF-8 characters.
const CHUNK_CHAR_LIMIT = 500;

function sanitizeKey(key) {
  return String(key).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function getChunkKey(baseKey, index) {
  return `${baseKey}.chunk.${index}`;
}

function splitIntoChunks(value) {
  const chunks = [];
  for (let i = 0; i < value.length; i += CHUNK_CHAR_LIMIT) {
    chunks.push(value.slice(i, i + CHUNK_CHAR_LIMIT));
  }
  return chunks;
}

async function deleteNativeChunks(baseKey, count) {
  const removals = [];
  for (let i = 0; i < count; i += 1) {
    removals.push(SecureStore.deleteItemAsync(getChunkKey(baseKey, i)));
  }
  await Promise.all(removals);
}

async function readManifestCount(baseKey) {
  const raw = await SecureStore.getItemAsync(baseKey);
  if (raw == null) return { raw: null, chunkCount: 0 };

  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.__chunks === "number" && parsed.__chunks > 0) {
      return { raw, chunkCount: parsed.__chunks };
    }
  } catch {
    // Non-JSON or single-entry string value stored directly
  }

  return { raw, chunkCount: 0 };
}

/**
 * Cross-platform auth storage adapter for Supabase:
 * - Web: uses window.localStorage safely when DOM is present
 * - Native (iOS / Android): uses encrypted expo-secure-store with chunking
 *   and seamless one-time migration from legacy AsyncStorage sessions.
 */
export const secureStorage = {
  async getItem(key) {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    }

    const baseKey = sanitizeKey(key);
    const { raw, chunkCount } = await readManifestCount(baseKey);

    if (chunkCount > 0) {
      const chunkPromises = [];
      for (let i = 0; i < chunkCount; i += 1) {
        chunkPromises.push(SecureStore.getItemAsync(getChunkKey(baseKey, i)));
      }
      const parts = await Promise.all(chunkPromises);
      if (parts.some((part) => part == null)) {
        return null;
      }
      return parts.join("");
    }

    if (raw != null) {
      return raw;
    }

    // One-time migration from legacy unencrypted AsyncStorage session
    const legacyValue = await AsyncStorage.getItem(key);
    if (legacyValue != null) {
      await this.setItem(key, legacyValue);
      await AsyncStorage.removeItem(key);
    }
    return legacyValue;
  },

  async setItem(key, value) {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.localStorage) return;
      window.localStorage.setItem(key, value);
      return;
    }

    const baseKey = sanitizeKey(key);
    const { chunkCount: previousChunks } = await readManifestCount(baseKey);

    if (value.length <= CHUNK_CHAR_LIMIT) {
      await SecureStore.setItemAsync(baseKey, value);
      if (previousChunks > 0) {
        await deleteNativeChunks(baseKey, previousChunks);
      }
      return;
    }

    const chunks = splitIntoChunks(value);
    await Promise.all(
      chunks.map((chunk, index) => SecureStore.setItemAsync(getChunkKey(baseKey, index), chunk))
    );
    await SecureStore.setItemAsync(baseKey, JSON.stringify({ __chunks: chunks.length }));

    if (previousChunks > chunks.length) {
      for (let i = chunks.length; i < previousChunks; i += 1) {
        await SecureStore.deleteItemAsync(getChunkKey(baseKey, i));
      }
    }
  },

  async removeItem(key) {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.localStorage) return;
      window.localStorage.removeItem(key);
      return;
    }

    const baseKey = sanitizeKey(key);
    const { chunkCount } = await readManifestCount(baseKey);
    if (chunkCount > 0) {
      await deleteNativeChunks(baseKey, chunkCount);
    }
    await SecureStore.deleteItemAsync(baseKey);
    await AsyncStorage.removeItem(key);
  },
};
