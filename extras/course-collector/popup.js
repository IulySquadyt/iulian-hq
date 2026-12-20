const STORE_KEY = "courses";
const SETTINGS_KEY = "settings";
const DEFAULT_MARKER = "Finished\\s*\\d+\\s*out\\s*of\\s*\\d+\\s*(lectures|lessons)";

const $ = (id) => document.getElementById(id);
const status = (msg) => { $("status").textContent = msg; setTimeout(() => ($("status").textContent = ""), 3000); };

async function getCourses() {
  const d = await chrome.storage.local.get(STORE_KEY);
  return Object.values(d[STORE_KEY] || {}).sort((a, b) => a.title.localeCompare(b.title));
}

async function render() {
  const courses = await getCourses();
  $("count").textContent = `${courses.length} course${courses.length === 1 ? "" : "s"} saved`;
  const list = $("list");
  list.textContent = "";
  for (const c of courses) {
    const div = document.createElement("div");
    div.textContent = c.title + " ";
    const meta = [c.hours && c.hours + " hrs", c.lectures !== "" && c.lectures !== undefined && `${c.lectures} lectures`].filter(Boolean).join(", ");
    if (meta) {
      const s = document.createElement("span");
      s.textContent = `(${meta})`;
      div.appendChild(s);
    }
    list.appendChild(div);
  }
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToTab(type) {
  const tab = await activeTab();
  if (!tab || !/gamedev\.tv/i.test(tab.url || "")) {
    status("Open your GameDev.tv courses page first.");
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type });
  } catch {
    status("Reload the GameDev.tv page, then try again.");
  }
  render();
}

$("scroll").onclick = async () => { status("Scrolling… keep this tab open."); await sendToTab("autoScroll"); status("Done scrolling."); };
$("scan").onclick = async () => { await sendToTab("scanNow"); status("Scanned."); };

$("copy").onclick = async () => {
  const text = (await getCourses()).map((c) => [c.title, c.type, c.hours && c.hours + " hrs", c.level, c.lectures !== "" && `${c.lectures} lectures`].filter(Boolean).join(" | ")).join("\n");
  await navigator.clipboard.writeText(text);
  status("Copied — paste it into the chat.");
};

$("csv").onclick = async () => {
  const rows = [["Title", "Type", "Hours", "Level", "Lectures", "URL"]];
  for (const c of await getCourses()) rows.push([c.title, c.type, c.hours, c.level, c.lectures, c.url]);
  download("gamedevtv-courses.csv", rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
};

$("json").onclick = async () => {
  download("gamedevtv-courses.json", JSON.stringify(await getCourses(), null, 2), "application/json");
};

$("clear").onclick = async () => {
  if (!confirm("Delete all saved courses?")) return;
  await chrome.storage.local.set({ [STORE_KEY]: {} });
  render();
};

async function loadSettings() {
  const s = (await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] || {};
  $("enabled").checked = s.enabled !== false;
  $("pattern").value = s.marker || DEFAULT_MARKER;
}

$("save").onclick = async () => {
  try { new RegExp($("pattern").value); } catch { status("That pattern isn't a valid regex."); return; }
  await chrome.storage.local.set({ [SETTINGS_KEY]: { enabled: $("enabled").checked, marker: $("pattern").value } });
  status("Saved.");
};
$("reset").onclick = async () => {
  await chrome.storage.local.set({ [SETTINGS_KEY]: { enabled: true, marker: DEFAULT_MARKER } });
  loadSettings();
  status("Reset.");
};

chrome.storage.onChanged.addListener(render);
loadSettings();
render();
