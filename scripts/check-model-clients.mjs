import assert from 'node:assert/strict';
import { ChatOllama, ChatOpenAI } from 'langchain-typescript';
import { Router, startProxy } from 'litellm-typescript';
import { Ollama } from 'ollama-typescript/client';
import { VLLMClient } from 'vllm-typescript/client';

const prompt = 'Name two cities';
const messages = [{ role: 'user', content: prompt }];
const expected = 'Zürich, 東京';
const baseURL = 'http://127.0.0.1:11434';
const signal = AbortSignal.timeout(30_000);
const bodies = [];
let cancellations = 0;

// Keep the connection open after the last record. Each consumer owns its response.
async function provider(url, { body }) {
  assert.equal(String(url), baseURL + '/api/chat');
  const request = JSON.parse(body);
  assert.equal(request.model, 'cities');
  assert.equal(request.stream, true);
  assert.equal(request.messages[0].content, prompt);
  const records = ['Zürich, ', '東京', ''].map((content, index) => ({
    model: 'cities',
    message: { role: 'assistant', content },
    done: index === 2,
    ...(index === 2 ? { prompt_eval_count: 5, eval_count: 2, done_reason: 'stop' } : {}),
  }));
  const bytes = Buffer.from(records.map(record => JSON.stringify(record) + '\r\n').join(''));
  let offset = 0;
  const stream = new ReadableStream({
    pull(controller) {
      if (offset < bytes.length) controller.enqueue(Uint8Array.of(bytes[offset++]));
    },
    cancel() { cancellations++; },
  }, { highWaterMark: 0 });
  bodies.push(stream);
  return new Response(stream, { headers: { 'content-type': 'application/x-ndjson' } });
}

const local = new Ollama({ host: baseURL, fetch: provider });
const direct = await local.chat({ model: 'cities', messages, stream: true, signal });
const records = await Array.fromAsync(direct);
assert.equal(records.map(row => row.message.content).join(''), expected);
assert.equal(records.at(-1).done, true);

async function checkChain(chat) {
  const chunks = await Array.fromAsync(chat.stream(prompt, { signal }));
  assert.equal(chunks.map(chunk => chunk.content).join(''), expected);
  assert.equal(chunks.at(-1).usage_metadata.total_tokens, 7);
}
await checkChain(new ChatOllama({ model: 'cities', baseURL, fetch: provider }));

const router = new Router({
  model_list: [{ model_name: 'chat', litellm_params: { model: 'ollama/cities', api_base: baseURL } }],
  fetch: provider,
});
const proxy = await startProxy({ port: 0, router });
try {
  const client = new VLLMClient({ baseURL: proxy.url });
  const chat = await client.chat({
    model: 'chat', messages, stream: true, stream_options: { include_usage: true },
  }, { signal });
  const chunks = await Array.fromAsync(chat);
  assert.equal(chunks.map(chunk => chunk.choices[0]?.delta.content).join(''), expected);
  assert.equal(chunks.at(-1).usage.total_tokens, 7);
  await checkChain(new ChatOpenAI({ model: 'chat', baseURL: proxy.url + '/v1' }));
} finally {
  await proxy.close();
}
assert.equal(bodies.length, 4);
assert.equal(cancellations, bodies.length);
assert.ok(bodies.every(body => !body.locked));
console.log('PASS Ollama NDJSON and LiteLLM gateway streams in LangChain and vLLM');
