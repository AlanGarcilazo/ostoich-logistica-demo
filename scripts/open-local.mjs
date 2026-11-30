import { spawn } from 'node:child_process';
const url = 'http://127.0.0.1:' + Number(process.env.PORT || 4317);
async function running() {
  try {
    const health = await fetch(url + '/api/health', { signal: AbortSignal.timeout(900) });
    return health.ok && (await health.json()).app === 'ostoich';
  } catch {
    return false;
  }
}
function open(address) {
  const executable =
    process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const browser = spawn(executable, [address], { detached: true, stdio: 'ignore', windowsHide: true });
  browser.on('error', () => console.log('Abrí ' + address + ' en el navegador.'));
  browser.unref();
}
if (await running()) {
  open(url);
} else {
  const { localUrl } = await import('./local.mjs');
  open(localUrl);
}
