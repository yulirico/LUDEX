function cleanText(value, maxLength = 200) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

function integerInRange(value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

module.exports = { cleanText, integerInRange };
