// Store the amount still available in each block. Each strategy gets a copy.
function allocate(blocks, requests, strategy) {
  // Places each request in a block using First, Best or Worst Fit, and keeps track of the free space left.
  const free = blocks.slice();
  const steps = [];
  for (const size of requests) {
    let chosen = -1;
    for (let i = 0; i < free.length; i++) {
      if (free[i] < size) continue;
      if (chosen === -1) chosen = i;
      if (strategy === "First Fit") break;
      if (strategy === "Best Fit" && free[i] < free[chosen]) chosen = i;
      if (strategy === "Worst Fit" && free[i] > free[chosen]) chosen = i;
    }

    const id = steps.length + 1;
    if (chosen === -1) {
      const largest = Math.max(...free);
      const total = free.reduce((sum, value) => sum + value, 0);
      const reason = `P${id} needs ${size} KB. Largest segment: ${largest} KB. Total free: ${total} KB.`;
      steps.push({id, size, block: null, before: null, after: null, reason});
    } else {
      const before = free[chosen];
      free[chosen] -= size;
      let rule = "first";
      if (strategy === "Best Fit") rule = "smallest";
      if (strategy === "Worst Fit") rule = "largest";
      const reason = `B${chosen + 1} is the ${rule} sufficient block (${before} KB).`;
      steps.push({id, size, block: chosen + 1, before, after: free[chosen], reason});
    }
  }

  const allocated = steps.filter(s => s.block !== null);
  const used = allocated.reduce((sum, step) => sum + step.size, 0);
  const totalFree = free.reduce((sum, value) => sum + value, 0);
  return {
    strategy, steps, free, used, totalFree,
    count: allocated.length, largest: Math.max(...free)
  };
}
