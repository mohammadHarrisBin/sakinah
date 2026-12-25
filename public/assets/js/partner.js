// Partner enquiry form.
(() => {
  const form = document.getElementById("partner-form-el");
  if (!form) return;

  const statusEl = document.getElementById("partner-status");
  const successEl = document.getElementById("partner-success");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn ? submitBtn.querySelector("span") : null;
  const submitText = submitLabel ? submitLabel.textContent : "";

  function setStatus(message, state) {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.classList.toggle("is-error", state === "error");
    statusEl.classList.toggle("is-ok", state === "ok");
  }

  function setBusy(isBusy) {
    if (!submitBtn) return;
    submitBtn.disabled = isBusy;
    form.setAttribute("aria-busy", String(isBusy));
    if (submitLabel) submitLabel.textContent = isBusy ? "Sending…" : submitText;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("");

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      role: String(data.get("role") || ""),
      area: String(data.get("area") || ""),
      space_details: String(data.get("space_details") || "").trim(),
      website: String(data.get("website") || ""),
    };

    setBusy(true);
    let errorMessage = "We could not send your note. Please check your connection and try again.";

    try {
      const response = await fetch("/api/partner", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      let result = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok || !result.ok) {
        errorMessage = result.error || errorMessage;
        setBusy(false);
        setStatus(errorMessage, "error");
        return;
      }

      form.hidden = true;
      if (successEl) {
        successEl.hidden = false;
        successEl.focus({ preventScroll: true });
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        successEl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    } catch {
      setBusy(false);
      setStatus(errorMessage, "error");
    }
  });
})();
