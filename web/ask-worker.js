let generate;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      const { pipeline, env } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      generate = await pipeline("text-generation", "onnx-community/Qwen2.5-0.5B-Instruct", {
        revision: "22942cb7d7ba4cc81bb4673549ca4d4614469b5e", dtype: "q8", device: "wasm",
        progress_callback(event) {
          if (event.status === "progress" && event.file?.endsWith(".onnx")) {
            self.postMessage({ type:"progress", mb:Math.floor(event.loaded / 1000000) });
          }
        }
      });
      self.postMessage({ type:"ready" });
    } else if (data.type === "generate") {
      const output = await generate(data.messages, { max_new_tokens:420, do_sample:false, repetition_penalty:1.12 });
      const generated = output[0].generated_text;
      const reply = Array.isArray(generated) ? generated.at(-1).content : generated;
      self.postMessage({ type:"reply", reply });
    }
  } catch {
    self.postMessage({ type:"failed" });
  }
};
