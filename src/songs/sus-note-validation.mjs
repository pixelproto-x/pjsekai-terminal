const VALID_NOTE_TYPES = Object.freeze({
  "1": new Set([1, 2, 3, 4, 5, 6, 7, 8]),
  "3": new Set([1, 2, 3, 5]),
  "5": new Set([1, 2, 3, 4, 5, 6]),
  "9": new Set([1, 2, 3, 5]),
});

function parseSusCells(data) {
  const cells = [];
  if (!data.includes(",")) {
    for (let index = 0; index + 1 < data.length; index += 2) {
      cells.push({ pair: data.slice(index, index + 2), start: index });
    }
    return cells;
  }

  let index = 0;
  while (index < data.length) {
    while (index < data.length && /\s/.test(data[index])) index += 1;
    if (index + 1 >= data.length) break;
    const start = index;
    const pair = data.slice(index, index + 2);
    index += 2;
    if (data[index] === ",") {
      index += 1;
      while (index < data.length && !/[\s,]/.test(data[index])) index += 1;
    }
    cells.push({ pair, start });
    while (index < data.length && (/\s/.test(data[index]) || data[index] === ",")) index += 1;
  }
  return cells;
}

function reduceFraction(numerator, denominator) {
  let a = numerator;
  let b = denominator;
  while (b) [a, b] = [b, a % b];
  const divisor = Math.max(1, a);
  return (numerator / divisor) + "/" + (denominator / divisor);
}

function chartPositionKey(bar, cellIndex, cellCount, lane, width) {
  return [bar, reduceFraction(cellIndex, cellCount), lane, width].join(":");
}

function sanitizeCells(data, channel, lane, bar, slidePositions) {
  const validTypes = VALID_NOTE_TYPES[channel];
  const cells = parseSusCells(data);
  let output = data;

  // Work backwards so replacing one cell never changes the offsets of cells
  // that have not yet been processed.
  for (let index = cells.length - 1; index >= 0; index -= 1) {
    const { pair, start } = cells[index];
    const type = Number.parseInt(pair[0], 36);
    const width = Number.parseInt(pair[1], 36);
    let replacement = pair;

    if (!validTypes.has(type) || width < 1 || width > 12) {
      replacement = "00";
    } else if (channel === "1") {
      // In current Project SEKAI SUS, code 3 is a slide-skip marker, not a
      // flick tap. Keep its suppress-note meaning using the renderer's
      // existing Elaser/cancel code instead of drawing a phantom tap.
      if (type === 3) replacement = "7" + pair[1];
      // Code 4 is a skill event only on the dedicated lane 0, width 1.
      else if (type === 4 && !(lane === 0 && width === 1)) replacement = "00";
    } else if (channel === "5" && [2, 5, 6].includes(type)) {
      // Down/ease directional codes are slide-curve metadata. They are only
      // meaningful when paired with a slide point at the exact same time,
      // lane and width; otherwise the old renderer draws them as fake flicks.
      const key = chartPositionKey(bar, index, cells.length, lane, width);
      if (!slidePositions.has(key)) replacement = "00";
    }

    if (replacement !== pair) output = output.slice(0, start) + replacement + output.slice(start + 2);
  }
  return output;
}

/**
 * Normalize legacy SUS encodings before the renderer sees them.
 * The older renderer interprets Project SEKAI's slide-skip and curve-control
 * markers as visible taps/flicks. This keeps their timing/overlap semantics
 * while preventing those markers from appearing as playable notes.
 */
export function sanitizeOfficialSusNotes(susText) {
  const lines = String(susText || "").split(/\r?\n/);
  const parsed = [];
  const slidePositions = new Set();

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const match = lines[lineIndex].trim().match(/^(#\d{3})([1359])([0-9a-z]{1,2}):(.*)$/i);
    if (!match) continue;
    const [, prefix, channel, suffix, rawData] = match;
    const data = rawData.trim();
    const expectedSuffixLength = channel === "1" || channel === "5" ? 1 : 2;
    if (suffix.length !== expectedSuffixLength) continue;
    const lane = Number.parseInt(suffix[0], 36);
    const bar = Number(prefix.slice(1));
    const cells = parseSusCells(data);
    parsed.push({ lineIndex, prefix, channel, suffix, data, lane, bar, cells });
    if (channel === "3" || channel === "9") {
      for (let cellIndex = 0; cellIndex < cells.length; cellIndex += 1) {
        const pair = cells[cellIndex].pair;
        const type = Number.parseInt(pair[0], 36);
        const width = Number.parseInt(pair[1], 36);
        if (VALID_NOTE_TYPES[channel].has(type) && width >= 1 && width <= 12) {
          slidePositions.add(chartPositionKey(bar, cellIndex, cells.length, lane, width));
        }
      }
    }
  }

  for (const item of parsed) {
    const normalized = sanitizeCells(item.data, item.channel, item.lane, item.bar, slidePositions);
    if (normalized !== item.data) {
      lines[item.lineIndex] = item.prefix + item.channel + item.suffix + ":" + normalized;
    }
  }
  return lines.join("\n");
}
