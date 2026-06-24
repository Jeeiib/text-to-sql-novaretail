import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../src/config.js';
import { withDatabricks } from '../src/databricks/client.js';

// Interroge DESCRIBE TABLE pour chaque datamart autorise et enregistre le
// resultat dans data/schema.json. Ce catalog alimente ensuite le prompt du LLM.
async function describeTable(query, fullName) {
  const rows = await query(`DESCRIBE TABLE ${fullName}`);
  return {
    name: fullName,
    columns: rows.map((r) => ({
      name: r.col_name,
      type: r.data_type,
      comment: r.comment || '',
    })),
  };
}

async function main() {
  await fs.mkdir(path.dirname(config.schemaPath), { recursive: true });

  const tables = await withDatabricks(async (query) => {
    const result = [];
    for (const table of config.databricks.allowedTables) {
      try {
        result.push(await describeTable(query, table));
        console.log(`OK   ${table}`);
      } catch (err) {
        console.warn(`SKIP ${table} - ${err.message}`);
      }
    }
    return result;
  });

  await fs.writeFile(config.schemaPath, JSON.stringify(tables, null, 2), 'utf8');
  console.log(`\nSchema sauvegarde : ${config.schemaPath} (${tables.length} tables)`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
