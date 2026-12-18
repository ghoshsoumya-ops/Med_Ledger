import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import concurrently from 'concurrently';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');

const BACKEND_PORT = Number(process.env.BACKEND_PORT || 8000);
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT || 5173);

const isWin = process.platform === 'win32';
const pythonExe = isWin
  ? path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  : path.join(BACKEND_DIR, '.venv', 'bin', 'python');

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const netIf of nets[name] || []) {
      if (netIf.family === 'IPv4' && !netIf.internal) {
        return netIf.address;
      }
    }
  }
  return '127.0.0.1';
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once('error', (err) => {
        resolve(err.code === 'EADDRINUSE');
      })
      .once('listening', () => {
        tester.close(() => resolve(false));
      })
      .listen(port, '0.0.0.0');
  });
}

function waitForPort(port, timeoutMs = 45000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      const sock = net.createConnection({ port, host: '127.0.0.1' }, () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('error', () => {
        sock.destroy();
        if (Date.now() - start >= timeoutMs) {
          resolve(false);
        } else {
          setTimeout(check, 500);
        }
      });
    };
    check();
  });
}

async function main() {
  const backendOnly = process.argv.includes('--backend-only');

  const backendBusy = await isPortInUse(BACKEND_PORT);
  if (backendBusy) {
    console.error(`\n[MedLedger] Port conflict: Backend port ${BACKEND_PORT} is already in use.`);
    console.error(`Stop the process using port ${BACKEND_PORT} or set BACKEND_PORT and retry.\n`);
    process.exit(1);
  }

  if (!backendOnly) {
    const frontendBusy = await isPortInUse(FRONTEND_PORT);
    if (frontendBusy) {
      console.error(`\n[MedLedger] Port conflict: Frontend port ${FRONTEND_PORT} is already in use.`);
      console.error(`Stop the process using port ${FRONTEND_PORT} or set FRONTEND_PORT and retry.\n`);
      process.exit(1);
    }
  }

  console.log('[MedLedger] Ensuring database migrations are up to date...');
  try {
    execFileSync(pythonExe, ['-m', 'alembic', 'upgrade', 'head'], {
      cwd: BACKEND_DIR,
      stdio: 'inherit',
    });
  } catch (err) {
    console.error('[MedLedger] Alembic migration failed:', err.message);
    process.exit(1);
  }

  const jobs = [
    {
      command: `"${pythonExe}" -m uvicorn app.main:app --reload --host 0.0.0.0 --port ${BACKEND_PORT}`,
      name: 'BACKEND',
      cwd: BACKEND_DIR,
      prefixColor: 'cyan',
    },
  ];

  if (!backendOnly) {
    jobs.push({
      command: `npm run dev -- --host 0.0.0.0 --port ${FRONTEND_PORT}`,
      name: 'FRONTEND',
      cwd: FRONTEND_DIR,
      prefixColor: 'green',
    });
  }

  const { result, commands } = concurrently(jobs, {
    prefix: 'name',
    killOthersOn: ['failure', 'success'],
    restartTries: 0,
  });

  const shutdown = () => {
    console.log('\n[MedLedger] Stopping frontend and backend...');
    for (const cmd of commands) {
      try {
        cmd.kill('SIGINT');
      } catch {
        // ignore
      }
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Print clean combined URL banner once both servers accept connections
  Promise.all([
    waitForPort(BACKEND_PORT),
    backendOnly ? Promise.resolve(true) : waitForPort(FRONTEND_PORT),
  ]).then(([bOk, fOk]) => {
    if (bOk && fOk) {
      const localIp = getLocalIPv4();
      console.log('\n========================================');
      console.log('          MEDLEDGER STARTED');
      console.log('========================================\n');
      if (!backendOnly) {
        console.log('Frontend:');
        console.log(`http://localhost:${FRONTEND_PORT}\n`);
      }
      console.log('Backend API:');
      console.log(`http://localhost:${BACKEND_PORT}\n`);
      console.log('Backend Documentation:');
      console.log(`http://localhost:${BACKEND_PORT}/docs\n`);
      if (!backendOnly) {
        console.log('Network Access (Same Wi-Fi):');
        console.log(`http://${localIp}:${FRONTEND_PORT}\n`);
      }
      console.log('========================================');
      console.log('Both frontend and backend are running.');
      console.log('Press Ctrl+C to stop both services.');
      console.log('========================================\n');
    }
  });

  try {
    await result;
  } catch {
    process.exit(1);
  }
}

main();
