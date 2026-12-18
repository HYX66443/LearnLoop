import { cloneSession } from "./domain.js";

const signals = {
  uncertain: ["不知道", "不会", "不确定", "没思路", "不太懂", "不知道怎么"],
  answerRequest: ["直接告诉我", "给我答案", "告诉我答案", "标准答案", "直接解答"],
  correct: ["所以答案是", "我算出", "我认为应该", "结论是", "验证后是"],
  partial: ["我觉得", "可能", "先", "然后", "因为", "应该"]
};

function includesAny(text, words) {
  return words.some((word) => text.includes(word));
}

export function inferSignal(message) {
  const normalized = message.trim();
  if (!normalized) return "uncertain";
  if (includesAny(normalized, signals.answerRequest)) return "answer_request";
  if (includesAny(normalized, signals.uncertain)) return "uncertain";
  if (includesAny(normalized, signals.correct)) return "reasoned";
  if (includesAny(normalized, signals.partial) || normalized.length > 8) return "partial";
  return "uncertain";
}

function response(session, phase, content, nextAction) {
  session.phase = phase;
  session.transcript.push({ role: "assistant", phase, content });
  return {
    session,
    assistant: { phase, content, nextAction },
    event: {
      type: "tutor_turn",
      phase,
      hintLevel: session.hintLevel,
      turn: session.turnCount
    }
  };
}

function updateProfile(session, signal, message) {
  if (signal === "uncertain") {
    session.profile.misconceptions.push("无法把问题拆成可验证的中间步骤");
  }
  if (signal === "reasoned") {
    session.profile.mastery[session.topic] = Math.min(1, (session.profile.mastery[session.topic] ?? 0) + 0.2);
    session.profile.selfExplanationScore = Math.min(1, session.profile.selfExplanationScore + 0.2);
  }
  if (message.length > 20) {
    session.profile.selfExplanationScore = Math.min(1, session.profile.selfExplanationScore + 0.1);
  }
  session.profile.misconceptions = [...new Set(session.profile.misconceptions)];
}

export function nextTurn(originalSession, message, options = {}) {
  const session = cloneSession(originalSession);
  if (session.status !== "active") throw new Error("session is not active");
  if (typeof message !== "string" || !message.trim()) throw new Error("message is required");

  const signal = options.signal ?? inferSignal(message);
  session.turnCount += 1;
  session.transcript.push({ role: "student", phase: session.phase, content: message });
  updateProfile(session, signal, message);

  if (signal === "answer_request") {
    session.hintLevel = Math.max(session.hintLevel, 1);
    return response(
      session,
      "probe",
      "我先不直接给出答案。你能指出这个问题中已经确定的量，以及还需要求出的量吗？",
      "state_known_and_unknown"
    );
  }

  if (signal === "uncertain") {
    session.hintLevel = Math.min(4, session.hintLevel + 1);
    if (session.hintLevel === 1) {
      return response(session, "probe", "先找一个最小的已知条件。题目中哪个信息可以作为第一步？", "identify_first_fact");
    }
    if (session.hintLevel === 2) {
      return response(session, "scaffold", "把目标拆成一个更小的问题。完成哪一个中间计算后，你就能继续？", "name_subproblem");
    }
    return response(session, "scaffold", "请尝试写出下一步的表达式，即使你还不确定它是否正确。我们再一起检查每个量的含义。", "write_next_step");
  }

  if (signal === "partial") {
    session.hintLevel = Math.max(1, session.hintLevel);
    return response(session, "probe", "你的思路已经有一个起点。下一步请说明这个步骤为什么能缩小与目标之间的差距。", "justify_step");
  }

  if (signal === "reasoned") {
    if (session.turnCount >= 2) {
      session.phase = "reflect";
      return response(session, "reflect", "现在请用自己的话总结这个方法，并说出它在什么情况下可能失效。", "self_explain_and_bound");
    }
    return response(session, "verify", "你给出了一个候选结论。请用一个简单例子或边界情况验证它。", "verify_with_example");
  }

  return response(session, "probe", "你能把刚才的判断改写成一个可以检查的具体步骤吗？", "make_step_verifiable");
}

export function finishReflection(originalSession, explanation) {
  const session = cloneSession(originalSession);
  if (session.phase !== "reflect") throw new Error("reflection is not ready");
  if (typeof explanation !== "string" || explanation.trim().length < 10) {
    throw new Error("reflection must contain at least 10 characters");
  }
  session.transcript.push({ role: "student", phase: "reflect", content: explanation });
  session.profile.selfExplanationScore = Math.min(1, session.profile.selfExplanationScore + 0.3);
  session.profile.mastery[session.topic] = Math.min(1, (session.profile.mastery[session.topic] ?? 0) + 0.3);
  session.phase = "complete";
  session.status = "completed";
  session.transcript.push({
    role: "assistant",
    phase: "complete",
    content: "这轮学习已完成。下一轮可以用一个变式问题检验迁移能力。"
  });
  return {
    session,
    assistant: { phase: "complete", content: "这轮学习已完成。下一轮可以用一个变式问题检验迁移能力。", nextAction: "practice_variant" },
    event: { type: "session_completed", mastery: session.profile.mastery[session.topic] }
  };
}
