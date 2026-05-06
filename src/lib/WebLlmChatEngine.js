import { CreateMLCEngine } from "@mlc-ai/web-llm";

const MODEL_INIT_TIMEOUT_MS = 90 * 1000;

export default class WebLlmChatEngine {
  constructor(modelId, onRespond, onStatus, onError = null) {
    this.modelId = modelId;
    this.respondHandler = onRespond;
    this.statusHandler = onStatus;
    this.errorHandler = onError;

    this.engine = null;
    this.currentModelId = null;
    this.modelCandidates = Array.isArray(modelId) ? modelId : [modelId];
    this.isSending = false;
    this.isReady = false;
    this.status = "Idle";
    this.progressText = "";
  }

  notifyStatusChange() {
    this.statusHandler?.({
      status: this.status,
      progressText: this.progressText,
      isReady: this.isReady,
      modelId: this.currentModelId,
    });
  }

  setProgress(progressText) {
    this.progressText = progressText;
    this.notifyStatusChange();
  }

  extractAssistantText(content) {
    if (typeof content === "string") {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === "string") return part;
          if (typeof part?.text === "string") return part.text;
          return "";
        })
        .join("\n")
        .trim();
    }

    if (content && typeof content === "object" && typeof content.text === "string") {
      return content.text;
    }

    return "";
  }

  async init() {
    if (this.engine) return;

    this.status = "Initializing engine...";
    this.isReady = false;
    this.notifyStatusChange();

    let lastError = null;
    for (const candidateId of this.modelCandidates) {
      try {
        this.currentModelId = candidateId;
        this.setProgress(`Loading model ${candidateId}...`);

        // Keep startup responsive by failing over to the next candidate quickly.
        const initPromise = CreateMLCEngine(candidateId, {
          initProgressCallback: (report) => {
            this.setProgress(report.text ?? `Loading model ${candidateId}...`);
          },
        });

        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => {
            reject(new Error(`Model initialization timeout after ${Math.round(MODEL_INIT_TIMEOUT_MS / 1000)} seconds for ${candidateId}`));
          }, MODEL_INIT_TIMEOUT_MS);
        });

        this.engine = await Promise.race([initPromise, timeoutPromise]);

        this.status = "Ready";
        this.isReady = true;
        this.notifyStatusChange();
        return;
      } catch (error) {
        lastError = error;
        this.engine = null;
        console.error(`Failed to load model ${candidateId}:`, error);
      }
    }

    const message = lastError instanceof Error ? lastError.message : String(lastError || "Failed to initialize model.");
    this.status = "Error";
    this.progressText = message;
    this.isReady = false;
    this.notifyStatusChange();
    this.errorHandler?.(lastError);
    throw lastError;
  }

  async sendMessage(messages, options = {}) {
    if (!this.engine) {
      await this.init();
    }

    if (!this.engine || this.isSending) return;

    if (!Array.isArray(messages) || messages.length === 0) return;

    this.isSending = true;
    this.status = "Generating response...";
    this.isReady = true;
    this.notifyStatusChange();

    try {
      const reply = await this.engine.chat.completions.create({
        messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 420,
        ...(options.responseFormat ? { response_format: options.responseFormat } : {}),
      });

      const rawContent = reply.choices?.[0]?.message?.content;
      const assistantContent = this.extractAssistantText(rawContent) || "(No response text)";
      this.respondHandler?.(assistantContent);
      this.status = "Ready";
      this.isReady = true;
      this.notifyStatusChange();
      return assistantContent;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.respondHandler?.(`Error: ${message}`);
      this.status = "Error";
      this.progressText = message;
      this.isReady = Boolean(this.engine);
      this.notifyStatusChange();
      this.errorHandler?.(error);
      return null;
    } finally {
      this.isSending = false;
      this.notifyStatusChange();
    }
  }
}
