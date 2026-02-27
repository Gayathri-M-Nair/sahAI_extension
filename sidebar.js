function createSidebar() {
  if (document.getElementById("nexagov-sidebar")) return;

  const sidebar = document.createElement("aside");
  sidebar.id = "nexagov-sidebar";

  sidebar.innerHTML = `
    <h2>NexaGov Assistant</h2>
    <p id="nexa-status">Analyzing this portal...</p>
    <div id="nexa-instruction" class="nexa-step"></div>
  `;

  document.body.appendChild(sidebar);
}

function updateAssistantView(model) {
  const status = document.getElementById("nexa-status");
  const instruction = document.getElementById("nexa-instruction");

  if (!status || !instruction) return;

  status.textContent = model.statusText || "Guidance active.";
  instruction.innerHTML = `
    <div class="nexa-step-title">What to do now</div>
    <div>${model.finalInstruction || model.nextAction || "Move your pointer over a field or button for guidance."}</div>
  `;
}

window.createSidebar = createSidebar;
window.updateAssistantView = updateAssistantView;
