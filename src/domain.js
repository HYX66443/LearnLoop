/**
 * @typedef {Object} LearnerProfile
 * @property {Record<string, number>} mastery
 * @property {string[]} misconceptions
 * @property {number} selfExplanationScore
 */

/**
 * @typedef {Object} LearningSession
 * @property {string} id
 * @property {string} learnerId
 * @property {string} topic
 * @property {string} objective
 * @property {string} problem
 * @property {string} phase
 * @property {number} hintLevel
 * @property {number} turnCount
 * @property {LearnerProfile} profile
 * @property {{role: string, content: string, phase: string}[]} transcript
 * @property {string} status
 */

const now = () => new Date().toISOString();

export function createSession({ learnerId, topic, objective, problem }) {
  if (!learnerId || !topic || !objective || !problem) {
    throw new Error("learnerId, topic, objective and problem are required");
  }

  const session = {
    id: `session-${crypto.randomUUID()}`,
    learnerId,
    topic,
    objective,
    problem,
    phase: "elicit",
    hintLevel: 0,
    turnCount: 0,
    profile: {
      mastery: {},
      misconceptions: [],
      selfExplanationScore: 0
    },
    transcript: [],
    status: "active",
    createdAt: now(),
    updatedAt: now()
  };

  session.transcript.push({
    role: "assistant",
    phase: session.phase,
    content: `我们先不急着找答案。你会怎样拆解这个问题：${problem}`
  });

  return session;
}

export function cloneSession(session) {
  return structuredClone(session);
}
