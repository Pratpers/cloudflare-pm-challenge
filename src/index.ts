/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

export interface Env {
  feedback_db: D1Database;
  AI: Ai;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Only allow POST requests
    if (request.method !== "POST") {
      return new Response("Please send a POST request with JSON body.", { status: 405 });
    }

    try {
      // 1. Parse the incoming JSON
      const body: any = await request.json();
      const text = body.text || "No feedback provided";

      // 2. Run Sentiment Analysis using Workers AI
      // Using a valid model ID for sentiment
      const aiResponse = await env.AI.run("@cf/meta/llama-3-8b-instruct", {
        messages: [
          { role: "system", content: "You are a helpful assistant. Analyze the sentiment of the following text. Respond with only one word: Positive, Negative, or Neutral." },
          { role: "user", content: text }
        ]
      });

      // @ts-ignore
      const sentiment = aiResponse.response || "Unknown";

      // 3. Save to Database (D1)
      const result = await env.feedback_db.prepare(
        "INSERT INTO feedback (raw_text, sentiment) VALUES (?, ?)"
      )
      .bind(text, sentiment)
      .run();

      // 4. Return the result
      return Response.json({
        success: true,
        original_text: text,
        analysis: sentiment,
        db_result: result
      });

    } catch (e: any) {
      return Response.json({ error: e.message }, { status: 500 });
    }
  },
};
