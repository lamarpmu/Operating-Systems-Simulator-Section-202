# OS Simulator

**Live site:** https://os-dana-lamar.netlify.app

This is our project for Principles of Operating Systems (CSEC 4361, Section 202) at Prince Mohammad Bin Fahd University (PMU), Fall 2026. It was made by Lamar Alhomidi and Dana AlNassir.

## What it does

We created a simulator that runs in the browser and covers three topics from the course:

- **CPU scheduling:** FCFS, SJF, SRTF and Round Robin
- **Memory allocation:** First Fit, Best Fit and Worst Fit
- **Page replacement:** FIFO, Optimal and LRU

After entering your own inputs (or pressing Load Example), press Run, and it displays the Gantt chart, the memory blocks or the frame table. The run can be played step by step, and clicking any step shows the "why" behind that decision.

## How to run it

The easiest way is the live link above. To use it locally, download the `site` folder and open `index.html` in any modern browser. Just make sure all 6 files stay in the same folder. Nothing needs to be installed.

## Files

| File | What it does |
|---|---|
| [index.html](site/index.html) | The page itself: main menu, tabs, input forms and the exit popup |
| [styles.css](site/styles.css) | Colors, layout, the charts and the print version |
| [app.js](site/app.js) | Reads and validates inputs, runs the algorithms and displays the results |
| [cpu.js](site/cpu.js) | The four scheduling algorithms and the waiting and turnaround times |
| [memory.js](site/memory.js) | First Fit, Best Fit and Worst Fit |
| [paging.js](site/paging.js) | FIFO, Optimal and LRU |

## What happens when you press Run

1. All inputs are checked first. If something is wrong, like a negative burst time or a letter where a number should be, the box gets highlighted and a message explains what to fix. Nothing runs until all inputs are valid.
2. The selected algorithms run and their results are saved, so switching tabs doesn't recalculate anything.
3. The results are shown as charts and tables, and the step slider lets you replay every decision.

Each module keeps its data when you switch tabs. Changing an input clears that module's results. To start a new session, refresh the page or click Exit.

## Assumptions we made

- **CPU scheduling:** there is one CPU and switching between processes takes no time. An empty arrival time counts as 0. Ties go to the process that arrived first, then to the one entered first. In Round Robin, a process that arrives right when a time slice ends joins the queue before the process that just got cut off.
- **Memory allocation:** each process needs one continuous space. Leftover space in a block can be used by later processes. If two blocks are equally good, the lower block number wins. If a process doesn't fit anywhere, memory stays the same.
- **Page replacement:** empty frames are filled before anything is replaced. A hit doesn't change the FIFO order, but it still counts as a recent use for LRU. Optimal looks ahead in the reference string and picks the lowest frame number if there's a tie.

## Example results

These are based on the Load Example inputs on each screen.

| Module | Example input | Result |
|---|---|---|
| CPU scheduling | Arrival/burst: P1 0/8, P2 1/4, P3 2/9, P4 3/5, quantum 4 | Average wait (time units): SRTF 6.50, SJF 7.75, FCFS 8.75, Round Robin 11.75 |
| Memory allocation | Blocks 100, 500, 200, 300, 600 KB and processes 212, 417, 112, 426 KB | Best Fit places all four. First Fit and Worst Fit place three each. |
| Page replacement | 3 frames and the 20-reference example string | Optimal 9 faults, LRU 12 faults, FIFO 15 faults |
