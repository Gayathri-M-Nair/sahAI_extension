(function () {
  if (window.self !== window.top) return;

  const host = location.hostname;
  let analysisScheduled = false;
  let pointerScheduled = false;
  let lastPointerEvent = null;
  let hoverElement = null;
  let pointerModel = {
    label: "",
    finalInstruction: "Move your pointer over a field or button for guidance."
  };

  const INTERACTIVE_SELECTOR = "button, a, input, select, textarea, label, [role='button'], [onclick], [tabindex], li";

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  }

  function normalizeText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function getRequiredFields() {
    const selectors = [
      "input[required]",
      "select[required]",
      "textarea[required]",
      "input[aria-required='true']",
      "select[aria-required='true']",
      "textarea[aria-required='true']"
    ];

    const nodes = Array.from(document.querySelectorAll(selectors.join(",")));
    return nodes.filter((node) => isVisible(node) && !node.closest("#nexagov-sidebar"));
  }

  function isFieldFilled(field) {
    if (!field) return true;

    if (field.type === "checkbox" || field.type === "radio") {
      return field.checked;
    }

    if (field.tagName === "SELECT") {
      return String(field.value || "").trim().length > 0;
    }

    if (field.type === "file") {
      return (field.files && field.files.length > 0) || String(field.value || "").trim().length > 0;
    }

    return String(field.value || "").trim().length > 0;
  }

  function getFieldLabel(field) {
    if (!field) return "this field";

    const id = field.getAttribute("id");
    if (id) {
      const linkedLabel = document.querySelector(`label[for='${CSS.escape(id)}']`);
      if (linkedLabel) {
        const txt = normalizeText(linkedLabel.textContent);
        if (txt) return txt;
      }
    }

    const parentLabel = field.closest("label");
    if (parentLabel) {
      const txt = normalizeText(parentLabel.textContent);
      if (txt) return txt;
    }

    return normalizeText(field.getAttribute("aria-label")) ||
      normalizeText(field.getAttribute("placeholder")) ||
      normalizeText(field.getAttribute("name")) ||
      normalizeText(field.innerText) ||
      "this field";
  }

  function clearHighlights() {
    document.querySelectorAll(".nexa-highlight-required").forEach((el) => el.classList.remove("nexa-highlight-required"));
  }

  function highlightRequiredFields(fields) {
    clearHighlights();
    fields.filter((field) => !isFieldFilled(field)).forEach((field) => field.classList.add("nexa-highlight-required"));
  }

  function clearHoverFocus() {
    document.querySelectorAll(".nexa-hover-focus").forEach((el) => el.classList.remove("nexa-hover-focus"));
  }

  function setHoverFocus(el) {
    clearHoverFocus();

    if (!el || !isVisible(el)) {
      hoverElement = null;
      return;
    }

    el.classList.add("nexa-hover-focus");
    hoverElement = el;
  }

  function markCurrentStep(steps, activeStepId) {
    return steps.map((step) => ({
      ...step,
      status: step.id === activeStepId ? "active" : step.status
    }));
  }

  function detectPointerTarget(x, y) {
    const raw = document.elementFromPoint(x, y);
    if (!raw || raw.closest("#nexagov-sidebar")) return null;

    const candidate = raw.closest(INTERACTIVE_SELECTOR);
    if (candidate && candidate.tagName !== "BODY" && candidate.tagName !== "HTML") return candidate;

    if (raw.tagName === "BODY" || raw.tagName === "HTML") return null;
    return raw;
  }

  function generateFinalInstruction(target) {
    if (!target) {
      return "Move your pointer over a field or button for guidance.";
    }

    const label = getFieldLabel(target);
    const lower = label.toLowerCase();

    if (target.matches("input, textarea")) {
      if (/name|full name|applicant name/.test(lower)) return "Fill your name in this field.";
      if (/aadhaar|aadhar|uid/.test(lower)) return "Enter your Aadhaar number in this field.";
      if (/mobile|phone|contact/.test(lower)) return "Enter your mobile number in this field.";
      if (/email/.test(lower)) return "Enter your email ID in this field.";
      if (/dob|birth|date of birth/.test(lower)) return "Enter your date of birth in this field.";
      if (/otp/.test(lower)) return "Enter the OTP received on your registered mobile.";
      if (/address/.test(lower)) return "Fill your address details in this field.";
      if (/city|district/.test(lower)) return "Enter your district or city in this field.";
      return `Fill '${label}' in this field.`;
    }

    if (target.matches("select")) {
      if (/state/.test(lower)) return "Select your state from this dropdown.";
      if (/district/.test(lower)) return "Select your district from this dropdown.";
      if (/language|भाषा|english|hindi|telugu|tamil|bengali|marathi|malayalam|kannada|odia|gujarati|punjabi|assamese|urdu/.test(lower)) {
        return "Select your preferred language to continue.";
      }
      return `Choose an option for '${label}'.`;
    }

    if (target.matches("input[type='file']")) {
      return "Upload the required document in this field.";
    }

    if (target.matches("button, a, input[type='submit'], input[type='button'], [role='button']")) {
      if (/submit|final/.test(lower)) return "Click this only after all required fields are filled.";
      if (/next|continue|proceed|start/.test(lower)) return "Click this to move to the next step.";
      if (/search/.test(lower)) return "Click this to search after filling required filters.";
      if (/verify/.test(lower)) return "Click this to verify the entered details.";
      return `Click '${label}' to continue.`;
    }

    if (target.matches("label")) {
      return `Fill the field related to '${label}'.`;
    }

    return "Review this section and complete the required field before proceeding.";
  }

  function analyzePointerContext(target) {
    return {
      label: target ? getFieldLabel(target) : "",
      finalInstruction: generateFinalInstruction(target)
    };
  }

  function runAssistantAnalysis() {
    const allFields = Array.from(document.querySelectorAll("input, select, textarea"))
      .filter((el) => isVisible(el) && !el.closest("#nexagov-sidebar"));

    const requiredFields = getRequiredFields();
    const pendingRequired = requiredFields.filter((field) => !isFieldFilled(field));

    highlightRequiredFields(requiredFields);

    const steps = (window.getStepsForHost ? window.getStepsForHost(host) : []) || [];
    const stepState = window.buildStepState ? window.buildStepState(steps) : [];
    const active = window.detectCurrentStep ? window.detectCurrentStep(steps) : null;
    const displaySteps = markCurrentStep(stepState, active && active.id);

    window.updateAssistantView({
      statusText: pendingRequired.length
        ? "Guidance active: complete highlighted mandatory fields."
        : "Guidance active: move pointer over a field for instruction.",
      fieldCount: allFields.length,
      pendingRequiredCount: pendingRequired.length,
      currentStage: active ? active.title : "General form assistance",
      nextAction: active ? active.nextAction : "Follow the current field instruction.",
      steps: displaySteps,
      finalInstruction: pointerModel.finalInstruction
    });
  }

  function scheduleAnalysis() {
    if (analysisScheduled) return;
    analysisScheduled = true;

    window.requestAnimationFrame(() => {
      analysisScheduled = false;
      runAssistantAnalysis();
    });
  }

  function isSidebarMutation(mutations) {
    return mutations.every((mutation) => {
      const target = mutation.target;
      return target && target.nodeType === Node.ELEMENT_NODE && target.closest("#nexagov-sidebar");
    });
  }

  function handlePointerMove(event) {
    lastPointerEvent = event;
    if (pointerScheduled) return;

    pointerScheduled = true;
    window.requestAnimationFrame(() => {
      pointerScheduled = false;

      if (!lastPointerEvent) return;

      const target = detectPointerTarget(lastPointerEvent.clientX, lastPointerEvent.clientY);
      if (target !== hoverElement) {
        setHoverFocus(target);
      }

      pointerModel = analyzePointerContext(target);
      scheduleAnalysis();
    });
  }

  function startAssistant() {
    if (!window.createSidebar || !window.updateAssistantView) return;

    window.createSidebar();
    runAssistantAnalysis();

    const observer = new MutationObserver((mutations) => {
      if (isSidebarMutation(mutations)) return;
      scheduleAnalysis();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["required", "aria-required", "disabled", "hidden"]
    });

    document.addEventListener("mousemove", handlePointerMove, { passive: true, capture: true });
    document.addEventListener("input", scheduleAnalysis, true);
    document.addEventListener("change", scheduleAnalysis, true);
    window.addEventListener("hashchange", scheduleAnalysis);
    window.addEventListener("blur", clearHoverFocus);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAssistant, { once: true });
  } else {
    startAssistant();
  }
})();
