import { Readable } from 'stream';
import { createMessageStream } from '../../src/message/MessageStream';
import { createMessageStreamUrl, firstStreamMessage } from '../../src/message/MessageStreamTransport';
import { GetStreamDomainMessagesRequest, GetStreamInboxMessagesRequest } from '../../src';

describe('Message stream requests', () => {
    it.each([
        [undefined, '/api/v2/domains/private/stream'],
        ['signup', '/api/v2/domains/private/stream/signup']
    ])('serializes documented options for inbox %s', (inbox, expectedPath) => {
        const url = new URL(createMessageStreamUrl('private', inbox, {
            full: false, limit: 2, throttleInterval: 2000, delete: '5m'
        }));
        expect(url.origin).toBe('https://api.mailinator.com');
        expect(url.pathname).toBe(expectedPath);
        expect(Object.fromEntries(url.searchParams)).toEqual({
            full: 'false', limit: '2', throttleInterval: '2000', delete: '5m'
        });
    });

    it('does not send unspecified query options', () => {
        const url = new URL(createMessageStreamUrl('private', undefined, {}));
        expect(url.search).toBe('');
    });

    it('encodes inbox path characters rather than interpreting them as a query', () => {
        const url = new URL(createMessageStreamUrl('private', 'signup?tag=value', {}));
        expect(decodeURIComponent(url.pathname.split('/').pop()!)).toBe('signup?tag=value');
        expect(url.search).toBe('');
    });

    it('preserves the legacy first-message Inbox response and closes the stream', async () => {
        const first = { id: 'first', domain: 'example-private.com', to: 'signup', subject: 'first' };
        const second = { id: 'second', domain: 'example-private.com', to: 'signup', subject: 'second' };
        const source = Readable.from([Buffer.from([first, second].map(value => JSON.stringify(value) + '\r\n').join(''))]);
        const response = await firstStreamMessage({
            statusCode: 200, headers: { 'content-type': 'text/event-stream' }, result: createMessageStream(source)
        });
        expect(response).toEqual({
            statusCode: 200,
            headers: { 'content-type': 'text/event-stream' },
            result: { domain: first.domain, to: first.to, msgs: [first] }
        });
        expect(source.destroyed).toBe(true);
    });

    it('preserves the legacy error when a stream ends without a message', async () => {
        const source = Readable.from([Buffer.from('{"ping":1}\r\n')]);
        await expect(firstStreamMessage({ statusCode: 200, headers: {}, result: createMessageStream(source) }))
            .rejects.toThrow('Stream ended without message');
        expect(source.destroyed).toBe(true);
    });

    it.each([
        new GetStreamDomainMessagesRequest('private'),
        new GetStreamInboxMessagesRequest('private', 'signup')
    ])('honors cancellation before opening a connection', async request => {
        const controller = new AbortController();
        controller.abort();
        await expect(request.stream('unused-token', { signal: controller.signal }))
            .rejects.toMatchObject({ name: 'AbortError' });
    });
});
