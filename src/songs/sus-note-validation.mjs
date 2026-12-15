/**
 * Keep official SUS data intact.
 *
 * SUS note type values are meaningful to the renderer: tap type 3 is a flick,
 * type 4 is a damage note, and directional values can be valid independently.
 * The previous heuristic sanitizer rewrote or removed these valid note events,
 * so official chart data must be passed through without guessing at semantics.
 */
export function sanitizeOfficialSusNotes(susText) {
  return String(susText ?? "");
}
