import type {
  RelayInboundMessage,
  RelayOutboundAudioMessage,
} from "../types/relay.types";

type MessageHandler = (message: RelayInboundMessage) => void;
type ConnectionHandler = (connected: boolean) => void;

export class InterviewRelayClient {
  private ws: WebSocket | null = null;
  private readonly messageHandlers = new Set<MessageHandler>();
  private readonly connectionHandlers = new Set<ConnectionHandler>();

  connect(wsUrl: string): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    this.disconnect();

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      const onOpen = () => {
        cleanup();
        this.notifyConnection(true);
        resolve();
      };

      const onError = () => {
        cleanup();
        this.notifyConnection(false);
        reject(new Error("WebSocket connection failed"));
      };

      const onClose = () => {
        this.notifyConnection(false);
      };

      const onMessage = (event: MessageEvent) => {
        void this.handleRawMessage(event.data);
      };

      const cleanup = () => {
        ws.removeEventListener("open", onOpen);
        ws.removeEventListener("error", onError);
      };

      ws.addEventListener("open", onOpen);
      ws.addEventListener("error", onError);
      ws.addEventListener("close", onClose);
      ws.addEventListener("message", onMessage);
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.notifyConnection(false);
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  onConnectionChange(handler: ConnectionHandler): () => void {
    this.connectionHandlers.add(handler);
    return () => {
      this.connectionHandlers.delete(handler);
    };
  }

  sendAudio(message: RelayOutboundAudioMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    this.ws.send(JSON.stringify(message));
  }

  private notifyConnection(connected: boolean): void {
    this.connectionHandlers.forEach((handler) => {
      handler(connected);
    });
  }

  private async handleRawMessage(data: unknown): Promise<void> {
    try {
      const raw = await this.normalizeIncoming(data);
      if (!raw) return;

      const parsed: unknown = JSON.parse(raw);

      if (!parsed || typeof parsed !== "object") {
        return;
      }

      const message = parsed as RelayInboundMessage;

      this.messageHandlers.forEach((handler) => {
        handler(message);
      });
    } catch (error) {}
  }

  private async normalizeIncoming(data: unknown): Promise<string | null> {
    if (typeof data === "string") return data;
    if (data instanceof Blob) return data.text();
    if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
    return null;
  }
}
