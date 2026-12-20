import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_CONFIG } from "./config.js";

const supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("admin-login-form");
const loginError = document.getElementById("login-error");
const guestTbody = document.getElementById("guest-tbody");
const totalCount = document.getElementById("total-count");
const searchInput = document.getElementById("search-guest");
const exportBtn = document.getElementById("export-csv-btn");
const logoutBtn = document.getElementById("logout-btn");
const yearForm = document.getElementById("year-form");
const yearInput = document.getElementById("event-year-input");
const yearSaveStatus = document.getElementById("year-save-status");

let allGuests = [];

function formatDateTime(isoString) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(isoString));
}

function renderTable(filterText = "") {
  const term = filterText.trim().toLowerCase();
  const filtered = allGuests.filter((g) => g.full_name.toLowerCase().includes(term));

  guestTbody.textContent = "";
  totalCount.textContent = `${allGuests.length} ${allGuests.length === 1 ? "confirmado" : "confirmados"}`;

  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.textContent = "Nenhuma confirmação encontrada.";
    tr.appendChild(td);
    guestTbody.appendChild(tr);
    return;
  }

  filtered.forEach((guest, index) => {
    const tr = document.createElement("tr");

    const tdIdx = document.createElement("td");
    tdIdx.textContent = String(index + 1);

    const tdName = document.createElement("td");
    tdName.textContent = guest.full_name;

    const tdStatus = document.createElement("td");
    tdStatus.textContent = guest.confirmed ? "Confirmado" : "Pendente";

    const tdDate = document.createElement("td");
    tdDate.textContent = formatDateTime(guest.created_at);

    tr.append(tdIdx, tdName, tdStatus, tdDate);
    guestTbody.appendChild(tr);
  });
}

async function loadDashboardData() {
  const [{ data: guests, error: guestsError }, { data: settings }] = await Promise.all([
    supabase.from("rsvps").select("id, full_name, confirmed, created_at").order("created_at", { ascending: false }),
    supabase.from("event_settings").select("confirmed_year").eq("id", 1).maybeSingle(),
  ]);

  if (guestsError) {
    loginError.textContent = "Sem permissão ou erro ao carregar a lista.";
    return;
  }

  allGuests = guests || [];
  renderTable(searchInput.value);

  if (settings?.confirmed_year) {
    yearInput.value = settings.confirmed_year;
  }
}

async function checkSession() {
  const { data } = await supabase.auth.getSession();
  const hasSession = Boolean(data?.session);

  loginSection.hidden = hasSession;
  dashboardSection.hidden = !hasSession;

  if (hasSession) {
    await loadDashboardData();
  }
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    loginError.textContent = "Credenciais inválidas. Verifique seu e-mail e senha.";
    return;
  }

  await checkSession();
});

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  allGuests = [];
  await checkSession();
});

searchInput.addEventListener("input", () => renderTable(searchInput.value));

yearForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  yearSaveStatus.textContent = "";

  const parsedYear = Number.parseInt(yearInput.value, 10);
  if (!Number.isInteger(parsedYear) || parsedYear < 2026 || parsedYear > 2035) {
    yearSaveStatus.textContent = "Informe um ano válido.";
    return;
  }

  const { error } = await supabase
    .from("event_settings")
    .upsert({ id: 1, confirmed_year: parsedYear });

  yearSaveStatus.textContent = error ? "Erro ao salvar." : "Ano atualizado no site!";
});

exportBtn.addEventListener("click", () => {
  const header = "Nome Completo,Status,Data de Confirmacao\n";
  const rows = allGuests
    .map((g) => {
      const safeName = `"${g.full_name.replace(/"/g, '""')}"`;
      const status = g.confirmed ? "Confirmado" : "Pendente";
      const dateStr = `"${formatDateTime(g.created_at)}"`;
      return `${safeName},${status},${dateStr}`;
    })
    .join("\n");

  const blob = new Blob(["\uFEFF" + header + rows], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "confirmados-favoretos-birthday.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

checkSession();