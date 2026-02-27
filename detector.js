function safeCall(fn, fallback = false) {
  try {
    return typeof fn === "function" ? !!fn() : fallback;
  } catch (error) {
    return fallback;
  }
}

function detectCurrentStep(steps) {
  if (!Array.isArray(steps) || !steps.length) return null;

  for (const step of steps) {
    const visible = safeCall(step.detect, true);
    if (!visible) continue;

    const done = safeCall(step.complete, false);
    if (!done) return step;
  }

  return steps[steps.length - 1] || null;
}

function buildStepState(steps) {
  return (steps || []).map((step) => {
    const visible = safeCall(step.detect, true);
    const done = visible && safeCall(step.complete, false);

    return {
      ...step,
      visible,
      done,
      status: done ? "completed" : visible ? "active" : "pending"
    };
  });
}

window.detectCurrentStep = detectCurrentStep;
window.buildStepState = buildStepState;
