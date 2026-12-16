import { HttpClient } from 'typed-rest-client/HttpClient';
import { IRequestHandler } from 'typed-rest-client/Interfaces';
import { IRestResponse } from 'typed-rest-client/RestClient';
import { AUTHORIZATION, COMMON_USER_AGENT } from '../Constants';
import { Inbox } from './Inbox';
import { MessageStream, createMessageStream } from './MessageStream';
import { MessageStreamOptions } from './MessageStreamOptions';

export function createMessageStreamUrl(domain: string, inbox: string | undefined,
                                       options: MessageStreamOptions): string {
    const path = `/api/v2/domains/${encodeURIComponent(domain)}/stream` +
        (inbox === undefined ? '' : `/${encodeURIComponent(inbox)}`);
    const url = new URL(path, 'https://api.mailinator.com');
    for (const key of ['full', 'limit', 'throttleInterval', 'delete'] as const) {
        const value = options[key];
        if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
}

export async function openMessageStream(url: string, apiToken: string,
                                        signal?: AbortSignal): Promise<IRestResponse<MessageStream>> {
    const handlers: IRequestHandler[] = signal ? [{
        prepareRequest(options) { options.signal = signal; },
        canHandleAuthentication() { return false; },
        async handleAuthentication() { throw new Error('Unexpected authentication challenge'); }
    }] : [];
    // Keep typed-rest-client's proxy support while passing cancellation to Node's request.
    const client = new HttpClient(COMMON_USER_AGENT, handlers);
    const response = await client.get(url, {
        [AUTHORIZATION]: apiToken,
        Accept: 'text/event-stream',
        'Accept-Encoding': 'identity'
    });
    const source = response.message;
    if (source.statusCode !== 200) {
        source.destroy();
        throw new Error(`API returned HTTP ${source.statusCode}: Stream failed to open`);
    }
    return {
        statusCode: source.statusCode,
        headers: source.headers,
        result: createMessageStream(source)
    };
}

/** Preserve the existing execute() first-message Inbox response. */
export async function firstStreamMessage(response: IRestResponse<MessageStream>): Promise<IRestResponse<Inbox>> {
    const messages = response.result!;
    try {
        const next = await messages.next();
        if (next.done) throw new Error('Stream ended without message');
        const message = next.value;
        return {
            statusCode: response.statusCode,
            headers: response.headers,
            // The legacy Inbox model requires fields the historical adapter never populated.
            result: { domain: message.domain, to: message.to, msgs: [message] } as unknown as Inbox
        };
    } finally {
        await messages.return();
    }
}
