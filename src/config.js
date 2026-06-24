import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// Prefixe une table avec catalog.schema (ex. workspace.datamart) pour que le
// modele comme les requetes manipulent toujours le nom complet.
function qualify(table) {
  const catalog = process.env.DATABRICKS_CATALOG?.trim();
  const schema = process.env.DATABRICKS_SCHEMA_DATAMART || 'datamart';
  const prefix = catalog ? `${catalog}.${schema}` : schema;
  return `${prefix}.${table}`;
}

const allowedTables = (process.env.ALLOWED_TABLES || 'dm_ventes_commercial,dm_marketing_client')
  .split(',')
  .map((t) => t.trim())
  .filter(Boolean);

export const config = {
  root,
  schemaPath: path.join(root, 'data', 'schema.json'),
  databricks: {
    host: process.env.DATABRICKS_HOST,
    httpPath: process.env.DATABRICKS_HTTP_PATH,
    token: process.env.DATABRICKS_TOKEN,
    allowedTables: allowedTables.map(qualify),
  },
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
    chatModel: process.env.OLLAMA_CHAT_MODEL || 'qwen3.5:9b',
  },
  sql: {
    maxRows: Number(process.env.SQL_MAX_ROWS) || 500,
    timeoutMs: Number(process.env.SQL_QUERY_TIMEOUT_MS) || 30000,
  },
  port: Number(process.env.PORT) || 3001,
};
