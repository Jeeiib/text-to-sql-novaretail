import { config } from '../config.js';

// Garde-fous appliques a tout SQL genere par le modele avant execution.
const FORBIDDEN = /\b(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE|MERGE|GRANT|REVOKE|CALL|EXEC)\b/i;

export function validateSql(sql) {
  const trimmed = sql.trim();

  if (!trimmed) {
    throw new Error('Requete SQL vide.');
  }
  if (!/^\s*SELECT\b/i.test(trimmed)) {
    throw new Error('Seules les requetes SELECT sont autorisees.');
  }
  if (FORBIDDEN.test(trimmed)) {
    throw new Error('Mot-cle SQL interdit detecte.');
  }
  if (trimmed.includes(';')) {
    throw new Error('Une seule instruction SQL, sans point-virgule.');
  }

  const allowed = config.databricks.allowedTables.map((t) => t.toLowerCase());
  const referenced = [...trimmed.matchAll(/\b(?:FROM|JOIN)\s+([a-zA-Z0-9_.]+)/gi)].map(
    (m) => m[1].toLowerCase()
  );

  for (const table of referenced) {
    const ok = allowed.some((a) => a === table || a.endsWith(`.${table.split('.').pop()}`));
    if (!ok) {
      throw new Error(`Table non autorisee : ${table}`);
    }
  }

  return enforceLimit(trimmed);
}

// Ajoute un LIMIT de securite si le modele n'en a pas mis.
function enforceLimit(sql) {
  if (/\bLIMIT\s+\d+/i.test(sql)) return sql;
  return `${sql}\nLIMIT ${config.sql.maxRows}`;
}
