import { loadSchemaCatalog } from '../schema/catalog.js';
import { generateSql } from '../sql/generator.js';
import { validateSql } from '../sql/validator.js';
import { executeSql } from '../sql/executor.js';
import { summarizeAnswer } from '../sql/answer.js';

// Le catalog ne change pas pendant l'execution : on le charge une seule fois.
let schemaCache = null;

async function getSchema() {
  if (!schemaCache) schemaCache = await loadSchemaCatalog();
  return schemaCache;
}

const MAX_ATTEMPTS = 2;

// Chaine complete : question -> SQL -> validation -> execution -> reponse FR.
// Si la validation ou l'execution echoue, on renvoie l'erreur au modele pour une
// nouvelle tentative (max MAX_ATTEMPTS), ce qui rattrape les noms de colonnes
// mal orthographies ou les erreurs de syntaxe.
export async function askDataQuestion(question) {
  const schema = await getSchema();

  let repair = null;
  let lastError = null;
  let sql = null;
  let rows = null;
  let attempts = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    attempts = attempt;
    const rawSql = await generateSql(question, schema, repair);
    try {
      sql = validateSql(rawSql);
      rows = await executeSql(sql);
      lastError = null;
      break;
    } catch (err) {
      // On garde le SQL tente et l'erreur pour guider la tentative suivante.
      lastError = err;
      repair = { sql: rawSql, error: err.message };
      sql = null;
      rows = null;
      console.warn(JSON.stringify({ ts: new Date().toISOString(), question, attempt, retry: err.message }));
    }
  }

  if (lastError) {
    throw new Error(`Echec apres ${MAX_ATTEMPTS} tentatives : ${lastError.message}`);
  }

  const answer = await summarizeAnswer(question, sql, rows);

  // Audit : on garde une trace de la question, du SQL execute et du nombre d'essais.
  console.log(JSON.stringify({ ts: new Date().toISOString(), question, sql, attempts }));

  return { answer, sql, rowCount: rows.length, rows: rows.slice(0, 20), attempts };
}
