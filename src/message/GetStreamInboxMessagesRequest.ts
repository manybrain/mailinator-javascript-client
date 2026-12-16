import { Request } from '../Request';
import { IRestResponse } from 'typed-rest-client/RestClient';
import { Inbox } from './Inbox';
import { MessageStream } from './MessageStream';
import { MessageStreamOptions } from './MessageStreamOptions';
import { createMessageStreamUrl, firstStreamMessage, openMessageStream } from './MessageStreamTransport';

export class GetStreamInboxMessagesRequest implements Request<Inbox> {
    constructor(private readonly domain: string,
                private readonly inbox: string,
                private readonly options: MessageStreamOptions = {}) {}

    /** Open a continuing stream. Consume it once and close it when finished. */
    stream(apiToken: string, { signal }: { signal?: AbortSignal } = {}): Promise<IRestResponse<MessageStream>> {
        return openMessageStream(createMessageStreamUrl(this.domain, this.inbox, this.options), apiToken, signal);
    }

    /** Return the first message as an Inbox, for compatibility with existing callers. */
    async execute(apiToken: string): Promise<IRestResponse<Inbox>> {
        return firstStreamMessage(await this.stream(apiToken));
    }
}
