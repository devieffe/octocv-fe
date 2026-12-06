import { loadLocalCvPipeline } from "../ai/localCvInference";
import { buildLocalCvPrompt, keepFactSafeRewrite } from "../ai/localCvPrompt";

let model = null;
let queue = Promise.resolve();

self.addEventListener("message", (event) => {
  const message = event.data || {};

  if (message.type === "load") {
    void loadLocalCvPipeline((progress) => self.postMessage({ type: "progress", progress }))
      .then((loadedModel) => {
        model = loadedModel;
        self.postMessage({ type: "loaded" });
      })
      .catch((error) => {
        self.postMessage({ type: "error", error: String(error?.message || error) });
      });
    return;
  }

  if (message.type === "dispose") {
    void (async () => {
      await model?.dispose();
      model = null;
      self.postMessage({ type: "disposed" });
      self.close();
    })();
    return;
  }

  if (message.type !== "rewrite") return;
  queue = queue.then(async () => {
    try {
      if (!model) throw new Error("The local CV model is not ready.");
      const source = String(message.source || "").trim();
      const prompt = buildLocalCvPrompt(source, message.role, message.section);
      const result = await model(prompt, { max_new_tokens: 112, num_beams: 3 });
      const rewritten = result[0]?.generated_text?.trim() || source;
      self.postMessage({
        type: "result",
        id: message.id,
        text: keepFactSafeRewrite(source, rewritten),
      });
    } catch (error) {
      self.postMessage({ type: "error", id: message.id, error: String(error?.message || error) });
    }
  });
});
