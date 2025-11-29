const { exec } = require('child_process');
const { promisify } = require('util');
const execp = promisify(exec);

async function runNmap(target) {
  const cmd = `nmap -sV -oX - ${target}`;
  const { stdout } = await execp(cmd, { timeout: 1000 * 60 * 2 });
  return stdout;
}

module.exports = { runNmap };
