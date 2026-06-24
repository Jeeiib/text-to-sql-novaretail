import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { askDataQuestion } from './pipeline.js';

const rl = readline.createInterface({ input, output });

console.log('NovaRetail Text-to-SQL - tape "exit" pour quitter\n');

while (true) {
  const question = await rl.question('Vous > ');
  if (!question.trim() || ['exit', 'quit', 'q'].includes(question.trim().toLowerCase())) {
    break;
  }

  try {
    process.stdout.write('Generation SQL... ');
    const { answer, sql, rowCount } = await askDataQuestion(question);
    console.log('OK\n');
    console.log(`SQL >\n${sql}\n`);
    console.log(`(${rowCount} lignes)\n`);
    console.log(`Assistant > ${answer}\n`);
  } catch (error) {
    console.error(`\nErreur : ${error.message}\n`);
  }
}

rl.close();
