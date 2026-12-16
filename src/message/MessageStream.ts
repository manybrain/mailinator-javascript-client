import { Readable } from 'stream';
import { StringDecoder } from 'string_decoder';
import { StreamMessage } from './StreamMessage';

function parseMessage(line: string): StreamMessage | undefined {
    const event: unknown = JSON.parse(line);
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
        throw new Error('Expected a message stream object');
    }
    if ('ping' in event) return undefined;
    return event as StreamMessage;
}

/** Decode the CRLF-delimited JSON wire format, excluding keepalives. */
export async function* readMessageStream(source: Readable): AsyncGenerator<StreamMessage> {
    const decoder = new StringDecoder('utf8');
    let buffer = '';
    try {
        for await (const chunk of source) {
            buffer += decoder.write(chunk);
            let boundary: number;
            while ((boundary = buffer.indexOf('\r\n')) !== -1) {
                const line = buffer.slice(0, boundary);
                buffer = buffer.slice(boundary + 2);
                if (!line.trim()) continue;
                const message = parseMessage(line);
                if (message) yield message;
            }
        }
        buffer += decoder.end();
        if (buffer.trim()) throw new Error('Message stream ended with an incomplete record');
    } finally {
        source.destroy();
    }
}

/** A single-consumer message iterator. Close it when it will not be consumed. */
export interface MessageStream extends AsyncIterableIterator<StreamMessage> {
    close(): void;
    return(): Promise<IteratorResult<StreamMessage>>;
}

/** Closing also interrupts an idle read or a stream that has never been read. */
export function createMessageStream(source: Readable): MessageStream {
    const reader = readMessageStream(source);
    let closed = false;
    // A response can fail after headers arrive but before iteration starts.
    // Node retains the error for the reader; this listener prevents an unhandled event.
    const onError = () => {};
    source.on('error', onError);
    source.once('close', () => source.removeListener('error', onError));
    const close = () => {
        closed = true;
        source.destroy();
    };
    return {
        [Symbol.asyncIterator]() { return this; },
        close,
        async next() {
            if (closed) return { done: true, value: undefined };
            try {
                return await reader.next();
            } catch (error) {
                if (closed) return { done: true, value: undefined };
                throw error;
            }
        },
        async return() {
            close();
            await reader.return(undefined);
            return { done: true, value: undefined };
        }
    };
}
