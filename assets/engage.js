(function () {
  "use strict";

  const form = document.getElementById("engage-form");
  const result = document.getElementById("engage-result");
  const config = window.BB_ENGAGE_CONFIG || {};
  const actions = document.getElementById("workspace-actions");
  const formLink = document.getElementById("google-form-link");
  const bookingLink = document.getElementById("booking-link");
  const status = document.getElementById("workspace-status");

  const validWorkspaceUrl = value => {
    if (typeof value !== "string") return false;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && ["docs.google.com", "calendar.google.com"].includes(url.hostname);
    } catch (_) {
      return false;
    }
  };

  const enabled = [];
  if (validWorkspaceUrl(config.googleFormUrl)) {
    formLink.href = config.googleFormUrl;
    formLink.target = "_blank";
    enabled.push(formLink);
  } else {
    formLink.hidden = true;
  }
  if (validWorkspaceUrl(config.appointmentScheduleUrl)) {
    bookingLink.href = config.appointmentScheduleUrl;
    bookingLink.target = "_blank";
    enabled.push(bookingLink);
  } else {
    bookingLink.hidden = true;
  }
  if (enabled.length) {
    actions.hidden = false;
    status.textContent = bookingLink.hidden
      ? "Consultation scheduling is arranged after your inquiry is reviewed."
      : "Choose an available consultation time in Google Calendar.";
  }

  if (!form) return;
  const clearDraft = () => result.replaceChildren();
  form.addEventListener("input",clearDraft);
  document.querySelectorAll("[data-tier]").forEach(link=>link.addEventListener("click",()=>{
    form.elements.tier.value=link.dataset.tier;
    form.elements.service.value="Quantitative Research Validation";
    clearDraft();
    form.elements.name.focus({preventScroll:true});
  }));
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const fields = [
      ["Name", "name"], ["Organization", "organization"], ["Business email", "email"],
      ["Role or title", "role"], ["Engagement interest", "service"], ["Service to quote", "tier"], ["Timeline", "timeline"],
      ["Jurisdiction", "jurisdiction"], ["Business objective", "objective"],
    ];
    const body = fields.map(([label, key]) => `${label}: ${data.get(key) || ""}`).join("\n");
    const link = document.createElement("a");
    link.className = "btn primary";
    link.textContent = "Open email draft →";
    link.href = `mailto:ceo@blaquebaux.com?subject=${encodeURIComponent("Institutional engagement inquiry")}&body=${encodeURIComponent(body)}`;
    result.replaceChildren(link);
  });
}());
