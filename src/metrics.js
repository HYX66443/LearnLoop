export function summarizeLearningTrajectory({ session, events }) {
  const phases = events.map(event => event.phase).filter(Boolean)
    .filter((phase, index, history) => phase !== history[index - 1]);
  const hintLevels = events
    .map((event) => event.hintLevel)
    .filter((level) => Number.isInteger(level));
  const hintEscalations = hintLevels.reduce((total, level, index) => {
    if (index === 0) return total;
    return total + (level > hintLevels[index - 1] ? 1 : 0);
  }, 0);
  const turnEvents = events.filter((event) => event.type === "tutor_turn");
  const mastery = session.profile.mastery[session.topic] ?? 0;

  return {
    sessionId: session.id,
    topic: session.topic,
    status: session.status,
    currentPhase: session.phase,
    phases,
    turnCount: session.turnCount,
    eventCount: events.length,
    tutorTurnCount: turnEvents.length,
    maxHintLevel: Math.max(0, ...hintLevels),
    hintEscalations,
    reflectionCompleted: session.status === "completed",
    misconceptionCount: session.profile.misconceptions.length,
    mastery,
    selfExplanationScore: session.profile.selfExplanationScore,
    transcriptLength: session.transcript.length,
    startedAt: session.createdAt,
    updatedAt: session.updatedAt
  };
}
