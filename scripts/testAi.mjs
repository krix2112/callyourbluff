import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function localEnv() {
  try {
    return Object.fromEntries(readFileSync(resolve(process.cwd(), '.env.local'), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const separator = line.indexOf('=');
        if (separator < 0) return ['', ''];
        const key = line.slice(0, separator).trim();
        const value = line.slice(separator + 1).trim().replace(/^("|')(.*)\1$/, '$2');
        return [key, value];
      }));
  } catch {
    return {};
  }
}

const fileEnv = localEnv();
const apiKey = process.env.AI_API_KEY || fileEnv.AI_API_KEY;
const model = process.env.AI_MODEL || fileEnv.AI_MODEL || 'gemini-3.8-flash';
if (!apiKey) {
  console.error('AI_API_KEY is missing. Set it in .env.local or the environment.');
  process.exit(1);
}

console.log(`Model: ${model}`);
try {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Reply with the single word pong.' }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const text = (await response.text()).replaceAll(apiKey, '[REDACTED]');
  console.log(`HTTP status: ${response.status}`);
  console.log(`Response (first 200 chars): ${text.slice(0, 200)}`);
  if (!response.ok) process.exitCode = 1;
} catch (error) {
  const message = error instanceof Error ? error.message : 'Request failed';
  console.error(`AI test request failed: ${message.replaceAll(apiKey, '[REDACTED]')}`);
  process.exitCode = 1;
}
