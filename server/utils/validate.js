// Member 1: small validation helpers that every route can use.

// Returns the names of required fields that are missing or empty.
// Example: missingFields({ name: '' }, ['name', 'price'])  ->  ['name', 'price']
function missingFields(body, fields) {
  return fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
}

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value));

// A whole number >= 1 (used for quantities)
const isPositiveInt = (value) => Number.isInteger(Number(value)) && Number(value) >= 1;

// A number >= 0 (used for prices)
const isPrice = (value) => value !== '' && value !== null && !Number.isNaN(Number(value)) && Number(value) >= 0;

// Trims text; turns empty text into null so the database stores "no value"
function clean(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

module.exports = { missingFields, isEmail, isPositiveInt, isPrice, clean };
