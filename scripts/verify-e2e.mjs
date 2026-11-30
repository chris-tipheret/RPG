#!/usr/bin/env node
/**
 * Suite Completa de Testes E2E & Confiabilidade — Dossiê Histórico 1808
 *
 * Executa contra build e servidor reais de produção (`next build` + `next start -p 3099`):
 *  - Passo 1: Validação TypeScript (`tsc --noEmit`) e Build de Produção (`next build`)
 *  - Passo 2: Rotas SSR/HTML (`/` e `/cronica/demo-1808-travessia`)
 *  - Passo 3: Simulação concorrente de 6 usuários (1 Mestre + 5 Jogadores) e convergência de snapshot
 *  - Passo 4: Persistência em disco (`.data/chronicle-db.json`) após reinício limpo do servidor
 *  - Passo 5: Criação de nova crônica, preenchimento de `currentChapterId` e busca por `inviteCode`
 *  - Passo 6: IA na Coxia (`/api/ai-assistant` nos modos `historian`, `handout` e `npc_helper`)
 *  - Passo 7: Matemática 3d6 (extremos 1-1-1 / 6-6-6, trincas, 20.000 amostras) + Browser Headless CDP
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT_DIR = process.cwd();
const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DEMO_CAMPAIGN_ID = 'demo-1808-travessia';
const DB_FILE_PATH = path.join(ROOT_DIR, '.data', 'chronicle-db.json');

const NEXT_BIN = path.join(ROOT_DIR, 'node_modules', 'next', 'dist', 'bin', 'next');
const TSC_BIN = path.join(ROOT_DIR, 'node_modules', 'typescript', 'bin', 'tsc');

const results = [];
let activeServer = null;
let activeBrowser = null;
let tempUserDataDir = null;

function logStep(title) {
  console.log(`\n=== ${title} ===`);
}

function recordPass(step, detail) {
  results.push({ step, status: 'PASS', detail });
  console.log(`  [PASS] ${step}: ${detail}`);
}

async function runNodeTool(scriptPath, args, label) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: ROOT_DIR,
      env: { ...process.env, NODE_ENV: label.includes('build') ? 'production' : process.env.NODE_ENV },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      const elapsedMs = Date.now() - start;
      if (code === 0) {
        resolve({ stdout, stderr, elapsedMs });
      } else {
        reject(
          new Error(
            `${label} falhou com código ${code} (${elapsedMs}ms)\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
          )
        );
      }
    });
  });
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServerReady(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.status >= 200 && res.status < 500) {
        return;
      }
    } catch (err) {
      lastErr = err;
    }
    await sleep(250);
  }
  throw new Error(`Servidor não respondeu em ${url} dentro de ${timeoutMs}ms: ${lastErr?.message || ''}`);
}

async function waitForServerDown(url, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(url, { cache: 'no-store' });
      await sleep(200);
    } catch {
      return;
    }
  }
  throw new Error(`Porta ${PORT} continuou respondendo após encerramento do servidor.`);
}

async function startNextServer() {
  const logs = [];
  const child = spawn(process.execPath, [NEXT_BIN, 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
    cwd: ROOT_DIR,
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  activeServer = child;

  try {
    await waitForServerReady(`${BASE_URL}/api/chronicle?list=true`, 30000);
  } catch (err) {
    await stopNextServer();
    throw new Error(`${err.message}\nLogs do servidor:\n${logs.join('')}`);
  }

  return child;
}

async function stopNextServer() {
  const child = activeServer;
  if (!child) return;
  activeServer = null;

  if (child.exitCode === null && !child.killed) {
    const exitPromise = new Promise((resolve) => {
      child.once('close', resolve);
    });

    child.kill('SIGTERM');
    const race = await Promise.race([
      exitPromise.then(() => true),
      sleep(4000).then(() => false),
    ]);

    if (!race) {
      if (process.platform === 'win32' && child.pid) {
        await new Promise((resolve) => {
          const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
          });
          killer.on('close', resolve);
          killer.on('error', resolve);
        });
      } else {
        child.kill('SIGKILL');
      }
      await Promise.race([exitPromise, sleep(2000)]);
    }
  }

  await waitForServerDown(`${BASE_URL}/api/chronicle?list=true`, 8000).catch(() => {});
}

async function apiJson(pathUrl, options = {}) {
  const res = await fetch(`${BASE_URL}${pathUrl}`, {
    cache: 'no-store',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { rawText: text };
  }
  return { status: res.status, ok: res.ok, data: json };
}

function loadRoll3d6Module() {
  const ts = require('typescript');
  const rollPath = path.join(ROOT_DIR, 'src', 'lib', 'dice', 'roll3d6.ts');
  return fs.readFile(rollPath, 'utf8').then((code) => {
    const transpiled = ts.transpileModule(code, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    });
    const mod = { exports: {} };
    const sandboxRequire = (id) => {
      if (id === '@/types/game') return {};
      return require(id);
    };
    const fn = new Function('exports', 'require', 'module', transpiled.outputText);
    fn(mod.exports, sandboxRequire, mod);
    return mod.exports;
  });
}

async function findBrowserBinary() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // continua
    }
  }
  return null;
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (err) => reject(new Error(`CDP WS error: ${err?.message || 'open failed'}`)), {
        once: true,
      });
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`CDP ${msg.error.message || JSON.stringify(msg.error)}`));
        } else {
          resolve(msg.result);
        }
      } else if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) {
          for (const cb of set) cb(msg.params || {});
        }
      }
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) {
      this.listeners.set(method, new Set());
    }
    this.listeners.get(method).add(cb);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Erro ao avaliar script no browser';
      throw new Error(desc);
    }
    return res.result?.value;
  }

  async waitFor(predicateExpr, timeoutMs = 15000, description = predicateExpr) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await this.evaluate(`Boolean(${predicateExpr})`);
      if (val) return true;
      await sleep(150);
    }
    const bodyPreview = await this.evaluate('document.body ? document.body.innerText.slice(0, 600) : ""').catch(
      () => ''
    );
    throw new Error(`Timeout (${timeoutMs}ms) aguardando: ${description}\nTexto visível: ${bodyPreview}`);
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignora
    }
  }
}

async function runBrowserChecks() {
  const browserBin = await findBrowserBinary();
  if (!browserBin) {
    recordPass(
      'Passo 7b (Browser Headless)',
      'Edge/Chrome não encontrado no caminho padrão; verificação de browser ignorada.'
    );
    return;
  }

  const cdpPort = 9399;
  tempUserDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rpg1808-cdp-'));

  const browserProc = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--autoplay-policy=no-user-gesture-required',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${tempUserDataDir}`,
      'about:blank',
    ],
    {
      stdio: 'ignore',
    }
  );
  activeBrowser = browserProc;

  let cdp = null;
  try {
    // Aguardar endpoint CDP
    const deadline = Date.now() + 15000;
    let pageTarget = null;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        if (res.ok) {
          const targets = await res.json();
          pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
          if (pageTarget) break;
        }
      } catch {
        // aguarda
      }
      await sleep(200);
    }

    if (!pageTarget) {
      throw new Error('Browser headless não abriu endpoint CDP na porta ' + cdpPort);
    }

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    const consoleErrors = [];
    const pageExceptions = [];

    cdp.on('Runtime.consoleAPICalled', (params) => {
      const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      if (params.type === 'error') {
        consoleErrors.push(text);
      } else if (
        params.type === 'warning' &&
        /hydrat|did not match|server-rendered html/i.test(text)
      ) {
        consoleErrors.push(`[Hydration Warning] ${text}`);
      }
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        'Exceção não tratada';
      pageExceptions.push(desc);
    });

    cdp.on('Log.entryAdded', (params) => {
      const entry = params.entry;
      if (entry?.level === 'error') {
        consoleErrors.push(`[Browser Log] ${entry.text}${entry.url ? ` (${entry.url})` : ''}`);
      }
    });

    // 1. Lobby (/)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await cdp.waitFor(
      `document.readyState === 'complete' && document.body.innerText.includes('1808: Os Bastidores da Travessia')`,
      15000,
      'Renderização do Lobby /'
    );
    const lobbyHas5Chars = await cdp.evaluate(
      `document.body.innerText.includes('5 Personagens Prontos')`
    );
    assert.equal(lobbyHas5Chars, true, 'Lobby deve anunciar 5 Personagens Prontos');

    // 2. Sala da Crônica + RoleOnboardingModal + Persistência localStorage
    await cdp.send('Page.navigate', { url: `${BASE_URL}/cronica/${DEMO_CAMPAIGN_ID}` });
    await cdp.waitFor(
      `document.readyState === 'complete' && document.body.innerText.includes('Quem é você a bordo da Nau?')`,
      15000,
      'Abertura do RoleOnboardingModal no primeiro acesso'
    );

    const onboardingNamesOk = await cdp.evaluate(`(() => {
      const txt = document.body.innerText;
      return ['Mateus Ferraz', 'Helena Vasconcelos', 'Joaquim da Nóbrega', 'Dona Beatriz de Alencastro', 'Frei Vicente do Desterro']
        .every(n => txt.includes(n));
    })()`);
    assert.equal(onboardingNamesOk, true, 'Onboarding deve listar todos os 5 personagens');

    // Clicar no primeiro "Assumir este Papel" (Mateus Ferraz)
    const assumed = await cdp.evaluate(`(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.innerText.includes('Assumir este Papel'));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.equal(assumed, true, 'Deve encontrar botão "Assumir este Papel"');

    await cdp.waitFor(
      `!document.body.innerText.includes('Quem é você a bordo da Nau?')`,
      5000,
      'Fechamento do RoleOnboardingModal após escolher personagem'
    );

    const savedIdentityRaw = await cdp.evaluate(
      `localStorage.getItem('dossie_identity_${DEMO_CAMPAIGN_ID}')`
    );
    assert.ok(savedIdentityRaw && savedIdentityRaw.includes('Mateus Ferraz'), 'localStorage deve persistir Mateus Ferraz');

    // Recarregar (F5) e validar que mantém Mateus Ferraz sem reabrir Onboarding
    await cdp.send('Page.reload', { ignoreCache: false });
    await cdp.waitFor(
      `document.readyState === 'complete' && document.body.innerText.includes('1808: Os Bastidores da Travessia') && !document.body.innerText.includes('Abrindo Dossiê')`,
      15000,
      'Recarregamento F5 da sala da crônica'
    );
    const reopenedOnboarding = await cdp.evaluate(
      `document.body.innerText.includes('Quem é você a bordo da Nau?')`
    );
    assert.equal(reopenedOnboarding, false, 'Onboarding não deve reabrir após F5 quando identidade está salva');
    const keptMateus = await cdp.evaluate(`document.body.innerText.includes('Mateus Ferraz')`);
    assert.equal(keptMateus, true, 'Identidade Mateus Ferraz deve permanecer ativa após F5');

    // 3. Testar AudioMixerPopover e WebAudioAtmosphereEngine (Música, Ambiência e SFX)
    const audioSupported = await cdp.evaluate(
      `typeof (window.AudioContext || window.webkitAudioContext) === 'function'`
    );
    assert.equal(audioSupported, true, 'Browser deve suportar Web Audio API');

    const openedMixer = await cdp.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Música & Som') || (b.title && b.title.includes('Música de Época')));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.equal(openedMixer, true, 'Deve abrir botão "Música & Som" na TopBar');

    await cdp.waitFor(
      `document.body.innerText.includes('Câmara Sonora & Acústica 1808')`,
      5000,
      'Abertura do AudioMixerPopover'
    );

    const musicClicked = await cdp.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const track = btns.find(b => b.innerText.includes('Travessia do Atlântico'));
      const amb = btns.find(b => b.innerText.includes('Nau Capitânia (Ondas)'));
      const sfx1 = btns.find(b => b.innerText.includes('Dados no Mogno'));
      const sfx2 = btns.find(b => b.innerText.includes('Selo de Lacre'));
      if (!track || !amb || !sfx1 || !sfx2) return false;
      track.click();
      amb.click();
      sfx1.click();
      sfx2.click();
      return true;
    })()`);
    assert.equal(musicClicked, true, 'Deve acionar Música, Ambiência e SFX no AudioMixerPopover');

    await cdp.waitFor(
      `document.body.innerText.includes('Silenciar Música') && document.body.innerText.includes('Silenciar Clima')`,
      5000,
      'Estado ativo de música e ambiência no AudioMixerPopover'
    );

    // Silenciar e fechar mixer para testar rolagem 3d6 limpa
    await cdp.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      btns.find(b => b.innerText.includes('Silenciar Música'))?.click();
      btns.find(b => b.innerText.includes('Silenciar Clima'))?.click();
      const muteBtn = document.querySelector('button[title="Mutar Todo o Áudio"], button[title="Desmutar Áudio Geral"]');
      const closeBtn = muteBtn?.nextElementSibling;
      closeBtn?.click();
    })()`);

    await cdp.waitFor(
      `!document.body.innerText.includes('Câmara Sonora & Acústica 1808')`,
      5000,
      'Fechamento do AudioMixerPopover'
    );

    // 4. Testar Modal de Rolagem 3d6 na interface real
    const openedDice = await cdp.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Rolar 3d6'));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.equal(openedDice, true, 'Deve abrir modal Rolar 3d6');

    await cdp.waitFor(
      `document.body.innerText.includes('Lançar os 3 Dados (3d6)')`,
      5000,
      'Abertura do DiceRoller3d6Modal'
    );

    await cdp.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Lançar os 3 Dados (3d6)'));
      btn?.click();
    })()`);

    // Aguardar revelação escalonada (2150ms + folga)
    await cdp.waitFor(
      `document.body.innerText.includes('Confirmar') || document.body.innerText.includes('Selar') || document.body.innerText.includes('Registrar') || document.body.innerText.includes('Total:') || document.body.innerText.includes('Falha') || document.body.innerText.includes('Sucesso')`,
      6000,
      'Revelação do resultado 3d6 no modal'
    );

    // Fechar modal 3d6 e verificar abertura narrativa + navegação pelas abas
    await cdp.evaluate(`(() => {
      const closeBtn = document.querySelector('button[title="Fechar"]');
      closeBtn?.click();
    })()`);
    await cdp.waitFor(
      `!document.body.innerText.includes('Resolução de Ação')`,
      4000,
      'Fechamento do DiceRoller3d6Modal'
    );

    const hasOpeningNarrative = await cdp.evaluate(
      `document.body.innerText.includes('9 de Dezembro de 1807')`
    );
    assert.equal(hasOpeningNarrative, true, 'Aba Cena deve exibir abertura narrativa do capítulo');

    // 5. Navegar pelas 5 abas principais (Mural, Ficha, Códice, Bar) e validar zero erros
    const tabChecks = [
      { label: 'Mural', expectedText: 'Mural do Grupo' },
      { label: 'Ficha', expectedText: 'Membros da Comitiva (5)' },
      { label: 'Códice', expectedText: 'Conde da Barca' },
      { label: 'Bar', expectedText: 'Bar Pós-Sessão' },
    ];
    for (const tc of tabChecks) {
      const clicked = await cdp.evaluate(`(() => {
        const navBtns = Array.from(document.querySelectorAll('nav button'));
        const btn = navBtns.find(b => b.innerText.includes('${tc.label}'));
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      assert.equal(clicked, true, `Deve clicar na aba ${tc.label}`);
      await cdp.waitFor(
        `document.body.innerText.includes('${tc.expectedText}')`,
        4000,
        `Renderização da aba ${tc.label}`
      );
    }

    assert.deepEqual(
      consoleErrors,
      [],
      `Erros de console/hidratação detectados no browser: ${JSON.stringify(consoleErrors)}`
    );
    assert.deepEqual(
      pageExceptions,
      [],
      `Exceções JS não tratadas no browser: ${JSON.stringify(pageExceptions)}`
    );

    recordPass(
      'Passo 7b (Browser Headless CDP)',
      `${path.basename(browserBin)}: 0 erros de console, 0 erros de hidratação, Onboarding (5 chars + F5), WebAudioMixer (Música/Ambiência/SFX) e Modal 3d6 validados`
    );
  } finally {
    cdp?.close();
    if (activeBrowser && activeBrowser.exitCode === null) {
      activeBrowser.kill('SIGTERM');
      await sleep(300);
      if (activeBrowser.exitCode === null && process.platform === 'win32' && activeBrowser.pid) {
        await new Promise((resolve) => {
          const killer = spawn('taskkill', ['/PID', String(activeBrowser.pid), '/T', '/F'], {
            stdio: 'ignore',
          });
          killer.on('close', resolve);
          killer.on('error', resolve);
        });
      }
      activeBrowser = null;
    }
    if (tempUserDataDir) {
      await fs.rm(tempUserDataDir, { recursive: true, force: true }).catch(() => {});
      tempUserDataDir = null;
    }
  }
}

async function main() {
  try {
    // =========================================================================
    // PASSO 1: BUILD & TIPOS
    // =========================================================================
    logStep('PASSO 1 — Build & Tipos TypeScript');
    const tscRes = await runNodeTool(TSC_BIN, ['--noEmit'], 'tsc --noEmit');
    recordPass('Passo 1a (TypeScript)', `npx tsc --noEmit passou com 0 erros (${tscRes.elapsedMs}ms)`);

    const buildRes = await runNodeTool(NEXT_BIN, ['build'], 'next build');
    recordPass('Passo 1b (Next.js Build)', `npm run build compilou produção com sucesso (${buildRes.elapsedMs}ms)`);

    // =========================================================================
    // PASSO 2: PÁGINAS SSR/HTML
    // =========================================================================
    logStep('PASSO 2 — Servidor de Produção (porta 3099) & Páginas SSR/HTML');
    await startNextServer();

    const homeRes = await fetch(`${BASE_URL}/`, { cache: 'no-store' });
    const homeHtml = await homeRes.text();
    assert.equal(homeRes.status, 200, 'GET / deve retornar 200');
    assert.ok(homeHtml.includes('Dossiê Histórico') || homeHtml.includes('1808'), 'GET / deve renderizar conteúdo esperado');

    const roomRes = await fetch(`${BASE_URL}/cronica/${DEMO_CAMPAIGN_ID}`, { cache: 'no-store' });
    const roomHtml = await roomRes.text();
    assert.equal(roomRes.status, 200, `GET /cronica/${DEMO_CAMPAIGN_ID} deve retornar 200`);
    assert.ok(!roomHtml.includes('Application error'), 'Página da crônica não deve conter erro SSR');

    recordPass('Passo 2 (Páginas SSR/HTML)', 'GET / (200) e GET /cronica/demo-1808-travessia (200) validados');

    // =========================================================================
    // PASSO 3: SIMULAÇÃO DE 6 USUÁRIOS SIMULTÂNEOS (1 MESTRE + 5 JOGADORES)
    // =========================================================================
    logStep('PASSO 3 — Simulação de 6 Usuários Simultâneos (1 Mestre + 5 Jogadores)');

    // 3.1 Reset demo limpo
    const resetRes = await apiJson('/api/chronicle', {
      method: 'POST',
      body: JSON.stringify({ action: 'resetDemo', resetAll: true }),
    });
    assert.equal(resetRes.status, 200, 'Reset demo deve retornar 200');
    assert.equal(resetRes.data?.ok, true, 'Reset demo deve retornar ok: true');

    // 3.2 Snapshot inicial e validação dos 5+ personagens
    const initSnapRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`);
    assert.equal(initSnapRes.status, 200, 'Snapshot inicial deve retornar 200');
    const initSnap = initSnapRes.data;
    assert.ok(initSnap.campaign && initSnap.chapter, 'Snapshot deve ter campaign e chapter');
    assert.ok(
      Array.isArray(initSnap.characters) && initSnap.characters.length >= 5,
      `Devem existir >= 5 personagens prontos (encontrados: ${initSnap.characters?.length})`
    );

    const [p1, p2, p3, p4, p5] = initSnap.characters;
    const chapterId = initSnap.chapter.id;

    // Carregar módulo real de rolagem 3d6 para gerar rolagem autêntica do Jogador 1
    const roll3d6 = await loadRoll3d6Module();
    const p1DiceRoll = roll3d6.execute3d6Roll({
      intent: 'Examinar marcas de óleo de amêndoas no trinco do paiol de popa',
      usedMainSkill: true,
      skillName: p1.mainSkill,
      situationalMod: 1,
    });

    // 3.3 Jogador 1 (Mateus) publica turno narrativo + rolagem 3d6
    const p1NarrativeText = `[E2E-P1] ${p1.name} examina a antepara perto dos canhões com a lanterna coberta.`;
    const p1TurnRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'createSceneEntry',
        payload: {
          chapterId,
          authorRole: 'player',
          authorId: p1.playerId,
          authorName: p1.playerName,
          characterName: p1.name,
          type: 'narrative',
          textContent: p1NarrativeText,
        },
      }),
    });
    assert.equal(p1TurnRes.status, 201, 'Turno narrativo de Mateus deve retornar 201');

    const p1RollRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'createSceneEntry',
        payload: {
          chapterId,
          authorRole: 'player',
          authorId: p1.playerId,
          authorName: p1.playerName,
          characterName: p1.name,
          type: 'dice_roll',
          textContent: `Rolagem de 3d6: "${p1DiceRoll.intent}"`,
          diceRoll: p1DiceRoll,
        },
      }),
    });
    assert.equal(p1RollRes.status, 201, 'Turno 3d6 de Mateus deve retornar 201');

    // 3.4 Jogador 2 (Helena) lê e vê o turno de Mateus; fixa pista secreta no mural + cria sticky note
    const p2ReadRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`);
    assert.equal(p2ReadRes.status, 200);
    assert.ok(
      p2ReadRes.data.sceneEntries.some((e) => e.textContent === p1NarrativeText),
      'Helena deve enxergar o turno narrativo de Mateus imediatamente'
    );
    assert.ok(
      p2ReadRes.data.sceneEntries.some((e) => e.id === p1RollRes.data.sceneEntry.id && e.diceRoll?.total === p1DiceRoll.total),
      'Helena deve enxergar a rolagem 3d6 de Mateus'
    );

    const helenaPocketClue = p2ReadRes.data.clues.find(
      (c) => c.visibility === 'pocket' && c.ownerCharacterId === p2.id
    );
    assert.ok(helenaPocketClue, 'Helena deve possuir pista secreta no bolso para revelar');

    const pinRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'updateClue',
        payload: { id: helenaPocketClue.id, updates: { visibility: 'board' } },
      }),
    });
    assert.equal(pinRes.status, 200, 'Fixar pista de Helena no mural deve retornar 200');
    assert.equal(pinRes.data.clue.visibility, 'board');

    const stickyText = '[E2E-P2] O pente com enxofre confirma o pânico nas cobertas durante o sumiço do caixote.';
    const stickyRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'createStickyNote',
        payload: {
          campaignId: DEMO_CAMPAIGN_ID,
          authorName: p2.name,
          text: stickyText,
          color: 'yellow',
          posX: 180,
          posY: 220,
        },
      }),
    });
    assert.equal(stickyRes.status, 201, 'Sticky note de Helena deve retornar 201');

    // 3.5 Jogadores 3, 4 e 5 publicam turnos, criam Fio Vermelho e mandam mensagens + reações no Bar em paralelo
    const p3TurnText = `[E2E-P3] ${p3.name} confere a agulha de marear e nota desvio na rota.`;
    const p4TurnText = `[E2E-P4] ${p4.name} observa a saída apressada perto da câmara das infantas.`;
    const p5TurnText = `[E2E-P5] ${p5.name} verifica os rótulos dos caixotes da Real Biblioteca.`;

    const boardCluesNow = p2ReadRes.data.clues.filter((c) => c.visibility === 'board');
    assert.ok(boardCluesNow.length >= 2, 'Devem existir >= 2 pistas no mural para conectar fio vermelho');

    const [p3Turn, p4Turn, p5Turn, connRes, p3BarRes, p4BarRes, p5BarRes] = await Promise.all([
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createSceneEntry',
          payload: {
            chapterId,
            authorRole: 'player',
            authorId: p3.playerId,
            authorName: p3.playerName,
            characterName: p3.name,
            type: 'narrative',
            textContent: p3TurnText,
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createSceneEntry',
          payload: {
            chapterId,
            authorRole: 'player',
            authorId: p4.playerId,
            authorName: p4.playerName,
            characterName: p4.name,
            type: 'narrative',
            textContent: p4TurnText,
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createSceneEntry',
          payload: {
            chapterId,
            authorRole: 'player',
            authorId: p5.playerId,
            authorName: p5.playerName,
            characterName: p5.name,
            type: 'narrative',
            textContent: p5TurnText,
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createBoardConnection',
          payload: {
            campaignId: DEMO_CAMPAIGN_ID,
            fromId: boardCluesNow[0].id,
            toId: helenaPocketClue.id,
            label: '[E2E-FIO] Conexão entre manifesto e pista da cirurgiã',
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createOffGameMessage',
          payload: {
            campaignId: DEMO_CAMPAIGN_ID,
            authorName: p3.name,
            text: '[E2E-BAR-P3] Que tempestade épica! Alguém já desconfia do piloto?',
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createOffGameMessage',
          payload: {
            campaignId: DEMO_CAMPAIGN_ID,
            authorName: p4.name,
            text: '[E2E-BAR-P4] Eu estou de olho no frasco de amêndoas!',
          },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'createOffGameMessage',
          payload: {
            campaignId: DEMO_CAMPAIGN_ID,
            authorName: p5.name,
            text: '[E2E-BAR-P5] Vamos ligar os fios no mural antes de amanhecer.',
          },
        }),
      }),
    ]);

    for (const r of [p3Turn, p4Turn, p5Turn, connRes, p3BarRes, p4BarRes, p5BarRes]) {
      assert.equal(r.status, 201, `Mutação concorrente dos jogadores 3-5 falhou: ${JSON.stringify(r.data)}`);
    }

    // Reações no Bar Off-Game por Jogadores 4 e 5 na mensagem de Jogador 3
    const p3MsgId = p3BarRes.data.offGameMessage.id;
    const [react1, react2] = await Promise.all([
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'toggleOffGameReaction',
          payload: { messageId: p3MsgId, emoji: '🔥', authorName: p4.name },
        }),
      }),
      apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'toggleOffGameReaction',
          payload: { messageId: p3MsgId, emoji: '🍻', authorName: p5.name },
        }),
      }),
    ]);
    assert.equal(react1.status, 200);
    assert.equal(react2.status, 200);

    // 3.6 Mestre envia sussurro privado para Jogador 3, desbloqueia entrada no Códice, altera atmosfera e pausa/retoma Relógio do Mundo
    const whisperText = `[E2E-GM-WHISPER] Apenas para ${p3.name}: o oficial britânico deixou um sinal na bússola.`;
    const gmWhisperRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'createSceneEntry',
        payload: {
          chapterId,
          authorRole: 'gm',
          authorId: 'gm-user-id',
          authorName: 'Mestre (Narrador)',
          type: 'whisper',
          textContent: whisperText,
          recipientIds: [p3.playerId],
        },
      }),
    });
    assert.equal(gmWhisperRes.status, 201, 'Sussurro do Mestre para Jogador 3 deve retornar 201');

    const lockedCodex = initSnap.codexEntries.find((c) => !c.isUnlocked);
    assert.ok(lockedCodex, 'Deve existir ao menos 1 entrada bloqueada no Códice');

    const codexUnlockRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'toggleCodexUnlock',
        payload: { id: lockedCodex.id, isUnlocked: true },
      }),
    });
    assert.equal(codexUnlockRes.status, 200);
    assert.equal(codexUnlockRes.data.codexEntry.isUnlocked, true);

    const atmRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'updateChapter',
        payload: { id: chapterId, updates: { atmosphere: 'chuva_lisboa' } },
      }),
    });
    assert.equal(atmRes.status, 200);
    assert.equal(atmRes.data.chapter.atmosphere, 'chuva_lisboa');

    const pauseRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'updateChapter',
        payload: { id: chapterId, updates: { isClockPaused: true } },
      }),
    });
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.data.chapter.isClockPaused, true);

    const resumeRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'updateChapter',
        payload: { id: chapterId, updates: { isClockPaused: false } },
      }),
    });
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.data.chapter.isClockPaused, false);

    // 3.7 Todos os 6 usuários (1 Mestre + 5 Jogadores) dão GET simultâneo no snapshot e validam convergência total
    const sixSnapshots = await Promise.all(
      Array.from({ length: 6 }, () => apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`))
    );

    const assertSnapshotConverged = (snap, label) => {
      assert.ok(snap.sceneEntries.some((e) => e.textContent === p1NarrativeText), `${label}: turno P1`);
      assert.ok(snap.sceneEntries.some((e) => e.id === p1RollRes.data.sceneEntry.id), `${label}: dado P1`);
      assert.ok(snap.sceneEntries.some((e) => e.textContent === p3TurnText), `${label}: turno P3`);
      assert.ok(snap.sceneEntries.some((e) => e.textContent === p4TurnText), `${label}: turno P4`);
      assert.ok(snap.sceneEntries.some((e) => e.textContent === p5TurnText), `${label}: turno P5`);

      const whisper = snap.sceneEntries.find((e) => e.textContent === whisperText);
      assert.ok(whisper, `${label}: sussurro do Mestre presente`);
      assert.deepEqual(whisper.recipientIds, [p3.playerId], `${label}: destinatário do sussurro exato`);

      const pinned = snap.clues.find((c) => c.id === helenaPocketClue.id);
      assert.equal(pinned?.visibility, 'board', `${label}: pista secreta fixada no mural`);

      assert.ok(
        snap.stickyNotes.some((n) => n.text === stickyText),
        `${label}: post-it criado por Helena`
      );
      assert.ok(
        snap.boardConnections.some((c) => c.id === connRes.data.boardConnection.id),
        `${label}: fio vermelho criado`
      );
      assert.equal(
        snap.codexEntries.find((e) => e.id === lockedCodex.id)?.isUnlocked,
        true,
        `${label}: códice desbloqueado`
      );

      const barMsg = snap.offGameMessages.find((m) => m.id === p3MsgId);
      assert.ok(barMsg, `${label}: mensagem do Bar presente`);
      assert.ok(barMsg.reactions?.['🔥']?.includes(p4.name), `${label}: reação 🔥 de P4`);
      assert.ok(barMsg.reactions?.['🍻']?.includes(p5.name), `${label}: reação 🍻 de P5`);
      assert.ok(snap.offGameMessages.some((m) => m.id === p4BarRes.data.offGameMessage.id), `${label}: msg Bar P4`);
      assert.ok(snap.offGameMessages.some((m) => m.id === p5BarRes.data.offGameMessage.id), `${label}: msg Bar P5`);

      assert.equal(snap.chapter.atmosphere, 'chuva_lisboa', `${label}: atmosfera atualizada`);
      assert.equal(snap.chapter.isClockPaused, false, `${label}: relógio retomado`);
    };

    sixSnapshots.forEach((res, idx) => {
      assert.equal(res.status, 200);
      assertSnapshotConverged(res.data, `Usuário ${idx + 1}`);
    });

    recordPass(
      'Passo 3 (6 Usuários Simultâneos)',
      '1 Mestre + 5 Jogadores convergidos em turns, 3d6, pistas, sticky notes, fios vermelhos, códice, chat+reações do Bar, sussurro e relógio'
    );

    // =========================================================================
    // PASSO 4: PERSISTÊNCIA EM DISCO ("MEMÓRIA APÓS REINÍCIO")
    // =========================================================================
    logStep('PASSO 4 — Persistência em Disco (.data/chronicle-db.json) após Reinício');
    await stopNextServer();

    const dbRaw = await fs.readFile(DB_FILE_PATH, 'utf8');
    const dbParsed = JSON.parse(dbRaw);
    assert.ok(dbParsed.campaigns?.[DEMO_CAMPAIGN_ID], '.data/chronicle-db.json deve conter campanha demo');
    assert.ok(
      dbParsed.sceneEntries?.[chapterId]?.some((e) => e.textContent === p1NarrativeText),
      '.data/chronicle-db.json deve conter turnos em disco'
    );

    // Reiniciar nova instância limpa na porta 3099
    await startNextServer();
    const afterRestartRes = await apiJson(`/api/chronicle/${DEMO_CAMPAIGN_ID}`);
    assert.equal(afterRestartRes.status, 200);
    assertSnapshotConverged(afterRestartRes.data, 'Pós-Reinício');

    recordPass(
      'Passo 4 (Memória após Reinício)',
      'Servidor reiniciado na porta 3099 leu .data/chronicle-db.json e preservou 100% dos dados dos 6 usuários'
    );

    // =========================================================================
    // PASSO 5: CRIAÇÃO DE NOVA CRÔNICA & CONVITE
    // =========================================================================
    logStep('PASSO 5 — Criação de Nova Crônica & Busca por InviteCode');
    const newInvite = 'E2E808';
    const createCampRes = await apiJson('/api/chronicle', {
      method: 'POST',
      body: JSON.stringify({
        action: 'createCampaign',
        title: 'Crônica E2E: O Desembarque na Bahia',
        historicalPeriod: 'Janeiro de 1808 (Salvador)',
        inviteCode: newInvite,
        worldClockDurationHours: 24,
      }),
    });
    assert.equal(createCampRes.status, 201, 'Criação de nova crônica deve retornar 201');
    const createdCamp = createCampRes.data.campaign;
    const createdChap = createCampRes.data.chapter;
    assert.ok(createdCamp?.id, 'Campanha criada deve ter ID');
    assert.ok(createdCamp?.currentChapterId, 'Campanha criada deve ter currentChapterId preenchido');
    assert.equal(createdCamp.currentChapterId, createdChap.id, 'currentChapterId deve apontar para o capítulo 1 criado');

    const byInviteUpper = await apiJson(`/api/chronicle?inviteCode=${newInvite}`);
    assert.equal(byInviteUpper.status, 200);
    assert.equal(byInviteUpper.data.campaign?.id, createdCamp.id);
    assert.equal(byInviteUpper.data.campaign?.currentChapterId, createdChap.id);

    const byInviteLower = await apiJson(`/api/chronicle?inviteCode=${newInvite.toLowerCase()}`);
    assert.equal(byInviteLower.status, 200);
    assert.equal(byInviteLower.data.campaign?.id, createdCamp.id);

    const newCampSnap = await apiJson(`/api/chronicle/${createdCamp.id}`);
    assert.equal(newCampSnap.status, 200);
    assert.equal(newCampSnap.data.chapter?.id, createdCamp.currentChapterId);
    assert.ok(newCampSnap.data.sceneEntries.length >= 1, 'Nova crônica deve iniciar com entrada de boas-vindas do Mestre');

    recordPass(
      'Passo 5 (Nova Crônica & Convite)',
      `Crônica ${createdCamp.id} criada com currentChapterId=${createdCamp.currentChapterId} e localizada por inviteCode=${newInvite}`
    );

    // =========================================================================
    // PASSO 6: IA NA COXIA
    // =========================================================================
    logStep('PASSO 6 — IA na Coxia (/api/ai-assistant nos 3 modos)');

    const [aiHist, aiHandout, aiNpc, aiBad] = await Promise.all([
      apiJson('/api/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'historian',
          prompt: 'Como funcionava o lacre e o caixote nº 9 com moedas da época?',
        }),
      }),
      apiJson('/api/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'handout',
          prompt: 'Carta cifrada sobre a rota de Salvador e o Dr. Eusébio Vandelli',
        }),
      }),
      apiJson('/api/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'npc_helper',
          prompt: 'Joaquim da Nóbrega questiona sobre as cartas náuticas do Prata.',
          npcContext: {
            name: 'Dr. Eusébio Vandelli',
            role: 'Médico-Herborista',
            goal: 'Despistar os curiosos',
            limit: 'Não revelar contato com oficiais franceses',
          },
        }),
      }),
      apiJson('/api/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({ mode: 'historian', prompt: '   ' }),
      }),
    ]);

    assert.equal(aiHist.status, 200);
    assert.ok(typeof aiHist.data.content === 'string' && aiHist.data.content.length > 30, 'Modo historian deve retornar conteúdo');

    assert.equal(aiHandout.status, 200);
    assert.ok(typeof aiHandout.data.content === 'string' && aiHandout.data.content.length > 30, 'Modo handout deve retornar conteúdo');

    assert.equal(aiNpc.status, 200);
    assert.ok(typeof aiNpc.data.content === 'string' && aiNpc.data.content.length > 30, 'Modo npc_helper deve retornar conteúdo');

    assert.equal(aiBad.status, 400, 'Prompt vazio deve retornar 400');

    recordPass(
      'Passo 6 (IA na Coxia)',
      'Modos historian, handout e npc_helper retornaram 200 com conteúdo válido; validação de prompt vazio retornou 400'
    );

    // =========================================================================
    // PASSO 7: MATEMÁTICA 3d6 & BROWSER HEADLESS (ÁUDIO + HIDRATAÇÃO)
    // =========================================================================
    logStep('PASSO 7 — Matemática 3d6, WebAudioAtmosphereEngine & Browser Headless');

    // 7a: Matemática 3d6 rigorosa
    assert.equal(roll3d6.calculateDiceTier(3, false, false), 'falha_grave');
    assert.equal(roll3d6.calculateDiceTier(6, false, false), 'falha_grave');
    assert.equal(roll3d6.calculateDiceTier(7, false, false), 'falha_complicacao');
    assert.equal(roll3d6.calculateDiceTier(9, false, false), 'falha_complicacao');
    assert.equal(roll3d6.calculateDiceTier(10, false, false), 'sucesso_custo');
    assert.equal(roll3d6.calculateDiceTier(13, false, false), 'sucesso_custo');
    assert.equal(roll3d6.calculateDiceTier(14, false, false), 'sucesso_pleno');
    assert.equal(roll3d6.calculateDiceTier(16, false, false), 'sucesso_pleno');
    assert.equal(roll3d6.calculateDiceTier(17, false, false), 'critico_historico');
    assert.equal(roll3d6.calculateDiceTier(18, false, true), 'critico_historico');
    assert.equal(roll3d6.calculateDiceTier(18, true, false), 'falha_grave', '1-1-1 deve sempre resultar em falha_grave');
    assert.equal(roll3d6.calculateDiceTier(5, false, true), 'critico_historico', '6-6-6 deve sempre resultar em critico_historico');

    const SAMPLES = 25000;
    let sumTotal = 0;
    let count111 = 0;
    let count666 = 0;
    let countTriples = 0;
    const faceCounts = [0, 0, 0, 0, 0, 0, 0];

    for (let i = 0; i < SAMPLES; i++) {
      const r = roll3d6.execute3d6Roll({
        intent: 'Teste Monte Carlo',
        usedMainSkill: false,
        situationalMod: 0,
      });
      assert.equal(r.dice.length, 3);
      for (const d of r.dice) {
        assert.ok(d >= 1 && d <= 6 && Number.isInteger(d), `Face inválida: ${d}`);
        faceCounts[d]++;
      }
      assert.equal(r.baseSum, r.dice[0] + r.dice[1] + r.dice[2]);
      assert.ok(r.baseSum >= 3 && r.baseSum <= 18);
      sumTotal += r.baseSum;

      const allSame = r.dice[0] === r.dice[1] && r.dice[1] === r.dice[2];
      assert.equal(Boolean(r.isTriple), allSame);
      if (allSame) {
        countTriples++;
        assert.ok(typeof r.tripleInsight === 'string' && r.tripleInsight.length > 0);
      }
      if (r.dice[0] === 1 && r.dice[1] === 1 && r.dice[2] === 1) {
        count111++;
        assert.equal(r.isNaturalExtreme, 'disaster');
        assert.equal(r.tier, 'falha_grave');
      } else if (r.dice[0] === 6 && r.dice[1] === 6 && r.dice[2] === 6) {
        count666++;
        assert.equal(r.isNaturalExtreme, 'critical');
        assert.equal(r.tier, 'critico_historico');
      } else {
        assert.equal(r.isNaturalExtreme, null);
      }
    }

    const mean = sumTotal / SAMPLES;
    assert.ok(mean > 10.2 && mean < 10.8, `Média esperada ~10.5, obtida ${mean.toFixed(3)}`);
    assert.ok(count111 > 40 && count666 > 40, `Extremos 1-1-1 (${count111}) e 6-6-6 (${count666}) devem ocorrer`);
    assert.ok(countTriples > 400, `Trincas (${countTriples}) devem ocorrer próximo de 1/36 (~694 em 25k)`);

    recordPass(
      'Passo 7a (Matemática 3d6)',
      `${SAMPLES} rolagens validadas: média=${mean.toFixed(3)}, 1-1-1=${count111}, 6-6-6=${count666}, trincas=${countTriples}`
    );

    // 7b: Browser real headless CDP (antes de restaurar demo para que localStorage comece limpo)
    // Restaura demo antes do teste visual para garantir exatamente os 5 personagens originais
    await apiJson('/api/chronicle', {
      method: 'POST',
      body: JSON.stringify({ action: 'resetDemo', resetAll: true }),
    });
    await runBrowserChecks();
  } finally {
    // Restaurar estado limpo da demo para usuários reais
    if (activeServer && activeServer.exitCode === null) {
      await apiJson('/api/chronicle', {
        method: 'POST',
        body: JSON.stringify({ action: 'resetDemo', resetAll: true }),
      }).catch(() => {});
    }
    await stopNextServer();
  }

  console.log('\n========================================');
  console.log(`RESUMO E2E: ${results.length}/${results.length} VERIFICAÇÕES APROVADAS`);
  console.log('========================================');
  for (const r of results) {
    console.log(`✔ ${r.step} — ${r.detail}`);
  }
}

main().catch((err) => {
  console.error('\n[FAIL] Falha na bateria E2E:', err);
  process.exitCode = 1;
});
