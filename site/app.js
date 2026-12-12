// 1. Shared labels, sample data and small HTML helpers
const cpuNames = ["FCFS", "SJF", "SRTF", "RR"];
const strategies = ["First Fit", "Best Fit", "Worst Fit"];
const policies = ["FIFO", "Optimal", "LRU"];
const labels = {
  All: "Compare All", SJF: "SJF (Non-Preemptive)",
  SRTF: "SJF (Preemptive / SRTF)", RR: "Round Robin"
};
const sampleJobs = [
  {id: 1, arrival: 0, burst: 8},
  {id: 2, arrival: 1, burst: 4},
  {id: 3, arrival: 2, burst: 9},
  {id: 4, arrival: 3, burst: 5}
];
const sampleBlocks = [100, 500, 200, 300, 600];
const sampleRequests = [212, 417, 112, 426];
const samplePages = [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1];

function get(id) {
  // Shortcut to find an element on the page by its id.
  return document.getElementById(id);
}

function icon(name) {
  // Returns the HTML for one of the small icons.
  return `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
}

function pid(id) {
  // Turns a process number into a label like P1 (or Idle).
  return id === "Idle" ? "Idle" : "P" + id;
}

function marker(id) {
  // Makes the colored P1, P2... tag used in the tables and charts.
  return `<span class="pid color${id}" data-pid="${id}">${pid(id)}</span>`;
}

function panel(title, body, hint = "") {
  // Wraps a title and its content in a card box.
  return `<article><div class="title"><h2>${title}</h2><span>${hint}</span></div>${body}</article>`;
}

// One header row and one row header per record. A null cell means unavailable.
function table(name, headings, rows, style = "") {
  // Builds an HTML table from a list of headings and rows.
  let html = `<div class="scroll"><table class="${style}" aria-label="${name}"><thead><tr>`;
  for (const heading of headings) html += `<th scope="col">${heading}</th>`;
  html += "</tr></thead><tbody>";
  for (const row of rows) {
    html += `<tr ${row.attributes || ""}><th scope="row">${row[0]}</th>`;
    for (const value of row.slice(1)) html += `<td>${value ?? "–"}</td>`;
    html += "</tr>";
  }
  return html + "</tbody></table></div>";
}

function previewMenu() {
  // Draws the small preview charts on the main menu cards.
  const chart = schedule(sampleJobs, "SJF").chart;
  get("miniCpu").innerHTML = timeline(chart, chart.at(-1).end, "SJF", true);
  const best = allocate(sampleBlocks, sampleRequests, "Best Fit");
  get("miniMem").innerHTML = blocksGraphic(best, sampleBlocks, 4, true);
  const fifo = replacePages(3, samplePages.slice(0, 7), "FIFO");
  let grid = "";
  for (const s of fifo.steps) {
    let column = `<b>${s.page}</b>`;
    for (let i = 0; i < 3; i++) {
      const changed = !s.hit && s.frame === i + 1;
      column += `<span class="${changed ? "loaded" : ""}">${s.frames[i] ?? "–"}</span>`;
    }
    grid += `<span class="miniColumn">${column}<i class="${s.hit ? "hit" : "fault"}">${s.hit ? "H" : "F"}</i></span>`;
  }
  get("miniPages").innerHTML = grid;
}

// 2. Each module keeps its own validated inputs, results and playback positions.
const modules = ["cpu", "mem", "pages"];
const runs = {};
let active = "menu";
let timer = null;

function switchModule(id) {
  // Shows the chosen screen (menu, CPU, memory or pages) and hides the others.
  pause();
  if (document.body.classList.contains("present")) presentation(false);
  active = id;
  for (const section of document.querySelectorAll("main > section")) {
    section.hidden = section.id !== id;
  }
  for (const tab of document.querySelectorAll("nav button")) {
    const current = tab.getAttribute("aria-controls") === id;
    tab.setAttribute("aria-selected", current);
    tab.tabIndex = current ? 0 : -1;
  }
  document.querySelector("header").hidden = id === "ended";
  const selected = document.querySelector("nav [aria-selected=true]");
  if (selected) selected.focus();
  window.scrollTo(0, 0);
}

function addProcess(arrival = "", burst = "") {
  // Adds one row to the process table with an arrival box and a burst box.
  const id = get("processRows").rows.length + 1;
  const row = get("processRows").insertRow();
  row.innerHTML = `<th scope="row">${marker(id)}</th>
    <td><input aria-label="P${id} arrival" inputmode="numeric" value="${arrival}" placeholder="0"></td>
    <td><input aria-label="P${id} burst" inputmode="numeric" value="${burst}"></td>`;
}

// Typing 10 passes through 1. Remember hidden rows until the next reset.
const savedRows = [];

function resizeProcesses() {
  // Adds or removes rows so the table matches the process count.
  const count = Number(get("count").value);
  if (!Number.isInteger(count) || count < 1 || count > 10) return;
  const body = get("processRows");
  while (body.rows.length > count) {
    const index = body.rows.length - 1;
    const fields = body.rows[index].querySelectorAll("input");
    savedRows[index] = [fields[0].value, fields[1].value];
    body.deleteRow(-1);
  }
  while (body.rows.length < count) {
    const old = savedRows[body.rows.length] || ["", ""];
    addProcess(old[0], old[1]);
  }
}

function showQuantum() {
  // Only shows the quantum box when Round Robin or Compare All is picked.
  const choice = get("cpuChoice").value;
  get("quantumField").hidden = choice !== "All" && choice !== "RR";
}

function clearRun(id) {
  // Clears the old results and error messages for a screen.
  pause();
  delete runs[id];
  const screen = get(id);
  screen.querySelector(".results").innerHTML = "";
  screen.querySelector(".tools").hidden = true;
  screen.querySelector(".context").textContent = "";
  screen.querySelector(".error").textContent = "";
  screen.querySelector("form").hidden = false;
  for (const field of screen.querySelectorAll("[aria-invalid]")) {
    field.removeAttribute("aria-invalid");
  }
}

function loadInputs(id, example) {
  // Fills the inputs with the example values, or empties them when Clear is pressed.
  clearRun(id);
  if (id === "cpu") {
    get("count").value = example ? sampleJobs.length : "";
    savedRows.length = 0;
    get("processRows").innerHTML = "";
    if (example) {
      for (const job of sampleJobs) addProcess(job.arrival, job.burst);
    }
    get("quantum").value = example ? 4 : "";
    get("cpuChoice").value = "All";
    showQuantum();
  }
  if (id === "mem") {
    get("blocks").value = example ? sampleBlocks.join(", ") : "";
    get("requests").value = example ? sampleRequests.join(", ") : "";
    get("memChoice").value = "All";
  }
  if (id === "pages") {
    get("frames").value = example ? 3 : "";
    get("refs").value = example ? samplePages.join(" ") : "";
  }
}

// 3. Validate the entire text before converting it. Never round an input.
function invalid(field, message) {
  // Marks a box as wrong, moves the cursor to it and stops with an error message.
  field.setAttribute("aria-invalid", "true");
  field.focus();
  throw new Error(message);
}

function integer(field, label, min, max, blankZero = false) {
  // Reads one box and checks that it is a whole number in the allowed range.
  const text = field.value.trim();
  if (!text && blankZero) return 0;
  if (!text) invalid(field, label + " is required.");
  const value = Number(text);
  if (!/^\d+$/.test(text) || value < min || value > max) {
    invalid(field, `${label} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

function numberList(id, label, limit, min, max) {
  // Reads a list like 100, 500, 200 and checks every number in it.
  const field = get(id);
  const text = field.value.trim();
  if (!text) invalid(field, label + " cannot be empty.");
  if (text.length > 4000) invalid(field, label + " exceeds 4,000 characters.");
  if (!/^\d+(?:(?:\s*,\s*|\s+)\d+)*$/.test(text)) {
    invalid(field, label + " needs whole numbers separated by commas or spaces.");
  }
  const values = text.split(/[,\s]+/).map(Number);
  if (values.length > limit) invalid(field, `${label} accepts up to ${limit} entries.`);
  if (values.some(n => n < min || n > max)) {
    invalid(field, `${label} must contain values from ${min} to ${max}.`);
  }
  return values;
}

function readInputs(id) {
  // Reads and checks all the inputs for the current screen and returns them.
  if (id === "cpu") {
    integer(get("count"), "Process count", 1, 10);
    resizeProcesses();
    const jobs = [];
    for (const row of get("processRows").rows) {
      const [a, b] = row.querySelectorAll("input");
      const id = jobs.length + 1;
      const arrival = integer(a, `P${id} arrival`, 0, 1000, true);
      const burst = integer(b, `P${id} burst`, 1, 1000);
      jobs.push({id, arrival, burst});
    }
    const total = jobs.reduce((sum, p) => sum + p.burst, 0);
    if (total > 1000) invalid(get("count"), "Combined burst time exceeds 1,000 units. Reduce the bursts.");
    return {jobs, choice: get("cpuChoice").value, names: cpuNames};
  }
  if (id === "mem") {
    const blocks = numberList("blocks", "Memory blocks", 20, 1, 99999);
    const requests = numberList("requests", "Process sizes", 10, 1, 99999);
    return {blocks, requests, choice: get("memChoice").value, names: strategies};
  }
  const frames = integer(get("frames"), "Frame count", 1, 10);
  const refs = numberList("refs", "Reference string", 200, 0, 9999);
  return {frames, refs, choice: "All", names: policies};
}

// Switching a result tab only computes algorithms missing from this run.
function compute(run, choice) {
  // Runs the selected algorithm(s) and saves the results so they are not run twice.
  const names = choice === "All" ? run.names : [choice];
  if (run.jobs && names.includes("RR")) {
    run.quantum = integer(get("quantum"), "Time quantum", 1, 1000);
  }
  for (const name of names) {
    if (run.data[name]) continue;
    if (run.jobs) run.data[name] = schedule(run.jobs, name, run.quantum);
    if (run.blocks) run.data[name] = allocate(run.blocks, run.requests, name);
    if (run.refs) run.data[name] = replacePages(run.frames, run.refs, name);
  }
  run.choice = choice;
  run.visible = names.map(name => run.data[name]);
  if (run.jobs) {
    run.events = [];
    for (const result of run.visible) {
      for (const part of result.chart) run.events.push({...part, name: result.algorithm});
    }
    run.events.sort((a, b) => a.start - b.start);
    run.length = run.events.length;
  } else {
    run.length = run.visible[0].steps.length;
  }
  run.step = run.positions[choice] ?? run.length - 1;
}

function start(id, choice) {
  // Runs when Run is pressed: reads the inputs, runs the algorithms and shows the results or the error.
  pause();
  const screen = get(id);
  const form = screen.querySelector("form");
  let run;
  try {
    if (choice) {
      run = runs[id];
      get(id + "Choice").value = choice;
      showQuantum();
    } else {
      run = readInputs(id);
      run.data = {};
      run.positions = {};
    }
    compute(run, choice || run.choice);
  } catch (error) {
    form.hidden = false;
    screen.querySelector(".error").textContent = error.message;
    const field = form.querySelector("[aria-invalid]");
    if (field) field.focus();
    document.body.classList.remove("present");
    if (choice) {
      get(id + "Choice").value = choice;
      screen.querySelector(".results").innerHTML = "";
      screen.querySelector(".tools").hidden = true;
    }
    return;
  }
  runs[id] = run;
  form.hidden = true;
  screen.querySelector(".tools").hidden = false;
  screen.querySelector(".error").textContent = "";
  render(run);
  if (choice) {
    const tab = screen.querySelector("[aria-selected=true]");
    tab.focus({preventScroll:true});
    tab.scrollIntoView({block:"nearest", inline:"nearest"});
  }
  window.scrollTo(0, 0);
}

// 4. CPU charts and tables
function contextText(run) {
  // Makes the short line at the top that repeats the inputs that were used.
  if (run.jobs) {
    const list = run.jobs.map(p => `P${p.id} ${p.arrival}/${p.burst}`).join(" · ");
    const quantum = run.quantum ? " · q = " + run.quantum : "";
    return "Arrival / burst (units)   " + list + quantum;
  }
  if (run.blocks) return `Blocks (KB)  ${run.blocks.join(", ")}  ·  Requests (KB)  ${run.requests.join(", ")}`;
  return `${run.frames} frames  ·  ${run.refs.length} references  ·  ${run.refs.join(" ")}`;
}

function timeline(chart, end, name, mini = false, start = 0, printing = false) {
  // Draws one Gantt chart line with a bar for each slice and the time marks under it.
  const span = end - start;
  let bars = "";
  let ticks = "";
  for (const part of chart) {
    const width = 100 * (part.end - part.start) / span;
    const left = 100 * (part.start - start) / span;
    const tag = mini || printing ? "span" : "button";
    const title = `${name} ${pid(part.id)} from ${part.start} to ${part.end}`;
    bars += `<${tag} class="slice color${part.id}" data-pid="${part.id}" data-name="${name}"
      data-time="${part.start}" aria-label="${title}" style="width:${width}%">${pid(part.id)}</${tag}>`;
    ticks += `<span style="left:${left}%">${part.start}</span>`;
  }
  ticks += `<span style="left:100%">${chart.at(-1).end}</span>`;
  return `<span class="line"><span class="track">${bars}</span><span class="ticks">${ticks}</span></span>`;
}

function chartPanel(results, run, printing = false, start = 0, stop = null) {
  // Puts the Gantt chart in a card. With Compare All it lines up all four charts.
  const multiple = results.length > 1;
  const end = stop ?? results[0].chart.at(-1).end;
  let width = 0;
  let rows = "";
  for (const result of results) {
    let parts = result.chart;
    if (printing) {
      parts = parts.filter(p => p.end > start && p.start < end);
      parts = parts.map(p => ({...p, start: Math.max(start, p.start), end: Math.min(end, p.end)}));
    }
    for (const part of parts) {
      const size = (part.end - part.start) / (end - start);
      let labelWidth = 31;
      if (part.id === 10 || end >= 1000) labelWidth = 42;
      if (part.id === "Idle") labelWidth = 48;
      width = Math.max(width, labelWidth / size);
    }
    const name = result.algorithm;
    const line = timeline(parts, end, name, false, start, printing);
    if (multiple) {
      const label = name === "RR" ? "RR · q = " + run.quantum : name;
      rows += `<tr><th scope="row">${label}</th><td>${line}</td>
        <td>${result.waiting.toFixed(2)}</td><td>${result.turnaround.toFixed(2)}</td></tr>`;
    } else {
      rows = line;
    }
  }
  if (multiple) {
    rows = `<table class="lanes" aria-label="Aligned Gantt charts">
      <thead><tr><th scope="col">Algorithm</th><th scope="col">Time (units)</th>
      <th scope="col">Avg. wait</th><th scope="col">Avg. turnaround</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  const heading = multiple ? "Gantt comparison" : "Gantt chart";
  const q = results[0].algorithm === "RR" ? ` · Quantum ${run.quantum}` : "";
  const legend = run.jobs.map(p => marker(p.id)).join("");
  const hint = `<span class="legend">${legend}</span> ${start}–${end} units${q}`;
  const chart = `<div class="scroll chart"><div class="plot" style="min-width:${width + (multiple ? 420 : 40)}px">${rows}</div></div>`;
  const decision = printing || multiple ? "" : '<div class="decision"></div>';
  return panel(heading, chart + decision, hint);
}

function cpuSummary(results, run) {
  // Table of the average waiting and turnaround time for each algorithm.
  const best = Math.min(...results.map(r => r.waiting));
  const rows = results.map(r => {
    let name = labels[r.algorithm] || r.algorithm;
    if (r.algorithm === "RR") name += ` (q = ${run.quantum})`;
    if (results.length > 1 && r.waiting === best) name += '<span class="best">Lowest wait</span>';
    return [name, r.waiting.toFixed(2), r.turnaround.toFixed(2)];
  });
  const headings = ["Algorithm", "Average waiting time", "Average turnaround time"];
  return panel("Algorithm summary", table("Average times", headings, rows), "Final · units");
}

function cpuDetails(result, run) {
  // Tables for one algorithm: the times for each process and the list of Gantt intervals.
  const name = labels[result.algorithm] || result.algorithm;
  const headings = ["Process", "Arrival time", "Burst time", "Completion time", "Waiting time", "Turnaround time"];
  const rows = result.rows.map(p => {
    const row = [marker(p.id), p.arrival, p.burst, p.completion, p.waiting, p.turnaround];
    row.attributes = `data-pid="${p.id}" tabindex="0"`;
    return row;
  });
  const average = ["Average", null, null, null, result.waiting.toFixed(2), result.turnaround.toFixed(2)];
  average.attributes = 'class="average"';
  rows.push(average);
  const analysis = table("Process analysis", headings, rows);
  const slices = result.chart.map(s => {
    const row = [marker(s.id), s.start, s.end, s.end - s.start];
    row.attributes = `data-pid="${s.id}" data-name="${result.algorithm}" data-time="${s.start}" tabindex="0"`;
    return row;
  });
  const intervals = table("Gantt intervals", ["Process", "Start", "End", "Duration"], slices);
  return panel("Process analysis", analysis, name + " · Final · units")
    + panel("Gantt intervals", intervals, "Final · units") + cpuSummary([result], run);
}

function cpuDecision(run) {
  // Shows the decision for the selected slice: who runs, the ready queue and why.
  const s = run.events[run.step];
  const queue = s.ready.map(pid).join(" → ") || "–";
  const headings = ["Time", "Running PID", "Ready queue", "Decision", "Reason"];
  const row = [s.start, marker(s.id), queue, s.decision, s.reason];
  if (run.choice === "All") {
    headings.unshift("Algorithm");
    row.unshift(s.name);
  }
  return table("Dispatch at slice start", headings, [row], "explain");
}

// 5. Memory bars use the largest original block as the shared scale.
function blocksGraphic(result, blocks, count, mini = false) {
  // Draws the memory blocks as bars with the processes inside and the free space left.
  const steps = result.steps.slice(0, count);
  const max = Math.max(...blocks);
  const current = steps.at(-1);
  let html = "";
  for (let i = 0; i < blocks.length; i++) {
    const block = i + 1;
    const placed = steps.filter(s => s.block === block);
    let free = blocks[i];
    let segments = "";
    for (const s of placed) {
      free -= s.size;
      const width = 100 * s.size / max;
      const tag = mini ? "span" : "button";
      segments += `<${tag} class="piece color${s.id}" style="width:${width}%"
        data-step="${s.id - 1}" aria-label="P${s.id}, ${s.size} KB in B${block}"><b>P${s.id}</b></${tag}>`;
    }
    segments += `<span class="free" style="width:${100 * free / max}%"></span>`;
    const selected = !mini && current.block === block ? "chosen" : "";
    html += `<span class="blockRow ${selected}">
      <span>B${block} <small>${mini ? "" : blocks[i] + " KB"}</small></span>
      <span class="bar">${segments}</span>${mini ? "" : `<span>${free} KB</span>`}</span>`;
  }
  if (mini) return html;
  const failed = steps.filter(s => !s.block).map(s => marker(s.id));
  return `<div class="blockHeader"><span>Capacity</span><span>Allocation</span><span>Free</span></div>`
    + html + `<div class="failed">Not allocated &nbsp; ${failed.join(" ") || "–"}</div>`;
}

function memoryCharts(results, run, count) {
  // Puts the block diagram for each strategy in a card.
  const legend = run.requests.map((size, i) => marker(i + 1)).join("");
  let diagrams = "";
  for (const result of results) {
    diagrams += `<section><h3>${result.strategy}</h3>${blocksGraphic(result, run.blocks, count)}</section>`;
  }
  const title = results.length === 1 ? "Block allocation" : "Allocation comparison";
  const hint = `<span class="legend">${legend}</span><i class="free"></i> Free · KB`;
  return panel(title, `<div class="diagrams">${diagrams}</div>`, hint);
}

function memorySummary(results) {
  // Table comparing the strategies: allocated, not allocated, used and free memory.
  const headings = ["Strategy", "Allocated count", "Unallocated count", "Used KB", "Free KB", "Largest free segment (KB)"];
  const rows = results.map(r => [r.strategy, r.count, r.steps.length - r.count, r.used, r.totalFree, r.largest]);
  return panel("Strategy analysis", table("Strategy analysis", headings, rows), "Final");
}

function memoryDetails(result, run) {
  // Tables for one strategy: where each process went and what is left in each block.
  const headings = ["Process", "Size (KB)", "Assigned block", "Free before (KB)", "Free after (KB)", "Reason"];
  const rows = result.steps.map((s, index) => {
    const row = [marker(s.id), s.size, s.block ? "B" + s.block : "Not allocated", s.before, s.after, s.reason];
    row.attributes = `data-step="${index}" tabindex="0"`;
    return row;
  });
  const blockRows = run.blocks.map((size, i) => {
    const placed = result.steps.filter(s => s.block === i + 1);
    const list = placed.map(s => marker(s.id)).join(" ") || "–";
    return ["B" + (i + 1), size, list, size - result.free[i], result.free[i]];
  });
  const blockLabels = ["Block", "Original size (KB)", "Allocated processes", "Used (KB)", "Free left (KB)"];
  return panel("Process allocation", table("Allocations", headings, rows, "reasons"), result.strategy + " · Final")
    + panel("Block analysis", table("Blocks", blockLabels, blockRows), "Final");
}

function memoryDecision(run) {
  // Shows the decision for the selected request in each strategy.
  const headings = ["Strategy", "Request", "Decision", "Before (KB)", "After (KB)", "Reason"];
  const rows = run.visible.map(result => {
    const s = result.steps[run.step];
    const action = s.block ? "Assign B" + s.block : "Not allocated";
    return [result.strategy, `P${s.id} · ${s.size} KB`, action, s.before, s.after, s.reason];
  });
  return table("Current allocation", headings, rows, "explain");
}

// 6. Page grids share step numbers. Each column shows the state AFTER access.
function pageSummary(results) {
  // Table of page faults, hits, hit ratio and miss ratio for FIFO, Optimal and LRU.
  const headings = ["Algorithm", "Total references", "Page faults", "Hits", "Hit ratio", "Miss ratio", "Hits / misses"];
  const rows = results.map(r => {
    const bar = `<span class="ratio"><i style="width:${r.hitRatio * 100}%"></i></span>`;
    return [r.algorithm, r.total, r.faults, r.hits, (100 * r.hitRatio).toFixed(2) + "%",
      (100 * r.missRatio).toFixed(2) + "%", bar];
  });
  return panel("Page replacement analysis", table("Hit and miss ratios", headings, rows), "Final");
}

function frameGrid(result, run, first = 0, end = run.refs.length) {
  // Draws the frame table: one column per page reference, showing the frames after it.
  const steps = result.steps.slice(first, end);
  let head = '<th scope="col">Step<br>Page</th>';
  let outcomes = '<th scope="row">Result</th>';
  for (let i = first; i < end; i++) {
    const s = result.steps[i];
    const outcome = s.hit ? "Hit" : "Fault";
    head += `<th scope="col" data-step="${i}"><button aria-label="${result.algorithm} step ${i + 1}, page ${s.page}">
      <small>${i + 1}</small>${s.page}</button></th>`;
    outcomes += `<td data-step="${i}" class="${outcome.toLowerCase()}">${outcome}</td>`;
  }
  let body = "";
  for (let frame = 1; frame <= run.frames; frame++) {
    body += `<tr><th scope="row">Frame ${frame}</th>`;
    for (const [index, s] of steps.entries()) {
      const changed = !s.hit && frame === s.frame;
      const value = s.frames[frame - 1] ?? "–";
      body += `<td data-step="${first + index}" class="${changed ? "loaded" : ""}">${value}</td>`;
    }
    body += "</tr>";
  }
  const size = Math.max(...run.refs) >= 1000 ? 62 : 51;
  const width = 108 + size * steps.length;
  const grid = `<div class="scroll grid"><table aria-label="${result.algorithm} frames" style="min-width:${width}px">
    <thead><tr>${head}</tr></thead><tbody>${body}<tr>${outcomes}</tr></tbody></table></div>`;
  return panel(result.algorithm, grid, `Steps ${first + 1}–${end} · Outline = page loaded`);
}

function pageDecision(run) {
  // Shows what happened at the selected step in each algorithm (hit or fault, and which page left).
  const headings = ["Algorithm", "Step", "Page", "Hit or fault", "Frame", "Evicted page", "Reason"];
  const rows = run.visible.map(r => {
    const s = r.steps[run.step];
    return [r.algorithm, run.step + 1, s.page, s.hit ? "Hit" : "Fault", s.frame, s.evicted, s.reason];
  });
  return table("Page decisions", headings, rows, "explain");
}

// 7. Render a completed run. Playback changes only the selected event.
function resultTabs(run) {
  // Makes the tabs for switching between Compare All and each algorithm.
  if (run.refs) return "";
  let html = '<div class="tabs" role="tablist" aria-label="Results">';
  for (const name of ["All", ...run.names]) {
    const current = name === run.choice;
    html += `<button role="tab" data-choice="${name}" aria-selected="${current}"
      tabindex="${current ? 0 : -1}" aria-controls="${active}Output">${labels[name] || name}</button>`;
  }
  return html + "</div>";
}

function controls(run) {
  // Makes the playback buttons (restart, back, play, next, end) and the step slider.
  return `<div class="playback">
    <button data-action="restart" aria-label="Restart" title="Restart">↺</button>
    <button data-action="prev" aria-label="Previous" title="Previous">‹</button>
    <button data-action="play">Play</button>
    <button data-action="next" aria-label="Next" title="Next">›</button>
    <button data-action="last" aria-label="Jump to end" title="Jump to end">›|</button>
    <input type="range" min="0" max="${run.length - 1}" aria-label="Current step">
    <output></output>
  </div>`;
}

function render(run) {
  // Builds the whole results area for a finished run.
  const screen = get(active);
  const all = run.choice === "All";
  const results = run.visible;
  const eventBox = '<article class="decision" aria-live="polite"></article>';
  let html = resultTabs(run);
  html += `<div id="${active}Output" role="${run.refs ? "region" : "tabpanel"}" aria-label="${run.choice} results">`;
  if (run.jobs) {
    html += controls(run) + chartPanel(results, run);
    if (all) html += cpuSummary(results, run) + eventBox;
    else html += cpuDetails(results[0], run);
  }
  if (run.blocks) {
    html += controls(run) + '<div class="graphics"></div>';
    if (!all) html += memoryDetails(results[0], run);
    html += memorySummary(results) + eventBox;
  }
  if (run.refs) {
    html += pageSummary(results) + controls(run) + eventBox;
    for (const result of results) html += frameGrid(result, run);
  }
  screen.querySelector(".context").textContent = contextText(run);
  screen.querySelector(".results").innerHTML = html + "</div>";
  updateStep(run.step, false);
}

function highlight(id) {
  // Highlights everything that belongs to the selected process.
  for (const item of get(active).querySelectorAll(".results [data-pid]")) {
    item.classList.toggle("related", item.dataset.pid === String(id));
  }
}

function reveal(element, container) {
  // Scrolls a chart sideways so the selected part can be seen.
  const left = element.getBoundingClientRect().left - container.getBoundingClientRect().left;
  if (left < 108 || left + element.offsetWidth > container.clientWidth) {
    container.scrollLeft += left - container.clientWidth / 2;
  }
}

function updateStep(index, follow = true) {
  // Moves to a step: updates the slider, the highlighted part and the decision box.
  const screen = get(active);
  const run = runs[active];
  run.step = index;
  run.positions[run.choice] = index;
  screen.querySelector("output").textContent = `Step ${index + 1} / ${run.length}`;
  screen.querySelector("input[type=range]").value = index;
  screen.querySelector("[data-action=prev]").disabled = index === 0;
  screen.querySelector("[data-action=next]").disabled = index === run.length - 1;
  screen.querySelector("[data-action=play]").disabled = run.length === 1;
  const decision = screen.querySelector(".decision");
  if (run.jobs) {
    const s = run.events[index];
    const selector = `[data-name="${s.name}"][data-time="${s.start}"]`;
    for (const item of screen.querySelectorAll(".selected")) item.classList.remove("selected");
    for (const item of screen.querySelectorAll(selector)) item.classList.add("selected");
    decision.innerHTML = cpuDecision(run);
    highlight(follow ? s.id : null);
    if (follow) reveal(screen.querySelector(selector), screen.querySelector(".chart"));
  }
  if (run.blocks) {
    screen.querySelector(".graphics").innerHTML = memoryCharts(run.visible, run, index + 1);
    decision.innerHTML = memoryDecision(run);
  }
  if (run.refs) decision.innerHTML = pageDecision(run);
  if (!run.jobs) {
    for (const cell of screen.querySelectorAll("[data-step]")) {
      cell.classList.toggle("selected", Number(cell.dataset.step) === index);
    }
  }
  if (run.refs && follow) {
    for (const grid of screen.querySelectorAll(".grid")) reveal(grid.querySelector(".selected"), grid);
  }
}

function pause() {
  // Stops the playback.
  clearInterval(timer);
  timer = null;
  const button = get(active).querySelector("[data-action=play]");
  if (button) button.textContent = "Play";
}

function playback(action) {
  // Handles the playback buttons. Play moves forward one step every 1.8 seconds.
  const run = runs[active];
  const playing = timer !== null;
  pause();
  if (action === "prev") updateStep(run.step - 1);
  if (action === "next") updateStep(run.step + 1);
  if (action === "restart") updateStep(0);
  if (action === "last") updateStep(run.length - 1);
  if (action === "play" && !playing) {
    if (run.step === run.length - 1) updateStep(0);
    get(active).querySelector("[data-action=play]").textContent = "Pause";
    timer = setInterval(() => {
      updateStep(run.step + 1);
      if (run.step === run.length - 1) pause();
    }, 1800);
  }
}

function presentation(on) {
  // Turns presentation mode (bigger view for the projector) on or off.
  document.body.classList.toggle("present", on);
  get(active).querySelector(".presentButton").innerHTML = icon("expand") + (on ? "Restore" : "Present");
  get(active).querySelector("form").hidden = true;
}

function selectItem(target) {
  // When a bar, row or cell is clicked, jumps to that step.
  const item = target.closest("[data-time], [data-step], [data-pid]");
  if (!item) return;
  const run = runs[active];
  pause();
  if (item.hasAttribute("data-time")) {
    const index = run.events.findIndex(s => s.name === item.dataset.name && s.start === Number(item.dataset.time));
    updateStep(index);
  } else if (item.hasAttribute("data-step")) {
    const piece = item.matches(".piece");
    const strategy = piece ? item.closest("section").querySelector("h3").textContent : "";
    updateStep(Number(item.dataset.step));
    if (piece) {
      for (const group of get(active).querySelectorAll(".diagrams section")) {
        if (group.querySelector("h3").textContent === strategy) group.querySelector(".selected")?.focus({preventScroll:true});
      }
    }
  } else if (run.jobs) {
    highlight(item.dataset.pid);
  }
}

// 8. Bind controls once. Clicks from newly generated rows bubble to results.
function setup(id) {
  // Adds the buttons to a screen and connects its clicks and inputs. Runs once for each screen.
  const screen = get(id);
  const form = screen.querySelector("form");
  const runText = id === "pages" ? "Run All Three" : "Run";
  form.insertAdjacentHTML("beforeend", `<div class="error" role="alert"></div>
    <div class="actions">
      <button class="primary" type="submit">▶ &nbsp;${runText}</button>
      <button type="button" class="example">Load Example</button>
      <button type="button" class="clear">Clear</button>
    </div>`);
  screen.querySelector(".heading").insertAdjacentHTML("beforeend", `<div class="tools" hidden>
    <span class="context"></span>
    <button class="edit">Edit inputs</button>
    <button class="presentButton" aria-label="Presentation mode">${icon("expand")}Present</button>
    <button class="print" aria-label="Print results" title="Print results">${icon("printer")}</button>
  </div>`);
  form.addEventListener("input", event => {
    clearRun(id);
    if (event.target.id === "count") resizeProcesses();
    if (event.target.id === "cpuChoice") showQuantum();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    start(id);
  });
  form.querySelector(".example").onclick = () => loadInputs(id, true);
  form.querySelector(".clear").onclick = () => loadInputs(id, false);
  screen.querySelector(".edit").onclick = () => {
    pause();
    form.hidden = !form.hidden;
    if (!form.hidden) form.querySelector("input").focus();
  };
  screen.querySelector(".presentButton").onclick = () => presentation(!document.body.classList.contains("present"));
  screen.querySelector(".print").onclick = () => window.print();
  const results = screen.querySelector(".results");
  results.onclick = event => {
    const target = event.target;
    if (target.dataset.choice) start(id, target.dataset.choice);
    else if (target.dataset.action) playback(target.dataset.action);
    else selectItem(target);
  };
  results.oninput = event => {
    pause();
    updateStep(Number(event.target.value));
  };
  results.addEventListener("focusin", event => {
    const item = event.target.closest("[data-pid]");
    if (item) highlight(item.dataset.pid);
  });
  results.addEventListener("scroll", event => {
    if (!event.target.matches(".grid")) return;
    for (const grid of results.querySelectorAll(".grid")) {
      grid.scrollLeft = event.target.scrollLeft;
    }
  }, true);
  loadInputs(id, true);
}

document.addEventListener("keydown", event => {
  // Keyboard: Escape leaves presentation mode, Enter selects a row, arrow keys move between tabs.
  const target = event.target;
  if (event.key === "Escape" && document.body.classList.contains("present")) presentation(false);
  if (target.matches("tr[tabindex]") && ["Enter", " "].includes(event.key)) {
    event.preventDefault();
    selectItem(target);
  }
  if (!target.matches("[role=tab]")) return;
  const tabs = Array.from(target.parentElement.children);
  let index = tabs.indexOf(target);
  if (event.key === "ArrowRight") index = (index + 1) % tabs.length;
  else if (event.key === "ArrowLeft") index = (index + tabs.length - 1) % tabs.length;
  else if (event.key === "Home") index = 0;
  else if (event.key === "End") index = tabs.length - 1;
  else return;
  event.preventDefault();
  tabs[index].click();
});

for (const id of modules) setup(id);
for (const tab of document.querySelectorAll("nav button")) {
  tab.onclick = () => switchModule(tab.getAttribute("aria-controls"));
}
for (const card of document.querySelectorAll(".card")) {
  card.onclick = () => switchModule(card.dataset.open);
}
const dialog = document.querySelector("dialog");
for (const exit of document.querySelectorAll(".exit")) {
  exit.onclick = () => {
    pause();
    dialog.showModal();
  };
}
get("cancel").onclick = () => dialog.close();
get("end").onclick = () => {
  dialog.close();
  for (const id of modules) loadInputs(id, false);
  switchModule("ended");
  get("back").focus();
};
get("back").onclick = () => {
  for (const id of modules) loadInputs(id, true);
  switchModule("menu");
};
previewMenu();
switchModule("menu");
document.activeElement.blur();

// 9. Build a separate, light report from the same results only while printing.
function printCharts(results, run) {
  // Splits a long Gantt chart into pieces so it fits on the page when printing.
  const end = results[0].chart.at(-1).end;
  const boundaries = new Set([0, end]);
  for (const result of results) {
    for (const s of result.chart) boundaries.add(s.start);
  }
  const times = Array.from(boundaries).sort((a, b) => a - b);
  let smallest = end;
  for (let i = 1; i < times.length; i++) smallest = Math.min(smallest, times[i] - times[i-1]);
  let columns = 26;
  if (end >= 100 || run.jobs.length === 10) columns = 17;
  const span = smallest * columns;
  let html = "";
  let start = 0;
  while (start < end) {
    const stop = times.filter(t => t <= start + span).at(-1);
    const next = stop > start ? stop : times.find(t => t > start);
    html += chartPanel(results, run, true, start, next);
    start = next;
  }
  return html;
}

window.onbeforeprint = () => {
  // Before printing: builds a clean version of the results for the paper.
  pause();
  const run = runs[active];
  if (!run) return;
  let html = `<h1>OS Simulator · ${get(active).querySelector("h1").textContent}</h1><p>${contextText(run)}</p>`;
  if (run.jobs) {
    const results = cpuNames.map(name => run.data[name]).filter(Boolean);
    if (results.length > 1) html += printCharts(results, run) + cpuSummary(results, run);
    for (const result of results) {
      const title = labels[result.algorithm] || result.algorithm;
      html += `<section class="sheet"><h2>${title}</h2>` + printCharts([result], run) + cpuDetails(result, run) + "</section>";
    }
  }
  if (run.blocks) {
    const results = strategies.map(name => run.data[name]).filter(Boolean);
    html += memorySummary(results);
    for (const r of results) {
      html += '<section class="sheet">' + memoryCharts([r], run, run.length) + memoryDetails(r, run) + "</section>";
    }
  }
  if (run.refs) {
    html += pageSummary(run.visible);
    const limit = Math.max(...run.refs) > 999 ? 16 : 20;
    for (let i = 0; i < run.refs.length; i += limit) {
      for (const r of run.visible) html += frameGrid(r, run, i, Math.min(i + limit, run.length));
    }
  }
  get("paper").innerHTML = html;
  document.body.classList.add("printing");
};
window.onafterprint = () => {
  // After printing: removes the printing version again.
  get("paper").innerHTML = "";
  document.body.classList.remove("printing");
};
