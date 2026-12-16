/** A message event from the Mailinator stream (summary or full message). */
export interface StreamMessage {
    id?: string;
    subject?: string;
    from?: string;
    origfrom?: string;
    to?: string;
    time?: number;
    seconds_ago?: number;
    source?: string;
    domain?: string;
    fromfull?: string;
    ip?: string;
    ttl?: number;
    headers?: Record<string, string | string[]>;
    parts?: Array<Record<string, unknown>>;
    [key: string]: unknown;
}
