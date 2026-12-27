// Gera o valor de ADMIN_PASSWORD_HASH sem deixar a senha no histórico do terminal.
import argon2 from "argon2";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
process.stdout.write("Senha (12+ caracteres, não aparece na tela): ");
rl._writeToOutput = () => {};
rl.question("", async password => {
  rl.close();
  if (password.length < 12) { console.error("\nSenha curta demais."); process.exit(1); }
  console.log("\nADMIN_PASSWORD_HASH=" + await argon2.hash(password, { type: argon2.argon2id }));
});
