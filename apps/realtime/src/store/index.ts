import { config } from "../config.js";
import { MemorySessionStore } from "./memory.js";
import { RedisSessionStore } from "./redis.js";
import { SessionStore, StoredAnswer, StoredPlayer, StoredSession } from "./types.js";

/**
 * Wraps RedisSessionStore with an automatic fallback to MemorySessionStore
 * whenever Redis is unavailable (e.g., Docker is stopped during local dev),
 * preventing "Connection is closed." errors when creating or joining games.
 */
class ResilientSessionStore implements SessionStore {
  private readonly primary: RedisSessionStore;
  private readonly fallback = new MemorySessionStore();
  private degraded = false;

  constructor(redisUrl: string) {
    this.primary = new RedisSessionStore(redisUrl);
  }

  private async run<T>(
    redisCall: () => Promise<T>,
    memoryCall: () => Promise<T>
  ): Promise<T> {
    if (this.degraded || !this.primary.isReady()) {
      return memoryCall();
    }
    try {
      return await redisCall();
    } catch (err) {
      if (!this.degraded) {
        this.degraded = true;
        console.warn(
          "[Store] Redis unreachable, switching to in-memory session store:",
          err instanceof Error ? err.message : String(err)
        );
      }
      return memoryCall();
    }
  }

  createSession(session: StoredSession): Promise<void> {
    return this.run(
      () => this.primary.createSession(session),
      () => this.fallback.createSession(session)
    );
  }
  getSession(pin: string): Promise<StoredSession | null> {
    return this.run(
      () => this.primary.getSession(pin),
      () => this.fallback.getSession(pin)
    );
  }
  updateSession(pin: string, patch: Partial<StoredSession>): Promise<void> {
    return this.run(
      () => this.primary.updateSession(pin, patch),
      () => this.fallback.updateSession(pin, patch)
    );
  }
  deleteSession(pin: string): Promise<void> {
    return this.run(
      () => this.primary.deleteSession(pin),
      () => this.fallback.deleteSession(pin)
    );
  }
  addPlayer(pin: string, player: StoredPlayer): Promise<void> {
    return this.run(
      () => this.primary.addPlayer(pin, player),
      () => this.fallback.addPlayer(pin, player)
    );
  }
  getPlayer(pin: string, playerId: string): Promise<StoredPlayer | null> {
    return this.run(
      () => this.primary.getPlayer(pin, playerId),
      () => this.fallback.getPlayer(pin, playerId)
    );
  }
  getPlayerByRejoinToken(pin: string, token: string): Promise<StoredPlayer | null> {
    return this.run(
      () => this.primary.getPlayerByRejoinToken(pin, token),
      () => this.fallback.getPlayerByRejoinToken(pin, token)
    );
  }
  getPlayers(pin: string): Promise<StoredPlayer[]> {
    return this.run(
      () => this.primary.getPlayers(pin),
      () => this.fallback.getPlayers(pin)
    );
  }
  updatePlayer(pin: string, playerId: string, patch: Partial<StoredPlayer>): Promise<void> {
    return this.run(
      () => this.primary.updatePlayer(pin, playerId, patch),
      () => this.fallback.updatePlayer(pin, playerId, patch)
    );
  }
  removePlayer(pin: string, playerId: string): Promise<void> {
    return this.run(
      () => this.primary.removePlayer(pin, playerId),
      () => this.fallback.removePlayer(pin, playerId)
    );
  }
  addNickname(pin: string, nickname: string): Promise<boolean> {
    return this.run(
      () => this.primary.addNickname(pin, nickname),
      () => this.fallback.addNickname(pin, nickname)
    );
  }
  removeNickname(pin: string, nickname: string): Promise<void> {
    return this.run(
      () => this.primary.removeNickname(pin, nickname),
      () => this.fallback.removeNickname(pin, nickname)
    );
  }
  isNicknameTaken(pin: string, nickname: string): Promise<boolean> {
    return this.run(
      () => this.primary.isNicknameTaken(pin, nickname),
      () => this.fallback.isNicknameTaken(pin, nickname)
    );
  }
  recordAnswer(pin: string, questionIndex: number, answer: StoredAnswer): Promise<boolean> {
    return this.run(
      () => this.primary.recordAnswer(pin, questionIndex, answer),
      () => this.fallback.recordAnswer(pin, questionIndex, answer)
    );
  }
  getAnswers(pin: string, questionIndex: number): Promise<StoredAnswer[]> {
    return this.run(
      () => this.primary.getAnswers(pin, questionIndex),
      () => this.fallback.getAnswers(pin, questionIndex)
    );
  }
  getAllAnswers(pin: string): Promise<Record<number, StoredAnswer[]>> {
    return this.run(
      () => this.primary.getAllAnswers(pin),
      () => this.fallback.getAllAnswers(pin)
    );
  }
  generateUniquePin(): Promise<string> {
    return this.run(
      () => this.primary.generateUniquePin(),
      () => this.fallback.generateUniquePin()
    );
  }
  isPinActive(pin: string): Promise<boolean> {
    return this.run(
      () => this.primary.isPinActive(pin),
      () => this.fallback.isPinActive(pin)
    );
  }
}

let storeInstance: SessionStore | null = null;

export function getSessionStore(): SessionStore {
  if (storeInstance) {
    return storeInstance;
  }

  if (config.redisUrl) {
    console.log("[Store] Initializing Redis session store with in-memory fallback:", config.redisUrl);
    storeInstance = new ResilientSessionStore(config.redisUrl);
    return storeInstance;
  }

  console.log("[Store] Initializing in-memory session store (development mode)");
  storeInstance = new MemorySessionStore();
  return storeInstance;
}

export * from "./types.js";
