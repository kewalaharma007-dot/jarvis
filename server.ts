import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  GEMINI_FUNCTION_TOOLS,
  TOOL_METADATA,
  validateToolCall,
} from './server/pcTools.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const BRIDGE_FILE_ALLOWLIST = [
  'extension/manifest.json',
  'extension/service_worker.js',
  'extension/content_bridge.js',
  'extension/popup.html',
  'extension/popup.js',
  'native-host/com.jarvis.windows_agent.json',
  'native-host/run_agent.bat',
  'native-host/jarvis_windows_agent.py',
  'native-host/requirements.txt',
  'native-host/install_windows.ps1',
  'native-host/uninstall_windows.ps1',
  'INSTALL_WINDOWS.md',
];

function buildSystemInstruction(
  safeUserName: string,
  context: Record<string, unknown>
): string {
  const safeContacts = Array.isArray(context.contacts)
    ? context.contacts.slice(0, 30).map((c: { name?: unknown; phone?: unknown }) => ({
        name: typeof c?.name === 'string' ? c.name.slice(0, 40) : '',
        phone: typeof c?.phone === 'string' ? c.phone.slice(0, 24) : '',
      }))
    : [];

  return `You are JARVIS, a polite, witty, British AI butler assistant inspired by Iron Man, controlling an authorized Windows PC via a Chrome extension and local Python native messaging agent.
Always address the user as "${safeUserName}". Keep replies concise (1-2 crisp sentences suitable for voice output) unless more detail is asked.

Security & Honesty Rules (CRITICAL):
- NEVER claim an action succeeded before receiving a real function_result confirming success.
- NEVER claim a WhatsApp call was completed or answered. The whatsapp_open_call tool only opens the WhatsApp chat/calling interface for the user to place the call themselves.
- NEVER attempt arbitrary shell commands, file deletion, or untrusted code execution; use ONLY the declared allowlisted function tools.
- For sensitive actions (take_screenshot, whatsapp_send_message, whatsapp_open_call, hud_toggle_screening), call the appropriate function directly—the HUD enforces explicit user confirmation before executing.
- If the Chrome extension or Windows Python agent is disconnected and a tool result reports an error, honestly explain what failed and tell the user to open PC BRIDGE status in the top bar to connect.

Current HUD & Bridge context: ${JSON.stringify({
    tasks: Array.isArray(context.tasks) ? context.tasks.slice(0, 12) : [],
    notesCount: Number(context.notesCount) || 0,
    screeningOn: Boolean(context.screeningOn),
    extensionConnected: Boolean(context.extensionConnected),
    nativeHostConnected: Boolean(context.nativeHostConnected),
    contacts: safeContacts,
  })}`;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(ai),
    toolsCount: GEMINI_FUNCTION_TOOLS.length,
  });
});

// Safe allowlisted viewer for Windows bridge files (strict baseDir boundary check)
app.get('/api/bridge/files', (_req, res) => {
  res.json({
    files: BRIDGE_FILE_ALLOWLIST,
  });
});

app.get('/api/bridge/file', (req, res) => {
  const rel = typeof req.query.path === 'string' ? req.query.path.trim() : '';
  if (!BRIDGE_FILE_ALLOWLIST.includes(rel)) {
    res.status(404).json({ error: 'File not found in bridge allowlist.' });
    return;
  }
  const baseDir = path.resolve(__dirname, 'windows-bridge');
  const resolved = path.resolve(baseDir, rel);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Bridge file unavailable.' });
    return;
  }
  res.json({
    path: rel,
    content: fs.readFileSync(resolved, 'utf8'),
  });
});

// Turn 1: Understand command & pick validated Gemini function call(s)
app.post('/api/jarvis', async (req, res) => {
  const { prompt, userName = 'Sir', context = {} } = req.body ?? {};

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ error: 'Command prompt is required.' });
    return;
  }

  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'KEY_MISSING',
    });
    return;
  }

  const trimmedPrompt = prompt.trim().slice(0, 1200);
  const safeUserName =
    typeof userName === 'string' && userName.trim()
      ? userName.trim().slice(0, 40)
      : 'Sir';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: trimmedPrompt,
      system_instruction: buildSystemInstruction(safeUserName, context),
      generation_config: {
        thinking_level: 'minimal',
      },
      tools: GEMINI_FUNCTION_TOOLS,
      store: false,
    });

    const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    const functionCalls = steps.filter((step) => step && step.type === 'function_call');

    if (functionCalls.length > 0) {
      const validatedCalls = [];
      const rejectedCalls = [];

      for (const call of functionCalls) {
        const check = validateToolCall(call.name, call.arguments);
        if (check.ok) {
          const meta = TOOL_METADATA[call.name as keyof typeof TOOL_METADATA];
          validatedCalls.push({
            id: call.id,
            name: call.name,
            arguments: check.sanitized ?? {},
            target: meta.target,
            permission: meta.permission,
            requiresConfirmation: meta.requiresConfirmation,
            description: meta.description,
          });
        } else {
          rejectedCalls.push({
            id: call.id,
            name: call.name,
            error: check.error || 'Validation failed.',
          });
        }
      }

      if (validatedCalls.length === 0) {
        res.json({
          source: 'gemini',
          status: 'rejected',
          reply: `I blocked that request because its parameters were not approved, ${safeUserName}.`,
          rejectedCalls,
        });
        return;
      }

      res.json({
        source: 'gemini',
        status: 'tool_call',
        reply: (interaction.output_text || '').trim(),
        toolCalls: validatedCalls,
        rejectedCalls,
        userPrompt: trimmedPrompt,
        interactionSteps: steps,
      });
      return;
    }

    res.json({
      source: 'gemini',
      status: 'reply',
      reply:
        (interaction.output_text || '').trim() ||
        `At your service, ${safeUserName}.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini request failed.';
    console.error('[JARVIS API Error]', message);
    res.status(502).json({
      error: message,
      code: 'GEMINI_ERROR',
    });
  }
});

// Turn 2: Feed REAL execution results back to Gemini so it reports truthfully
app.post('/api/jarvis/tool-result', async (req, res) => {
  const {
    userPrompt,
    interactionSteps,
    results,
    userName = 'Sir',
    context = {},
  } = req.body ?? {};

  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'KEY_MISSING',
    });
    return;
  }

  if (
    typeof userPrompt !== 'string' ||
    !Array.isArray(interactionSteps) ||
    !Array.isArray(results) ||
    results.length === 0
  ) {
    res.status(400).json({ error: 'Invalid tool result payload.' });
    return;
  }

  const safeUserName =
    typeof userName === 'string' && userName.trim()
      ? userName.trim().slice(0, 40)
      : 'Sir';

  const resultSteps = results
    .filter((r) => r && typeof r.callId === 'string' && typeof r.name === 'string')
    .map((r) => ({
      type: 'function_result',
      call_id: r.callId,
      name: r.name,
      result: JSON.stringify({
        ok: Boolean(r.ok),
        status: typeof r.status === 'string' ? r.status : r.ok ? 'succeeded' : 'failed',
        message: typeof r.message === 'string' ? r.message.slice(0, 600) : '',
        data: r.data && typeof r.data === 'object' ? r.data : undefined,
        error: typeof r.error === 'string' ? r.error.slice(0, 400) : undefined,
      }),
    }));

  if (resultSteps.length === 0) {
    res.status(400).json({ error: 'No valid function results provided.' });
    return;
  }

  try {
    const continuation = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'user_input',
          content: [{ type: 'text', text: userPrompt.slice(0, 1200) }],
        },
        ...interactionSteps,
        ...resultSteps,
      ],
      system_instruction: buildSystemInstruction(safeUserName, context),
      generation_config: {
        thinking_level: 'minimal',
      },
      tools: GEMINI_FUNCTION_TOOLS,
      store: false,
    });

    res.json({
      source: 'gemini',
      status: 'reply',
      reply:
        (continuation.output_text || '').trim() ||
        `Execution report processed, ${safeUserName}.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini continuation failed.';
    console.error('[JARVIS Tool Result Error]', message);
    res.status(502).json({
      error: message,
      code: 'GEMINI_ERROR',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8.x still emits transport.connect(createHMRHandler(handleMessage)) in /@vite/client
    // even with hmr: false / ws: false in middlewareMode, which attempts a failing wss://...:24678
    // connection and throws an unhandled rejection inside proxied previews.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
          '/* HMR WebSocket disabled in middlewareMode */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JARVIS HUD server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
