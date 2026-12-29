// ts/src/core/sheet.ts: core/sheet, implemented. Its contract: api/core/sheet.d.ts.
function letter(column) {
    const last = String.fromCharCode(65 + (column % 26));
    return column >= 26 ? letter(Math.floor(column / 26) - 1) + last : last;
}
function shown(value, digits, percent) {
    if (!Number.isFinite(value))
        return '–';
    if (percent)
        return `${Math.round(value * 1000) / 10}%`;
    return value.toLocaleString('en-GB', digits === undefined ? { maximumFractionDigits: 3 }
        : { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export const sheets = { letter, shown };
