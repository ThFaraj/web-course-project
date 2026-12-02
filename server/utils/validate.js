// Member 1: small validation helpers that every route can use.

// Returns the names of required fields that are missing or empty.
// Example: missingFields({ name: '' }, ['name', 'price'])  ->  ['name', 'price']
function missingFields(body, fields) {
  return fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
}

// "name@domain.tld": one @, no spaces, and a dot inside the domain (checked without a regular expression)
function isEmail(value) {
  const text = String(value);
  const at = text.indexOf('@');
  if (/\s/.test(text) || at < 1 || at !== text.lastIndexOf('@')) return false;
  const domain = text.slice(at + 1);
  return domain.slice(1, -1).includes('.'); // a dot with text before and after it
}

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
