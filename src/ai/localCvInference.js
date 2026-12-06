import { env, pipeline } from "@huggingface/transformers";
import { LOCAL_CV_MODEL } from "./localCvModelInfo";

env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;

const CACHE_KEY = env.cacheKey || "transformers-cache";
const MODEL_FILES = [
  "config.json",
  "tokenizer.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];

export async function getLocalCvModelCacheUrls() {
  if (typeof caches === "undefined") return [];
  try {
    const cache = await caches.open(CACHE_KEY);
    return (await cache.keys())
      .map((request) => request.url)
      .filter((url) => url.includes(LOCAL_CV_MODEL.id));
  } catch {
    return [];
  }
}

export async function inspectLocalCvModelCache() {
  const urls = await getLocalCvModelCacheUrls();
  const isCached = MODEL_FILES.every((file) =>
    urls.some((url) => new URL(url).pathname.endsWith(`/${file}`))
  );
  return { isCached, hasCache: urls.length > 0, urls };
}

export async function deleteLocalCvModelCache(preserveUrls = []) {
  if (typeof caches === "undefined") return 0;
  const cache = await caches.open(CACHE_KEY);
  const requests = await cache.keys();
  const modelRequests = requests.filter((request) =>
    request.url.includes(LOCAL_CV_MODEL.id) && !preserveUrls.includes(request.url)
  );
  const deleted = await Promise.all(modelRequests.map((request) => cache.delete(request)));
  return deleted.filter(Boolean).length;
}

export async function loadLocalCvPipeline(onProgress) {
  return pipeline("text2text-generation", LOCAL_CV_MODEL.id, {
    dtype: "q8",
    session_options: { graphOptimizationLevel: "basic" },
    progress_callback: onProgress,
  });
}
