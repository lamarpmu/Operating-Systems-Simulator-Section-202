// Run with Node.js. Evaluate the same three classic scripts the web page loads.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
for (const file of ["cpu", "memory", "paging"]) {
  const source = fs.readFileSync(path.join(__dirname, "../site", file + ".js"), "utf8");
  vm.runInThisContext(source, {filename: file + ".js"});
}
function jobs(...pairs) {
  return pairs.map(([arrival, burst], i) => ({id:i+1, arrival, burst}));
}
function intervals(chart) {
  return chart.map(s => [s.id, s.start, s.end]);
}
const workload = jobs([0,8],[1,4],[2,9],[3,5]);
const expected = {FCFS:[8.75,15.25], SJF:[7.75,14.25], SRTF:[6.5,13], RR:[11.75,18.25]};
for (const [name, averages] of Object.entries(expected)) {
  const run = schedule(workload, name, 4);
  assert.deepEqual([run.waiting,run.turnaround], averages);
  for (const row of run.rows) {
    const pieces = run.chart.filter(s => s.id === row.id);
    assert.equal(pieces.at(-1).end, row.completion);
    assert.equal(pieces.reduce((sum,s) => sum+s.end-s.start,0),row.burst);
  }
  const single = schedule(jobs([1,4]), name, 2);
  assert.equal(single.waiting, 0);
  assert.equal(single.turnaround, 4);
  assert.equal(single.chart[0].id, "Idle");
}
const srtf = shortest(workload, true);
assert.deepEqual(intervals(srtf), [[1,0,1],[2,1,5],[4,5,10],[1,10,17],[3,17,26]]);
assert.deepEqual(srtf[1].ready,[1]);
assert.deepEqual(intervals(roundRobin(workload,4)), [[1,0,4],[2,4,8],[3,8,12],[4,12,16],[1,16,20],[3,20,24],[4,24,25],[3,25,26]]);
assert.deepEqual(intervals(fcfs(jobs([0,2],[5,3]))), [[1,0,2],["Idle",2,5],[2,5,8]]);
for (const value of [0,-1,1.5,NaN]) assert.throws(() => roundRobin(workload,value));
assert.deepEqual(intervals(roundRobin(jobs([0,3],[2,1]),2)),[[1,0,2],[2,2,3],[1,3,4]]);
assert.equal(roundRobin(jobs([0,5]),2).length,3);
assert.equal(shortest(jobs([0,3],[1,2]),true)[0].end,3);
for (const preempt of [true,false]) {
  assert.equal(shortest(jobs([0,2],[0,2]),preempt)[0].id,1);
  assert.equal(shortest(jobs([1,2],[0,2]),preempt)[0].id,2);
}
console.log("CPU passed");

const blocks = [100,500,200,300,600];
const sizes = [212,417,112,426];
for (const [name, placed, free] of [
  ["First Fit",[2,5,2,null],[100,176,200,300,183]],
  ["Best Fit",[4,2,3,5],[100,83,88,88,174]],
  ["Worst Fit",[5,2,5,null],[100,83,200,300,276]]
]) {
  const r = allocate(blocks,sizes,name);
  assert.deepEqual(r.steps.map(s=>s.block),placed);
  assert.deepEqual(r.free,free);
  assert.equal(r.used+r.totalFree,1700);
  const edge = allocate([4,4],[5,4,1],name);
  assert.deepEqual(edge.steps.map(s=>s.block),[null,1,2]);
  assert.deepEqual(edge.free,[0,3]);
}
assert.equal(allocate(blocks,sizes,"First Fit").totalFree,959);
console.log("Memory passed");

const refs = [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1];
for (const [name,faults,hits] of [["FIFO",15,5],["Optimal",9,11],["LRU",12,8]]) {
  const r = replacePages(3,refs,name);
  assert.deepEqual([r.faults,r.hits,r.hitRatio,r.missRatio],[faults,hits,hits/20,faults/20]);
  assert.equal(r.hits+r.faults,r.total);
  assert.deepEqual(replacePages(1,[0,0,1],name).steps.map(s=>s.hit),[false,true,false]);
  assert.deepEqual(r.steps[0].frames,[7]);
}
assert.equal(replacePages(2,[10,0,10,2],"FIFO").steps[3].evicted,10);
assert.equal(replacePages(2,[10,0,10,2],"LRU").steps[3].evicted,0);
assert.equal(replacePages(2,[10,0,10,2],"Optimal").steps[3].frame,1);
console.log("Paging passed");
