// A process has an id, arrival time and burst time. Times are whole units.
// A slice describes one continuous part of the Gantt chart.
function slice(process, start, end, queue, decision, reason) {
  return {
    id: process.id, start, end,
    ready: queue.map(p => p.id),
    decision, reason
  };
}

function idle(start, end) {
  return slice({id: "Idle"}, start, end, [], "Wait",
    `No process is ready. The next arrival is at t = ${end}.`);
}

function byArrival(a, b) {
  return a.arrival - b.arrival || a.id - b.id;
}

function fcfs(processes) {
  const waiting = processes.slice().sort(byArrival);
  const chart = [];
  let time = 0;
  while (waiting.length > 0) {
    const p = waiting.shift();
    if (time < p.arrival) {
      chart.push(idle(time, p.arrival));
      time = p.arrival;
    }
    const ready = waiting.filter(other => other.arrival <= time);
    chart.push(slice(p, time, time + p.burst, ready, "Run to completion",
      `P${p.id} arrived at t = ${p.arrival} and is first in the queue.`));
    time += p.burst;
  }
  return chart;
}

// SJF runs a whole burst. SRTF can switch when a new process arrives.
function shortest(processes, preemptive) {
  const jobs = processes.map(p => ({...p, left: p.burst}));
  const chart = [];
  let time = 0;
  while (jobs.some(p => p.left > 0)) {
    const ready = jobs.filter(p => p.left > 0 && p.arrival <= time);
    const future = jobs.filter(p => p.arrival > time);
    const nextArrival = Math.min(...future.map(p => p.arrival)); // Infinity if none
    if (ready.length === 0) {
      chart.push(idle(time, nextArrival));
      time = nextArrival;
      continue;
    }
    ready.sort((a, b) => a.left - b.left || byArrival(a, b));
    const p = ready.shift();
    let duration = p.left;
    if (preemptive) duration = Math.min(p.left, nextArrival - time);

    const last = chart[chart.length - 1];
    if (last && last.id === p.id) {
      // Same winner after an arrival. Extend the existing bar.
      last.end += duration;
    } else {
      const old = jobs.find(job => last && job.id === last.id);
      let decision = preemptive ? "Dispatch" : "Run to completion";
      let reason = `P${p.id} has the shortest available burst (${p.left} units).`;
      if (preemptive) reason = `P${p.id} has the least time left (${p.left} units).`;
      if (ready.length && ready[0].left === p.left) {
        reason += " Ties use arrival time, then input order.";
      }
      if (old && old.left > 0) {
        decision = "Preempt P" + old.id;
        reason = `At t = ${time}, P${p.id} needs ${p.left} units. P${old.id} has ${old.left} left, so SRTF switches to P${p.id}.`;
      }
      chart.push(slice(p, time, time + duration, ready, decision, reason));
    }
    time += duration;
    p.left -= duration;
  }
  return chart;
}

function roundRobin(processes, quantum) {
  if (!Number.isInteger(quantum) || quantum < 1) throw Error("Invalid quantum");
  const future = processes.map(p => ({...p, left: p.burst})).sort(byArrival);
  const queue = [];
  const chart = [];
  let time = 0;

  function admitArrivals() {
    while (future.length && future[0].arrival <= time) {
      queue.push(future.shift());
    }
  }

  while (future.length || queue.length) {
    admitArrivals();
    if (queue.length === 0) {
      chart.push(idle(time, future[0].arrival));
      time = future[0].arrival;
      continue;
    }
    const p = queue.shift();
    const duration = Math.min(quantum, p.left);
    const decision = duration === p.left ? "Finish slice" : "Use full quantum";
    const reason = `P${p.id} is first. Run for min(${quantum}, ${p.left}) = ${duration}.`;
    chart.push(slice(p, time, time + duration, queue, decision, reason));
    time += duration;
    p.left -= duration;
    admitArrivals(); // Include arrivals exactly at the slice boundary.
    if (p.left > 0) queue.push(p);
  }
  return chart;
}

function schedule(processes, algorithm, quantum) {
  let chart;
  if (algorithm === "FCFS") chart = fcfs(processes);
  if (algorithm === "SJF") chart = shortest(processes, false);
  if (algorithm === "SRTF") chart = shortest(processes, true);
  if (algorithm === "RR") chart = roundRobin(processes, quantum);

  const rows = [];
  let totalWaiting = 0;
  let totalTurnaround = 0;
  for (const p of processes) {
    const runs = chart.filter(s => s.id === p.id);
    const completion = runs[runs.length - 1].end;
    const turnaround = completion - p.arrival;
    const waiting = turnaround - p.burst;
    rows.push({...p, completion, waiting, turnaround});
    totalWaiting += waiting;
    totalTurnaround += turnaround;
  }
  return {
    algorithm, chart, rows,
    waiting: totalWaiting / processes.length,
    turnaround: totalTurnaround / processes.length
  };
}
