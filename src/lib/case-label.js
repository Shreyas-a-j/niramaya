export const caseLabel = row => `Case ${row.id.startsWith('63a9c100-d838-4de5-8abb-') ? row.id.slice(-3) : row.id.slice(0, 5).toUpperCase()}`
