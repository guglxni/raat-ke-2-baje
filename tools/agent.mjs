// A small agent loop on Sarvam's conversation model: it picks a tool, our code runs it and tells it what happened,
// and it picks again, until it uses the tool that ends its turn.
import { think } from './sarvam.mjs';

export const tool = (name, description, properties = {}, required = Object.keys(properties)) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});

const AFTER_LOOKING = ['write_down', 'speak'];

// toolsNow() gives the tools for the next step, so that what is used up can disappear. run(name, args) does the
// work and returns { say } for the model to read, and { end } when the turn is over. The last step has to be `last`.
// `messages` grows, which is the agent's memory. Returns `end`, or null when it ran out of steps or time.
export async function runAgent({ messages, toolsNow, run, last, steps = 5, ms = 7000 }, options) {
  const until = Date.now() + ms;
  for (let i = 0; i < steps; i++) {
    const left = until - Date.now();
    if (left < 300) break;
    const hurry = i >= steps - 2 || left < ms / 2;
    const message = await think(
      { messages, tools: toolsNow(), must: hurry ? last : undefined, ms: left },
      options,
    );
    if (!message) break;
    messages.push(message);
    // Speaking or writing in the same breath as looking at something would be a guess, so the look comes first.
    const early =
      message.tool_calls.length > 1 && message.tool_calls.some((c) => c.function.name === 'look_at');
    let end = null;
    for (const c of message.tool_calls) {
      let args = {};
      try {
        args = JSON.parse(c.function.arguments || '{}') ?? {};
      } catch {}
      const done =
        early && AFTER_LOOKING.includes(c.function.name)
          ? { say: 'Not yet. Read first what you found, then do this again.' }
          : run(c.function.name, args);
      end ??= done.end ?? null;
      messages.push({ role: 'tool', tool_call_id: c.id, content: done.say ?? 'Done.' });
    }
    if (end) return end;
  }
  return null;
}
