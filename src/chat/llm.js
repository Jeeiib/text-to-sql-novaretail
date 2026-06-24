import { config } from '../config.js';

// Appel generique au LLM via l'API chat d'Ollama. On coupe le mode "thinking"
// de qwen (think: false) pour ne pas polluer la sortie, et on garde une
// temperature basse pour des reponses stables (utile surtout pour le SQL).
export async function chat(messages) {
  const res = await fetch(`${config.ollama.baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ollama.chatModel,
      messages,
      stream: false,
      think: false,
      options: { temperature: 0.1, num_ctx: 8192 },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Ollama chat (${res.status}) - le modele ${config.ollama.chatModel} est-il disponible ? ${body}`);
  }

  const data = await res.json();
  return data.message?.content?.trim() ?? '';
}
