import { cloneSession } from "./domain.js";
import { finishReflection, inferSignal, nextTurn } from "./engine.js";
import { createProviderFromEnv } from "./provider.js";
import { SessionStore } from "./store.js";
import { summarizeLearningTrajectory } from "./metrics.js";
import { KnowledgeBase } from "./knowledge.js";
import { localEncoder, EMBEDDING_MODEL } from "./embeddings.js";

function providerFailure(error) {
  if (error.name === "TimeoutError" || error.name === "AbortError") return "timeout";
  if (error.status === 429) return "rate_limit";
  if (error.status === 401 || error.status === 403) return "authentication";
  if (error instanceof SyntaxError) return "invalid_output";
  return "unavailable";
}

function withProviderContent(result, generated) {
  const session = cloneSession(result.session);
  const reply = {
    content: generated.content,
    provider: generated.provider,
    guardrailTriggered: generated.guardrailTriggered
  };
  if (generated.fallbackReason) reply.fallbackReason = generated.fallbackReason;
  Object.assign(session.transcript.at(-1), reply);
  return {
    ...result,
    session,
    assistant: { ...result.assistant, ...reply }
  };
}

export class TutorRuntime {
  constructor({ store = new SessionStore(), provider = createProviderFromEnv(), knowledge,
    hybrid = process.env.LEARNLOOP_HYBRID === "1" } = {}) {
    this.store = store;
    this.provider = provider;
    this.knowledge = knowledge ?? new KnowledgeBase([], store, hybrid ? localEncoder() : null);
  }

  createSession(input) {
    return this.store.create(input);
  }

  getSession(id) {
    return this.store.load(id)?.session ?? null;
  }

  getReplay(id) {
    const replay = this.store.replay(id);
    return replay ? { ...replay, metrics: summarizeLearningTrajectory(replay) } : null;
  }

  getMetrics(id) {
    return this.getReplay(id)?.metrics ?? null;
  }

  async nextTurn(id, message, options = {}) {
    const current = this.store.load(id);
    if (!current) throw new Error("session not found");
    const policyResult = nextTurn(current.session, message, options);
    const { topic } = current.session;
    let retrieval = await this.retrieve(`${topic} ${message}`, { limit: 3 });
    // A generic request for help can dilute a one-term topic such as 递归.
    if (!retrieval.results.length && ["uncertain", "answer_request"].includes(options.signal ?? inferSignal(message))) {
      retrieval = retrieval.fallback
        ? { ...retrieval, results: this.searchKnowledge(topic, { limit: 3 }) }
        : await this.retrieve(topic, { limit: 3 });
    }
    const { results: sources, ...retrievalInfo } = retrieval;
    policyResult.event.retrieval = retrievalInfo;
    const started = performance.now();
    let generated;
    try {
      generated = await this.provider.generate({
        session: policyResult.session,
        history: current.session.transcript,
        studentMessage: message,
        policy: policyResult,
        sources
      });
    } catch (error) {
      generated = {
        content: policyResult.assistant.content,
        provider: `${this.provider.name}-fallback`,
        guardrailTriggered: false,
        fallbackReason: providerFailure(error)
      };
    }
    if (this.provider.model) {
      policyResult.event.model = this.provider.model;
      policyResult.event.generationMs = Math.round(performance.now() - started);
    }
    const result = withProviderContent(policyResult, generated);
    result.assistant.sources = sources;
    const evidence = sources.map(({ metadata, ...source }) => source);
    result.session.transcript.at(-1).sources = evidence;
    result.session = this.store.save(result.session, current.revision, {
      ...result.event,
      nextAction: result.assistant.nextAction,
      provider: result.assistant.provider,
      guardrailTriggered: result.assistant.guardrailTriggered,
      fallbackReason: result.assistant.fallbackReason,
      sources: evidence.map(({ snippet, ...reference }) => reference)
    });
    return result;
  }

  finishReflection(id, explanation) {
    const current = this.store.load(id);
    if (!current) throw new Error("session not found");
    const result = finishReflection(current.session, explanation);
    result.session = this.store.save(result.session, current.revision, result.event);
    return result;
  }

  health() {
    return {
      status: "ok",
      provider: this.provider.name,
      model: this.provider.model,
      retrieval: this.knowledge.encoder ? "hybrid" : "bm25",
      sessions: this.store.count(),
      knowledgeDocuments: this.knowledge.count()
    };
  }

  addKnowledgeDocument(document) {
    return this.knowledge.addDocument(document);
  }

  addKnowledgeDocuments(documents) {
    return this.knowledge.addDocuments(documents);
  }

  searchKnowledge(query, options) {
    return this.knowledge.search(query, options);
  }

  async retrieve(query, options) {
    if (this.knowledge.encoder) {
      try {
        const { hybrid } = await this.knowledge.compare(query, options);
        return { mode: "hybrid", model: EMBEDDING_MODEL, results: hybrid };
      } catch (error) {
        const fallback = error.name === "TimeoutError" ? "embedding_timeout" : "embedding_unavailable";
        return { mode: "bm25", fallback, results: this.searchKnowledge(query, options) };
      }
    }
    return { mode: "bm25", results: this.searchKnowledge(query, options) };
  }
}
