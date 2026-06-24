import { chat } from '../chat/llm.js';

const SQL_SYSTEM = `Tu es un expert SQL Databricks (Spark SQL) pour NovaRetail.
Tu generes UNIQUEMENT une requete SELECT valide, sans commentaire ni explication.
Regles strictes :
- Utilise uniquement les tables listees dans le schema fourni, avec leur nom complet (catalog.schema.table).
- Pas de INSERT, UPDATE, DELETE, DROP, CREATE, ALTER, TRUNCATE, MERGE.
- Pas de point-virgule final.
- Quand la question demande un resultat "par X" (par magasin, par region, par canal...), regroupe avec GROUP BY X et renvoie la colonne X a cote de l'agregat. Ne renvoie pas une moyenne globale dans ce cas.
- Ajoute LIMIT 100 si la requete peut retourner beaucoup de lignes.
- Noms de colonnes exacts, tels qu'ecrits dans le schema.
- Reponds avec le SQL seul, sans markdown ni backticks.`;

// Exemples valides (few-shot) qui montrent le mapping "par X" -> GROUP BY X et
// l'usage de WHERE. On evite volontairement les questions de la suite de tests
// pour verifier que le modele generalise au lieu de recopier.
const FEW_SHOT = [
  {
    role: 'user',
    content: 'Question : CA total par categorie',
  },
  {
    role: 'assistant',
    content:
      'SELECT categorie, ROUND(SUM(ca_ht), 2) AS ca_ht\nFROM workspace.datamart.dm_ventes_commercial\nGROUP BY categorie\nORDER BY ca_ht DESC',
  },
  {
    role: 'user',
    content: 'Question : Nombre de clients par region',
  },
  {
    role: 'assistant',
    content:
      'SELECT region, COUNT(*) AS nb_clients\nFROM workspace.datamart.dm_marketing_client\nGROUP BY region\nORDER BY nb_clients DESC',
  },
];

// repair (optionnel) : { sql, error } d'une tentative precedente. On le renvoie
// au modele pour qu'il corrige sa requete a partir du message d'erreur Databricks.
export async function generateSql(question, schemaCatalog, repair = null) {
  const messages = [
    { role: 'system', content: SQL_SYSTEM },
    ...FEW_SHOT,
    {
      role: 'user',
      content: `Schema disponible :\n\n${schemaCatalog}\n\n---\n\nQuestion : ${question}`,
    },
  ];

  if (repair) {
    messages.push({ role: 'assistant', content: repair.sql });
    messages.push({
      role: 'user',
      content: `Cette requete a echoue : ${repair.error}\nCorrige le SQL en respectant EXACTEMENT les noms de colonnes du schema ci-dessus (ne modifie pas leur orthographe). Reponds avec le SQL corrige seul.`,
    });
  }

  const content = await chat(messages);
  return extractSql(content);
}

// Nettoie la sortie du modele : retire un eventuel bloc <think> (qwen), les
// fences markdown et un point-virgule final.
function extractSql(text) {
  const withoutThink = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = withoutThink.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  const raw = (fenced ? fenced[1] : withoutThink).trim();
  return raw.replace(/;+\s*$/, '');
}
