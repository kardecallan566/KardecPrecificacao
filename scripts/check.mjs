// Verificação de sintaxe sem dependências: roda `node --check` em todo o
// JavaScript do projeto. Não substitui um linter completo, mas pega erro de
// sintaxe em arquivos que os testes nem sempre importam (assets do painel,
// vitrine e tema, por exemplo).
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const roots = ['assets', 'functions', 'server', 'scripts', 'tests'];
const files = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(?:js|mjs)$/.test(entry)) files.push(path);
  }
}

for (const root of roots) walk(root);
files.sort();

let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`\n✖ ${file}\n${result.stderr || result.stdout}`);
  }
}

if (failed) {
  console.error(`\n${failed} arquivo(s) com erro de sintaxe.`);
  process.exit(1);
}
console.log(`Sintaxe OK em ${files.length} arquivos JavaScript.`);
