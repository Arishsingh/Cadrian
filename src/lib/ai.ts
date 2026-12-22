import "server-only";

/** The first model writes better answers. Each model has its own limits, so the second one takes over when the first can't answer. */
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

/** Asks the Groq model for an answer in a fixed JSON shape. Returns null when it can't answer, so callers can fall back to rules. */
export async function askAI(name: string, instructions: string, input: string, schema: object, maxTokens = 3000): Promise<unknown> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  for (const model of MODELS) {
    const answer = await askModel(key, model, name, instructions, input, schema, maxTokens);
    if (answer) return answer;
  }
  return null;
}

async function askModel(key: string, model: string, name: string, instructions: string, input: string, schema: object, maxTokens: number): Promise<unknown> {
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        reasoning_effort: "low",
        max_completion_tokens: maxTokens,
        messages: [{ role: "system", content: instructions }, { role: "user", content: input }],
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.error(`AI request failed: ${response.status} (${model})`);
      return null; // 429 means this model's limit was reached.
    }
    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
  } catch (error) {
    console.error("AI request failed:", error instanceof Error ? error.name : "unknown error");
    return null;
  }
}
