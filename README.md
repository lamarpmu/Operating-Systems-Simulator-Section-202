# OS Simulator

Principles of Operating System Project, Fall 2026 (2710)  
Prince Mohammad Bin Fahd University

This simulator compares ten operating system algorithms in the browser. A run records the decisions behind each Gantt interval, memory allocation or page reference. Selecting a step shows the recorded decision alongside the final results.

## Run locally

Open [site/index.html](site/index.html) in a modern browser. Keep the six files in `site/` together. No installation or server is required. To deploy on Netlify, use `site` as the publish directory and leave the build command empty.

## Source files

| File | Responsibility |
|---|---|
| [index.html](site/index.html) | Menu, tabs, forms and confirmation dialog |
| [styles.css](site/styles.css) | Layout, PID colors, charts, responsive and print rules |
| [app.js](site/app.js) | Input validation, module state, result selection, rendering, playback and printing |
| [cpu.js](site/cpu.js) | FCFS, non-preemptive SJF, SRTF, Round Robin and time calculations |
| [memory.js](site/memory.js) | First Fit, Best Fit, Worst Fit and remaining capacity |
| [paging.js](site/paging.js) | FIFO, Optimal and LRU frame updates |
| [tests/algorithms.js](tests/algorithms.js) | Sample results, boundary cases and consistency checks |
| [netlify.toml](netlify.toml) | Static publish directory |

## Execution

[The form handler](site/app.js#L704-L707) prevents a reload and calls `start`. [Input validation](site/app.js#L165-L222) converts the fields into numbers. [The computation loop](site/app.js#L225-L249) calls the appropriate algorithm and caches its result. [Rendering](site/app.js#L555-L579) builds the diagrams and tables. [Playback](site/app.js#L594-L651) selects saved events.

Changing tabs pauses playback and keeps each module’s data. Changing a field clears that module’s previous result. Refreshing the page or confirming Exit clears the session.

## Model assumptions

- CPU scheduling uses one CPU, one burst per process and zero switch overhead. A blank arrival means zero. SJF ties use earlier arrival, then input order. In Round Robin, arrivals at the end of a slice enter the queue before the unfinished process.
- Each memory request needs one contiguous region. Unused block capacity remains available. Equal candidates favor the lowest block number. Failed requests leave the free list unchanged.
- Page policies fill empty frames before replacement. Hits leave FIFO load order unchanged and refresh LRU access times. Optimal looks ahead in the supplied sequence and uses the lowest frame index for ties.

## Example results

| Module | Default workload | Result |
|---|---|---|
| Scheduling | Arrival/burst pairs 0/8, 1/4, 2/9, 3/5 with quantum 4 | Mean waits in time units are FCFS 8.75, SJF 7.75, SRTF 6.50 and Round Robin 11.75. |
| Allocation | Blocks 100, 500, 200, 300, 600 KB and requests 212, 417, 112, 426 KB | Best Fit places all four requests. First Fit and Worst Fit place three each. |
| Paging | Three frames and the 20 references in [the sample](site/app.js#L17) | FIFO has 15 faults, Optimal has 9 and LRU has 12. |

## Tests

With Node.js 18 or newer, run this command from the repository root.

```sh
node tests/algorithms.js
```

The test script runs the same three JavaScript files that the browser loads. It checks the default workloads, CPU idle gaps, quantum boundaries, ties, invalid quanta, exact fits, failed allocations, page zero and repeated references. All three groups print a passing message on success.
