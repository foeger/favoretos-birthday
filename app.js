import { EVENT_CONFIG, SUPABASE_CONFIG } from "./config.js";

/* =========================================================
   1. RENDERIZAÇÃO AUTOMÁTICA DOS PNGs ORIGINAIS (PRANCHAS)
========================================================= */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function initSprites() {
  const canvases = document.querySelectorAll("canvas.sprite-art");
  if (canvases.length === 0) return;

  const sheets = {};
  try {
    const [sheet1, sheet2] = await Promise.all([
      loadImage("./assets/ilustracoes-1.png"),
      loadImage("./assets/ilustracoes-2.png"),
    ]);
    sheets["1"] = sheet1;
    sheets["2"] = sheet2;
  } catch {
    return;
  }

  canvases.forEach((canvas) => {
    const sheetKey = canvas.dataset.sheet;
    const cropStr = canvas.dataset.crop;
    const sourceImg = sheets[sheetKey];
    if (!sourceImg || !cropStr) return;

    const [fx, fy, fw, fh] = cropStr.split(",").map(Number);
    const sx = Math.round(fx * sourceImg.naturalWidth);
    const sy = Math.round(fy * sourceImg.naturalHeight);
    const sw = Math.round(fw * sourceImg.naturalWidth);
    const sh = Math.round(fh * sourceImg.naturalHeight);

    canvas.width = sw;
    canvas.height = sh;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);
    }
  });
}

/* =========================================================
   2. ANIMAÇÕES SUAVES DE ENTRADA
========================================================= */
function initRevealAnimations() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14 }
  );

  items.forEach((el) => observer.observe(el));
}

/* =========================================================
   3. CONTAGEM REGRESSIVA & CALENDÁRIO
========================================================= */
async function resolveEventYear() {
  if (!SUPABASE_CONFIG.url.includes("SEU-PROJETO")) {
    try {
      const response = await fetch(
        `${SUPABASE_CONFIG.url}/rest/v1/event_settings?select=confirmed_year&id=eq.1`,
        {
          headers: {
            apikey: SUPABASE_CONFIG.anonKey,
            Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
          },
        }
      );

      if (response.ok) {
        const rows = await response.json();
        const yearFromDb = rows?.[0]?.confirmed_year;
        if (Number.isInteger(yearFromDb) && yearFromDb >= 2026) {
          return yearFromDb;
        }
      }
    } catch {
      // Usa fallback de config.js caso o banco ainda não esteja conectado
    }
  }

  if (Number.isInteger(EVENT_CONFIG.year) && EVENT_CONFIG.year >= 2026) {
    return EVENT_CONFIG.year;
  }

  return null;
}

function padTwo(value) {
  return String(value).padStart(2, "0");
}

function buildEventDates(year) {
  const mm = padTwo(EVENT_CONFIG.month);
  const dd = padTwo(EVENT_CONFIG.day);
  const hh = padTwo(EVENT_CONFIG.hour);
  const min = padTwo(EVENT_CONFIG.minute);

  const startIso = `${year}-${mm}-${dd}T${hh}:${min}:00${EVENT_CONFIG.timezoneOffset}`;
  const startDate = new Date(startIso);
  const endDate = new Date(startDate.getTime() + 6 * 60 * 60 * 1000);
  return { startDate, endDate };
}

function formatUtcForCalendar(date) {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function initCalendarButtons(confirmedYear) {
  const toggleBtn = document.getElementById("add-calendar-btn");
  const menu = document.getElementById("calendar-menu");
  const gcalLink = document.getElementById("gcal-link");
  const icsBtn = document.getElementById("ics-download-btn");
  const note = document.getElementById("calendar-note");

  if (!confirmedYear) {
    toggleBtn.addEventListener("click", () => {
      note.textContent = "O botão de calendário será liberado assim que o ano oficial for confirmado.";
      note.hidden = false;
    });
    return;
  }

  const { startDate, endDate } = buildEventDates(confirmedYear);
  const startUtc = formatUtcForCalendar(startDate);
  const endUtc = formatUtcForCalendar(endDate);

  const gcalParams = new URLSearchParams({
    action: "TEMPLATE",
    text: EVENT_CONFIG.title,
    dates: `${startUtc}/${endUtc}`,
    details: EVENT_CONFIG.description,
    location: `${EVENT_CONFIG.locationName}, ${EVENT_CONFIG.address}`,
  });

  gcalLink.href = `https://calendar.google.com/calendar/render?${gcalParams.toString()}`;

  toggleBtn.addEventListener("click", () => {
    menu.hidden = !menu.hidden;
  });

  icsBtn.addEventListener("click", () => {
    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Favoretos Birthday//Convite Digital//PT-BR",
      "BEGIN:VEVENT",
      `UID:favoretos-birthday-${confirmedYear}@convite`,
      `DTSTAMP:${formatUtcForCalendar(new Date())}`,
      `DTSTART:${startUtc}`,
      `DTEND:${endUtc}`,
      `SUMMARY:${EVENT_CONFIG.title}`,
      `DESCRIPTION:${EVENT_CONFIG.description}`,
      `LOCATION:${EVENT_CONFIG.locationName} - ${EVENT_CONFIG.address}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `favoretos-birthday-${confirmedYear}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

async function initCountdown() {
  const activeBox = document.getElementById("countdown-active");
  const pendingBox = document.getElementById("countdown-pending");
  const yearLabel = document.getElementById("confirmed-year-label");

  const confirmedYear = await resolveEventYear();
  initCalendarButtons(confirmedYear);

  if (!confirmedYear) {
    activeBox.hidden = true;
    pendingBox.hidden = false;
    return;
  }

  pendingBox.hidden = true;
  activeBox.hidden = false;
  yearLabel.textContent = `Ano confirmado: ${confirmedYear}`;
  yearLabel.hidden = false;

  const { startDate } = buildEventDates(confirmedYear);
  const elDays = document.getElementById("cd-days");
  const elHours = document.getElementById("cd-hours");
  const elMinutes = document.getElementById("cd-minutes");
  const elSeconds = document.getElementById("cd-seconds");

  function updateClock() {
    const diff = startDate.getTime() - Date.now();
    if (diff <= 0) {
      elDays.textContent = "00";
      elHours.textContent = "00";
      elMinutes.textContent = "00";
      elSeconds.textContent = "00";
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    elDays.textContent = padTwo(days);
    elHours.textContent = padTwo(hours);
    elMinutes.textContent = padTwo(minutes);
    elSeconds.textContent = padTwo(seconds);
  }

  updateClock();
  setInterval(updateClock, 1000);
}

/* =========================================================
   4. FORMULÁRIO DE RSVP REAL
========================================================= */
function initRsvpForm() {
  const form = document.getElementById("rsvp-form");
  const nameInput = document.getElementById("guest-name");
  const confirmCheckbox = document.getElementById("guest-confirm");
  const nameError = document.getElementById("name-error");
  const confirmError = document.getElementById("confirm-error");
  const submitBtn = document.getElementById("rsvp-submit-btn");
  const submitBtnText = submitBtn.querySelector(".btn-text");
  const feedback = document.getElementById("rsvp-feedback");

  let isSubmitting = false;

  const heroBtn = document.getElementById("hero-rsvp-btn");
  if (heroBtn) {
    heroBtn.addEventListener("click", () => {
      setTimeout(() => nameInput.focus({ preventScroll: true }), 550);
    });
  }

  function showFeedback(message, type) {
    feedback.textContent = message;
    feedback.className = `form-feedback ${type === "success" ? "is-success" : "is-error"}`;
    feedback.hidden = false;
  }

  function normalizeName(value) {
    return value.trim().replace(/\s+/g, " ");
  }

  function validate() {
    let valid = true;
    nameError.textContent = "";
    confirmError.textContent = "";

    const cleanName = normalizeName(nameInput.value);
    if (cleanName.length < 3 || !cleanName.includes(" ")) {
      nameError.textContent = "Por favor, informe seu nome completo (nome e sobrenome).";
      valid = false;
    }

    if (!confirmCheckbox.checked) {
      confirmError.textContent = "Marque a opção de confirmação para enviar sua resposta.";
      valid = false;
    }

    return { valid, cleanName };
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    feedback.hidden = true;
    const { valid, cleanName } = validate();
    if (!valid) return;

    const storageKey = `rsvp_sent_${cleanName.toLowerCase()}`;
    if (localStorage.getItem(storageKey)) {
      showFeedback(
        "Presença confirmada! 💕 Estamos muito felizes em celebrar esse momento com você!",
        "success"
      );
      return;
    }

    if (SUPABASE_CONFIG.url.includes("SEU-PROJETO")) {
      showFeedback(
        "O sistema de confirmações ainda não foi conectado ao servidor. Configure config.js antes de publicar.",
        "error"
      );
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtnText.textContent = "Enviando confirmação...";

    try {
      const response = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/submit-rsvp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        },
        body: JSON.stringify({
          fullName: cleanName,
          confirmed: true,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Não foi possível registrar sua confirmação agora.");
      }

      localStorage.setItem(storageKey, new Date().toISOString());
      form.reset();
      showFeedback(
        "Presença confirmada! 💕 Estamos muito felizes em celebrar esse momento com você!",
        "success"
      );
    } catch (error) {
      showFeedback(
        error.message || "Ops! Ocorreu uma falha ao enviar. Tente novamente em alguns instantes.",
        "error"
      );
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtnText.textContent = "Confirmar presença";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSprites();
  initRevealAnimations();
  initCountdown();
  initRsvpForm();
});