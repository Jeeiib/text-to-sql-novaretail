import { DBSQLClient } from '@databricks/sql';
import { config } from '../config.js';

// Ouvre une connexion au SQL Warehouse, passe une fonction query() au callback,
// puis ferme proprement session et client. Meme client que le projet RAG : on
// reutilise une seule session pour toutes les requetes d'un appel.
export async function withDatabricks(fn) {
  const { host, httpPath, token } = config.databricks;
  if (!host || !httpPath || !token) {
    throw new Error('Variables Databricks manquantes. Renseigne DATABRICKS_HOST, DATABRICKS_HTTP_PATH et DATABRICKS_TOKEN dans .env');
  }

  const client = new DBSQLClient();
  await client.connect({ host, path: httpPath, token });
  const session = await client.openSession();

  const query = async (sql) => {
    const op = await session.executeStatement(sql, { runAsync: true });
    const rows = await op.fetchAll();
    await op.close();
    return rows;
  };

  try {
    return await fn(query);
  } finally {
    await session.close();
    await client.close();
  }
}
