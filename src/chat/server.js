import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { askDataQuestion } from './pipeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/ask', async (req, res) => {
  const { message } = req.body ?? {};
  if (!message?.trim()) {
    return res.status(400).json({ error: 'message requis' });
  }

  try {
    const result = await askDataQuestion(message);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(config.port, () => {
  console.log(`Text-to-SQL : http://localhost:${config.port}`);
});
