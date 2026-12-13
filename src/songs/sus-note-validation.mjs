const VALID_NOTE_TYPES = Object.freeze({
  "1": new Set([1, 2, 3, 4, 5, 6, 7, 8]),
  "3": new Set([1, 2, 3, 5]),
  "5": new Set([1, 2, 3, 4, 5, 6]),
  "9": new Set([1, 2, 3, 5]),
});

function sanitizeNoteCells(data, validTypes) {
  let output = "";
  let index = 0;

  while (index < data.length) {
    if (/\s/.test(data[index])) {
      output += data[index++];
      continue;
    }
    if (index + 1 >= data.length) {
      output += data.slice(index);
      break;
    }

    const pair = data.slice(index, index + 2);
    index += 2;
    const type = Number.parseInt(pair[0], 36);
    const width = Number.parseInt(pair[1], 36);
    output += validTypes.has(type) && width >= 1 && width <= 12 ? pair : "00";

    // SUS speed ratios are attached to a two-character cell. Keep them even
    // when the cell is rejected so later note positions do not shift.
    if (data[index] === ",") {
      output += data[index++];
      while (index < data.length && !/[\s,]/.test(data[index])) {
        output += data[index++];
      }
    }
  }

  return output;
}

/**
 * Reject impossible SUS note encodings before the third-party renderer sees
 * them. SUS uses 00 for an empty cell; the renderer otherwise treats unknown
 * tap types as ordinary taps, which can create notes absent from the game.
 * Cell positions and speed modifiers are preserved.
 */
export function sanitizeOfficialSusNotes(susText) {
  return String(susText || "").split(/\r?\n/).map(line => {
    const match = line.match(/^(#\d{3})([1359])([0-9a-z]{1,2}):(.*)$/i);
    if (!match) return line;

    const [, prefix, channel, laneOrChannel, data] = match;
    const expectedSuffixLength = channel === "1" || channel === "5" ? 1 : 2;
    if (laneOrChannel.length !== expectedSuffixLength) return line;

    const validTypes = VALID_NOTE_TYPES[channel];
    return prefix + channel + laneOrChannel + ":" + sanitizeNoteCells(data, validTypes);
  }).join("\n");
}
