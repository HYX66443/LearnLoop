import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createSession } from "./domain.js";

export class SessionConflictError extends Error {
  constructor() {
    super("session changed while processing the request");
  }
}

export class SessionStore {
  #db;
  #addSession;
  #readSession;
  #updateSession;
  #addEvent;
  #readEvents;
  #countSessions;
  #writeDocument;
  #readDocuments;

  constructor(databasePath = ":memory:") {
    if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
    this.#db = new DatabaseSync(databasePath);
    try {
      this.#db.exec(`
        PRAGMA busy_timeout = 2000;
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          revision INTEGER NOT NULL,
          snapshot TEXT NOT NULL
        ) STRICT;
        CREATE TABLE IF NOT EXISTS session_events (
          session_id TEXT NOT NULL REFERENCES sessions(id),
          sequence INTEGER NOT NULL,
          payload TEXT NOT NULL,
          PRIMARY KEY (session_id, sequence)
        ) STRICT;
        CREATE TABLE IF NOT EXISTS knowledge_documents (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          metadata TEXT NOT NULL
        ) STRICT;
      `);
      this.#addSession = this.#db.prepare("INSERT INTO sessions VALUES (?, 0, ?)");
      this.#readSession = this.#db.prepare("SELECT revision, snapshot FROM sessions WHERE id = ?");
      this.#updateSession = this.#db.prepare(`
        UPDATE sessions SET revision = revision + 1, snapshot = ?
        WHERE id = ? AND revision = ?
      `);
      this.#addEvent = this.#db.prepare("INSERT INTO session_events VALUES (?, ?, ?)");
      this.#readEvents = this.#db.prepare(
        "SELECT payload FROM session_events WHERE session_id = ? ORDER BY sequence"
      );
      this.#countSessions = this.#db.prepare("SELECT COUNT(*) AS total FROM sessions");
      this.#readDocuments = this.#db.prepare("SELECT * FROM knowledge_documents ORDER BY rowid");
      this.#writeDocument = this.#db.prepare(`
        INSERT INTO knowledge_documents (id, title, content, metadata) VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title, content = excluded.content, metadata = excluded.metadata
      `);
    } catch (error) {
      this.#db.close();
      throw error;
    }
  }

  create(input) {
    const session = createSession(input);
    this.#transaction(() => {
      this.#addSession.run(session.id, JSON.stringify(session));
      this.#recordEvent(session, 0, { type: "session_created" });
    });
    return session;
  }

  load(id) {
    const row = this.#readSession.get(id);
    return row ? { session: JSON.parse(row.snapshot), revision: row.revision } : null;
  }

  save(session, expectedRevision, event) {
    const snapshot = { ...session, updatedAt: new Date().toISOString() };
    return this.#transaction(() => {
      const { changes } = this.#updateSession.run(JSON.stringify(snapshot), session.id, expectedRevision);
      if (changes !== 1) throw new SessionConflictError();
      this.#recordEvent(snapshot, expectedRevision + 1, event);
      return snapshot;
    });
  }

  replay(id) {
    return this.#transaction(() => {
      const current = this.load(id);
      if (!current) return null;
      const events = this.#readEvents.all(id).map(({ payload }) => JSON.parse(payload));
      return { session: current.session, events };
    });
  }

  count() {
    return this.#countSessions.get().total;
  }

  readDocuments() {
    return this.#readDocuments.all().map(row => ({ ...row, metadata: JSON.parse(row.metadata) }));
  }

  saveDocuments(documents) {
    this.#transaction(() => {
      for (const { id, title, content, metadata } of documents) {
        this.#writeDocument.run(id, title, content, JSON.stringify(metadata));
      }
    });
  }

  close() {
    this.#db.close();
  }

  #recordEvent(session, sequence, event) {
    const payload = {
      ...event,
      sequence,
      at: session.updatedAt,
      phase: session.phase,
      hintLevel: session.hintLevel,
      turn: session.turnCount,
      transcriptLength: session.transcript.length
    };
    this.#addEvent.run(session.id, sequence, JSON.stringify(payload));
  }

  #transaction(operation) {
    this.#db.exec("BEGIN");
    try {
      const result = operation();
      this.#db.exec("COMMIT");
      return result;
    } catch (error) {
      this.#db.exec("ROLLBACK");
      throw error;
    }
  }
}
