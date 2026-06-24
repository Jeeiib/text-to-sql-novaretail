import { withDatabricks } from '../databricks/client.js';

// Execute le SQL deja valide sur le SQL Warehouse et renvoie les lignes.
export async function executeSql(sql) {
  return withDatabricks((query) => query(sql));
}
