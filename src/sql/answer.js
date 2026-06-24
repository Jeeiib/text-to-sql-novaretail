import { chat } from '../chat/llm.js';

const ANSWER_SYSTEM = `Tu es un analyste NovaRetail.
Tu reponds TOUJOURS en francais, de facon claire et concise.
Tu t'appuies UNIQUEMENT sur les resultats SQL fournis.
Si les resultats sont vides, dis-le et propose une reformulation.
N'invente aucun chiffre. Cite les valeurs importantes.
Formate les nombres a la francaise (espace pour les milliers, virgule pour les decimales) et ajoute le symbole euro pour les montants.
Reponds en texte simple, sans Markdown. Format : 2 a 5 phrases, ton professionnel.`;

export async function summarizeAnswer(question, sql, rows) {
  const preview = JSON.stringify(rows.slice(0, 50), null, 2);
  const truncated = rows.length > 50 ? `\n(... ${rows.length - 50} lignes supplementaires)` : '';

  return chat([
    { role: 'system', content: ANSWER_SYSTEM },
    {
      role: 'user',
      content: [
        `Question : ${question}`,
        `SQL execute :\n${sql}`,
        `Resultats (${rows.length} lignes) :\n${preview}${truncated}`,
      ].join('\n\n'),
    },
  ]);
}
