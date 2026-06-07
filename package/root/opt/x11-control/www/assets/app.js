const $ = (selector) => document.querySelector(selector);
let csrf = "";
let refreshTimer;

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`/cgi-bin/${path}`, { ...options, headers, credentials: "same-origin" });
  const data = await response.json().catch(() => ({ ok: false, error: "服务返回异常" }));
  if (response.status === 401) showLogin();
  if (!response.ok || !data.ok) throw new Error(data.error || "请求失败");
  return data;
}

function showLogin() {
  clearInterval(refreshTimer);
  $("#app-view").classList.add("hidden");
  $("#login-view").classList.remove("hidden");
}

function showApp() {
  $("#login-view").classList.add("hidden");
  $("#app-view").classList.remove("hidden");
}

function toast(message, danger = false) {
  const el = $("#toast");
  el.textContent = message;
  el.className = `toast${danger ? " danger-toast" : ""}`;
  setTimeout(() => el.classList.add("hidden"), 3200);
}

function numeric(value) {
  const match = String(value).match(/-?\d+/);
  return match ? Number(match[0]) : null;
}

function renderSensors(container, items, kind) {
  container.innerHTML = "";
  const names = {
    "CPU Temp": "CPU 温度",
    "PCH Temp": "芯片组温度",
    "System Temp": "系统温度",
    "Peripheral Temp": "外设区域温度",
    "VcpuVRM Temp": "CPU 供电温度",
    "FAN1": "风扇 1",
    "FAN2": "风扇 2",
    "FAN3": "风扇 3",
    "FAN4": "风扇 4",
    "FANA": "风扇 A",
    "FANB": "风扇 B"
  };
  items.filter((item) => !/no reading/i.test(item.value)).forEach((item) => {
    const el = document.createElement("div");
    el.className = "sensor-card";
    const value = numeric(item.value);
    el.innerHTML = `<span>${escapeHtml(names[item.name] || item.name)}</span><strong>${value ?? "—"}</strong><small>${kind === "fan" ? "RPM" : "°C"}</small>`;
    container.appendChild(el);
  });
}

function escapeHtml(value) {
  const el = document.createElement("span");
  el.textContent = value;
  return el.innerHTML;
}

async function refresh() {
  try {
    const data = await api("status");
    showApp();
    csrf = data.csrf;
    $("#ipmi-host").textContent = data.host;
    $("#connection-dot").classList.toggle("online", data.connected);
    $("#connection-label").textContent = data.connected ? "IPMI 在线" : "IPMI 离线";
    const labels = { on: "运行中", off: "已关机", unreachable: "无法连接", unknown: "状态未知" };
    $("#power-state").textContent = labels[data.power] || labels.unknown;
    $("#power-icon").className = `power-icon ${data.power}`;
    renderSensors($("#fan-sensors"), data.fans, "fan");
    renderSensors($("#temp-sensors"), data.temperatures, "temp");
    if (Array.isArray(data.fanZones)) {
      data.fanZones.forEach((value, zone) => {
        const slider = $(`#zone${zone}`);
        if (slider && Number.isFinite(value) && document.activeElement !== slider) {
          slider.value = value;
          $(`#zone${zone}-value`).textContent = `${value}%`;
        }
      });
    }
    const fanValues = data.fans.map((x) => numeric(x.value)).filter((x) => x !== null);
    const temps = data.temperatures.map((x) => numeric(x.value)).filter((x) => x !== null);
    $("#avg-fan").textContent = fanValues.length ? Math.round(fanValues.reduce((a, b) => a + b, 0) / fanValues.length).toLocaleString() : "—";
    $("#max-temp").textContent = temps.length ? `${Math.max(...temps)}°` : "—";
    $("#updated-at").textContent = `更新于 ${new Date().toLocaleTimeString("zh-CN", { hour12: false })}`;
  } catch (error) {
    if (!$("#app-view").classList.contains("hidden")) toast(error.message, true);
  }
}

async function postAction(params) {
  params.csrf = csrf;
  const body = new URLSearchParams(params);
  const data = await api("action", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  toast(data.message);
  setTimeout(refresh, 1200);
  loadAudit();
}

async function loadAudit() {
  try {
    const data = await api("audit");
    $("#audit-log").textContent = data.entries.length ? data.entries.slice().reverse().join("\n") : "暂无记录";
  } catch {}
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const loginForm = event.currentTarget;
  $("#login-error").textContent = "";
  const form = new FormData(loginForm);
  try {
    await api("login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form)
    });
    loginForm.reset();
    await refresh();
    await loadAudit();
    refreshTimer = setInterval(refresh, 15000);
  } catch (error) {
    $("#login-error").textContent = error.message;
  }
});

$("#logout-btn").addEventListener("click", async () => {
  await api("logout", { method: "POST" }).catch(() => {});
  csrf = "";
  showLogin();
});

$("#refresh-btn").addEventListener("click", refresh);

document.querySelectorAll('input[type="range"]').forEach((input) => {
  const output = $(`#${input.id}-value`);
  input.addEventListener("input", () => { output.textContent = `${input.value}%`; });
});

document.querySelectorAll("[data-zone]").forEach((button) => {
  button.addEventListener("click", () => {
    const zone = button.dataset.zone;
    const percent = $(`#zone${zone}`).value;
    postAction({ action: "fan", zone, percent });
  });
});

document.querySelectorAll("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    const preset = button.dataset.preset;
    postAction({ action: "preset", preset });
  });
});

document.querySelectorAll("[data-power]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.power;
    const extra = action === "power_off" ? "\n这会立即断电，可能造成数据损坏。" : "";
    if (confirm(`确认执行“${button.textContent}”？${extra}`)) postAction({ action });
  });
});

refresh().then(() => {
  if (!$("#app-view").classList.contains("hidden")) {
    loadAudit();
    refreshTimer = setInterval(refresh, 15000);
  }
}).catch(showLogin);
