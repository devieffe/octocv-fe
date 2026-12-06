import { buildLocalCvPrompt, keepFactSafeRewrite } from "./localCvPrompt";

function makePipeline(rewrite, dispose) {
  return {
    async rewriteText(source, role, section) {
      const original = String(source || "").trim();
      if (!original) return original;
      const candidate = await rewrite(original, role, section);
      return keepFactSafeRewrite(original, candidate);
    },
    dispose,
  };
}

async function loadOnMainThread(onProgress, signal) {
  if (signal.aborted) throw new DOMException("Model loading cancelled.", "AbortError");
  const { loadLocalCvPipeline } = await import("./localCvInference");
  const model = await loadLocalCvPipeline(onProgress);
  if (signal.aborted) {
    await model.dispose();
    throw new DOMException("Model loading cancelled.", "AbortError");
  }
  return makePipeline(async (prompt) => {
    const prompt = buildLocalCvPrompt(prompt, role, section);
    const result = await model(prompt, { max_new_tokens: 112, num_beams: 3 });
    return result[0]?.generated_text || "";
  }, () => model.dispose());
}

export function loadLocalCvModel(onProgress, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Model loading cancelled.", "AbortError"));
      return;
    }

    let worker;
    try {
      worker = new Worker(new URL("../workers/localCvModel.worker.js", import.meta.url), { type: "module" });
    } catch {
      void loadOnMainThread(onProgress, signal).then(resolve, reject);
      return;
    }

    const requests = new Map();
    let nextId = 0;
    let initialized = false;
    let disposed = false;
    let fallbackStarted = false;
    let resolveDispose;

    const close = (error) => {
      if (disposed) return;
      disposed = true;
      worker.terminate();
      signal.removeEventListener("abort", abort);
      if (!initialized) reject(error);
      for (const request of requests.values()) request.reject(error);
      requests.clear();
      resolveDispose?.();
    };

    const fallbackToMainThread = async () => {
      if (disposed || initialized || fallbackStarted) return;
      fallbackStarted = true;
      worker.terminate();
      try {
        const pipeline = await loadOnMainThread(onProgress, signal);
        if (disposed || signal.aborted) {
          await pipeline.dispose();
          return;
        }
        initialized = true;
        resolve(pipeline);
      } catch (error) {
        close(error instanceof Error ? error : new Error(String(error)));
      }
    };

    const abort = () => close(new DOMException("Model loading cancelled.", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = () => {
      if (initialized) close(new Error("Local CV model worker failed."));
      else void fallbackToMainThread();
    };
    worker.onmessage = (event) => {
      if (disposed) return;
      const message = event.data || {};
      if (message.type === "progress") {
        onProgress(message.progress);
      } else if (message.type === "loaded") {
        initialized = true;
        resolve(makePipeline(
          (source, role, section) => new Promise((resolveRequest, rejectRequest) => {
            if (disposed) return rejectRequest(new Error("Local model was closed."));
            const id = ++nextId;
            requests.set(id, {
              resolve: (text) => resolveRequest(text),
              reject: rejectRequest,
            });
            worker.postMessage({ type: "rewrite", id, source, role, section });
          }),
          async () => {
            if (disposed) return;
            const disposedPromise = new Promise((done) => { resolveDispose = done; });
            worker.postMessage({ type: "dispose" });
            await Promise.race([disposedPromise, new Promise((done) => setTimeout(done, 1000))]);
            close(new Error("Local model closed."));
          }
        ));
      } else if (message.type === "disposed") {
        resolveDispose?.();
      } else if (message.type === "error" && message.id !== undefined) {
        requests.get(message.id)?.reject(new Error(message.error || "Local CV rewrite failed."));
        requests.delete(message.id);
      } else if (message.type === "error") {
        close(new Error(message.error || "Local CV model failed to load."));
      } else if (message.type === "result") {
        const request = requests.get(message.id);
        if (request) {
          request.resolve(message.text || "");
          requests.delete(message.id);
        }
      }
    };
    worker.postMessage({ type: "load" });
  });
}
