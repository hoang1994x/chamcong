function pad(value: number, size = 2) {
  return String(value).padStart(size, '0');
}

function parseDate(value: Date | string) {
  const parsed = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

export function formatLocalDateTime(value: Date | string) {
  const parsed = parseDate(value);

  if (!parsed) {
    return null;
  }

  return [
    `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}.${pad(parsed.getMilliseconds(), 3)}`,
  ].join('T');
}

export function formatMySqlDateTime(value: Date | string) {
  const localDateTime = formatLocalDateTime(value);

  if (!localDateTime) {
    return null;
  }

  return localDateTime.replace('T', ' ');
}

export function formatMySqlDateStart(value: Date | string) {
  const localDateTime = formatLocalDateTime(value);

  if (!localDateTime) {
    return null;
  }

  return `${localDateTime.slice(0, 10)} 00:00:00.000`;
}
