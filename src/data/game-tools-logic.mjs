export function cardUnit(card, gameCharacterUnits = []) {
  if (card?.gameCharacterUnitId != null) {
    const exact = gameCharacterUnits.find((row) => Number(row.id) === Number(card.gameCharacterUnitId));
    if (exact) return exact.unit || "";
  }
  const matches = gameCharacterUnits.filter((row) => Number(row.gameCharacterId) === Number(card?.characterId));
  if (card?.unit) {
    const exact = matches.find((row) => row.unit === card.unit);
    if (exact) return exact.unit;
  }
  return matches.length === 1 ? matches[0].unit || "" : "";
}

export function characterUnits(characterId, gameCharacterUnits = []) {
  return [...new Set(gameCharacterUnits
    .filter((row) => Number(row.gameCharacterId) === Number(characterId))
    .map((row) => row.unit)
    .filter(Boolean))];
}

export function calculateCardEventBonus(card, eventId, eventDeckBonuses = [], gameCharacterUnits = []) {
  if (!card || eventId == null) return null;
  const rules = eventDeckBonuses.filter((row) => Number(row.eventId) === Number(eventId));
  if (!rules.length) return null;

  const unitId = Number(card.gameCharacterUnitId) || null;
  const unit = cardUnit(card, gameCharacterUnits);
  const characterUnitIds = gameCharacterUnits
    .filter((row) => Number(row.gameCharacterId) === Number(card.characterId) && (!unit || row.unit === unit))
    .map((row) => Number(row.id));

  const matching = rules.filter((rule) => {
    if (rule.gameCharacterUnitId != null) {
      const requiredId = Number(rule.gameCharacterUnitId);
      if (unitId !== null ? requiredId !== unitId : !characterUnitIds.includes(requiredId)) return false;
    }
    if (rule.cardAttr != null && rule.cardAttr !== card.attr) return false;
    return true;
  });

  return matching.length
    ? Math.max(...matching.map((row) => Number(row.bonusRate) || 0))
    : 0;
}

export function calculateCardRarityBonus(card, masterRank = 0, eventRarityBonusRates = []) {
  if (!card) return null;
  const rank = Math.max(0, Math.min(5, Number(masterRank) || 0));
  const row = eventRarityBonusRates.find((item) =>
    item.cardRarityType === card.cardRarityType && Number(item.masterRank) === rank
  );
  return row ? Number(row.bonusRate) || 0 : null;
}

// Max-level base power of one card: the three parameters at their highest level plus
// the special-training bonuses. Master rank, card episodes and area items are excluded.
// jp and en list one row per level; tw, kr and cn list one array per parameter.
export function calculateCardBasePower(card) {
  const parameters = card?.cardParameters;
  const values = ["param1", "param2", "param3"].map((type) => {
    if (!Array.isArray(parameters)) return parameters?.[type]?.at?.(-1);
    const rows = parameters.filter((row) => row.cardParameterType === type);
    rows.sort((a, b) => Number(a.cardLevel) - Number(b.cardLevel));
    return rows.at(-1)?.power;
  });
  if (!values.every(Number.isFinite)) return null;
  return [1, 2, 3].reduce(
    (total, index) => total + (Number(card["specialTrainingPower" + index + "BonusFixed"]) || 0),
    values[0] + values[1] + values[2]
  );
}
