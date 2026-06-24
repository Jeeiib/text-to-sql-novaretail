// Tests bout-en-bout du pipeline Text-to-SQL.
//
// Deux parties :
//  1. Garde-fous (validateSql) : verifications deterministes, sans appel externe.
//  2. Pipeline complet : question FR -> SQL -> Databricks -> reponse FR, sur de
//     vraies questions couvrant les trois datamarts.
//
// Lancer : node tests/e2e.js  (warehouse Databricks demarre + Ollama joignable).

import { validateSql } from '../src/sql/validator.js';
import { askDataQuestion } from '../src/chat/pipeline.js';

let passed = 0;
let failed = 0;

function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${label}${detail ? ' -> ' + detail : ''}`);
  }
}

// Verifie qu'un SQL interdit fait bien lever une erreur au validateur.
function expectReject(label, sql) {
  try {
    validateSql(sql);
    check(label, false, 'aucune erreur levee');
  } catch {
    check(label, true);
  }
}

function testGuardrails() {
  console.log('\n[1] Garde-fous SQL (validateSql)');

  expectReject('refuse DROP', 'DROP TABLE workspace.datamart.dm_ventes_commercial');
  expectReject('refuse UPDATE', "UPDATE workspace.datamart.dm_marketing_client SET segment = 'x'");
  expectReject('refuse non-SELECT', 'WITH x AS (SELECT 1) DELETE FROM x');
  expectReject('refuse multi-instructions', 'SELECT 1; SELECT 2');
  expectReject('refuse table hors liste', 'SELECT * FROM workspace.datamart.dm_secret');

  // Un SELECT legitime doit passer et recevoir un LIMIT de securite.
  try {
    const out = validateSql('SELECT canal FROM workspace.datamart.dm_ventes_commercial');
    check('accepte un SELECT autorise', /^SELECT/i.test(out));
    check('force un LIMIT si absent', /LIMIT\s+\d+/i.test(out));
  } catch (err) {
    check('accepte un SELECT autorise', false, err.message);
  }
}

// Chaque entree : la question + une verification specifique optionnelle qui
// recoit { sql, rowCount, answer } et renvoie [label, condition].
const QUESTIONS = [
  { q: 'Quel canal genere le plus de chiffre d\'affaires ?' },
  { q: 'Combien de clients sont en churn 90 jours ?' },
  { q: 'Quels sont les 5 magasins avec la marge totale la plus elevee ?' },
  {
    q: 'Quel est le taux de rupture moyen par magasin ?',
    // Une question "par magasin" doit produire un regroupement et donc un
    // detail multi-lignes, pas une moyenne globale unique.
    extra: ({ sql, rowCount }) => [
      'regroupe par magasin (GROUP BY) avec un detail multi-lignes',
      /GROUP\s+BY\s+(nom_magasin|magasin_id)/i.test(sql) && rowCount > 1,
    ],
  },
];

async function testPipeline() {
  console.log('\n[2] Pipeline complet (Ollama + Databricks)');

  for (const { q: question, extra } of QUESTIONS) {
    console.log(`\n  Q: ${question}`);
    try {
      const { answer, sql, rowCount, attempts } = await askDataQuestion(question);
      console.log(`  SQL: ${sql.replace(/\s+/g, ' ').trim()}`);
      console.log(`  Lignes: ${rowCount} | tentatives: ${attempts}`);
      console.log(`  Reponse: ${answer}`);

      check('SQL genere est un SELECT', /^\s*SELECT/i.test(sql));
      check('execution sans erreur (rowCount numerique)', Number.isInteger(rowCount));
      check('reponse FR non vide', typeof answer === 'string' && answer.trim().length > 0);
      if (extra) {
        const [label, ok] = extra({ sql, rowCount, answer });
        check(label, ok);
      }
    } catch (err) {
      check('pipeline complet', false, err.message);
    }
  }
}

async function main() {
  testGuardrails();
  await testPipeline();

  console.log(`\n=== Resultat : ${passed} PASS / ${failed} FAIL ===`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
