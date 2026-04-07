export interface ChannelEnvelope<TPayload = unknown> {
  channel: string;
  conversationId: string;
  senderId: string;
  payload: TPayload;
}

export interface ChannelAdapter<TPayload = unknown> {
  name: string;
  normalize(input: unknown): Promise<ChannelEnvelope<TPayload>>;
}