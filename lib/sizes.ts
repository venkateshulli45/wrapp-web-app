export function sizeSort(column: string) {
  return `CASE ${column}
    WHEN 'XS' THEN 1 WHEN 'S' THEN 2 WHEN 'M' THEN 3 WHEN 'L' THEN 4
    WHEN 'XL' THEN 5 WHEN 'XXL' THEN 6 WHEN '3XL' THEN 7
    ELSE 50 END,
    CASE WHEN ${column} ~ '^[0-9]+$' THEN ${column}::integer ELSE 0 END,
    ${column}`;
}
