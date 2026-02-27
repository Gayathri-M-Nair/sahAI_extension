const schemeMappings = {
  "pmkisan.gov.in": [
    {
      id: "identity",
      title: "Identity verification",
      detect: () => !!document.querySelector("input[name*='aadhaar' i], input[id*='aadhaar' i], input[placeholder*='aadhaar' i]"),
      complete: () => {
        const field = document.querySelector("input[name*='aadhaar' i], input[id*='aadhaar' i], input[placeholder*='aadhaar' i]");
        return !!field && String(field.value || "").trim().length >= 12;
      },
      instruction: "Enter your Aadhaar number exactly as on your card.",
      nextAction: "Verify the number and proceed to beneficiary details.",
      highlightSelectors: ["input[name*='aadhaar' i], input[id*='aadhaar' i], input[placeholder*='aadhaar' i]"]
    },
    {
      id: "land-record-upload",
      title: "Land record upload",
      detect: () => !!document.querySelector("input[type='file']"),
      complete: () => {
        const fileInputs = Array.from(document.querySelectorAll("input[type='file']"));
        if (!fileInputs.length) return false;
        return fileInputs.every((input) => (input.files && input.files.length > 0) || String(input.value || "").trim().length > 0);
      },
      instruction: "Upload clear land ownership records in the requested format.",
      nextAction: "Confirm uploads and review all details before final submission.",
      highlightSelectors: ["input[type='file']"]
    },
    {
      id: "submit",
      title: "Final submission",
      detect: () => !!document.querySelector("button[type='submit'], input[type='submit']"),
      complete: () => false,
      instruction: "Submit only after every mandatory field is complete.",
      nextAction: "Click Submit and wait for the acknowledgement ID.",
      highlightSelectors: ["button[type='submit'], input[type='submit']"]
    }
  ]
};

function normalizeHost(hostname) {
  return (hostname || "").toLowerCase().replace(/^www\./, "");
}

function getStepsForHost(hostname) {
  const normalized = normalizeHost(hostname);

  if (schemeMappings[normalized]) {
    return schemeMappings[normalized];
  }

  const suffixMatch = Object.keys(schemeMappings).find((key) => normalized.endsWith(key));
  return suffixMatch ? schemeMappings[suffixMatch] : [];
}

window.schemeMappings = schemeMappings;
window.getStepsForHost = getStepsForHost;
