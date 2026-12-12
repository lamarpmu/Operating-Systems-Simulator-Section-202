// Return the index of the frame whose page is needed last in the future.
function farthest(frames, references, step) {
  // For Optimal: finds the frame whose page is used farthest in the future (or never again).
  let victim = 0;
  let farthestUse = -1;
  for (let i = 0; i < frames.length; i++) {
    const next = references.indexOf(frames[i], step + 1);
    if (next === -1) return i; // First page never needed again wins the tie.
    if (next > farthestUse) {
      victim = i;
      farthestUse = next;
    }
  }
  return victim;
}

function replacePages(capacity, references, algorithm) {
  // Runs FIFO, LRU or Optimal on the reference string and saves the frames, hit or fault at each step.
  const frames = [];
  const loaded = [];
  const lastUsed = [];
  const steps = [];
  let hits = 0;
  for (let t = 0; t < references.length; t++) {
    const page = references[t];
    let index = frames.indexOf(page);
    const hit = index !== -1;
    let evicted = null;
    let reason;
    if (hit) {
      hits++;
      reason = `Page ${page} is already in frame ${index + 1}.`;
      if (algorithm === "LRU") reason += " Refresh its last access.";
      if (algorithm === "FIFO") reason += " Load order stays the same.";
    } else {
      if (frames.length < capacity) {
        index = frames.length;
        reason = `Load page ${page} into empty frame ${index + 1}.`;
      } else {
        let why;
        if (algorithm === "FIFO") {
          index = loaded.indexOf(Math.min(...loaded));
          why = "entered first";
        }
        if (algorithm === "LRU") {
          index = lastUsed.indexOf(Math.min(...lastUsed));
          why = "was least recently used";
        }
        if (algorithm === "Optimal") {
          index = farthest(frames, references, t);
          const next = references.indexOf(frames[index], t + 1);
          why = next === -1 ? "is never used again" : "is needed farthest in the future";
        }
        evicted = frames[index];
        reason = `Page ${page} replaces page ${evicted} in frame ${index + 1} because ${evicted} ${why}.`;
      }
      frames[index] = page;
      loaded[index] = t;
    }
    lastUsed[index] = t; // Hits update access time but leave load time alone.
    steps.push({page, frames: frames.slice(), hit, frame: index + 1, evicted, reason});
  }
  const total = references.length;
  const faults = total - hits;
  return {algorithm, steps, total, faults, hits, hitRatio: hits / total, missRatio: faults / total};
}
