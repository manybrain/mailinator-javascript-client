import { addAbortSignal, PassThrough, Readable } from 'stream';
import { createMessageStream, readMessageStream } from '../../src/message/MessageStream';

describe('Message stream decoding', () => {
    it('delivers successive messages across HTTP chunks and skips keepalives', async () => {
        const first = {
            id: 'signup-1',
            domain: 'example-private.com',
            to: 'signup',
            subject: 'Confirm your account ✉️',
            source: 'EMAIL'
        };
        const second = {
            id: 'signup-2',
            domain: 'example-private.com',
            to: 'signup',
            subject: 'Your account is ready',
            source: 'EMAIL'
        };
        const payload = Buffer.from(
            [ { ping: 1 }, first, { ping: 1 }, second ]
                .map(event => JSON.stringify(event) + '\r\n')
                .join(''),
            'utf8'
        );
        // Real Node stream chunks can split both UTF-8 characters and CRLF delimiters.
        const characterSplit = payload.indexOf(Buffer.from('✉')) + 1;
        const delimiterSplit = payload.indexOf('\r\n') + 1;
        const source = Readable.from([
            payload.subarray(0, delimiterSplit),
            payload.subarray(delimiterSplit, characterSplit),
            payload.subarray(characterSplit)
        ]);
        const messages: unknown[] = [];

        for await (const message of readMessageStream(source)) {
            messages.push(message);
        }

        expect(messages).toEqual([first, second]);
    });
});

describe('Message stream lifecycle', () => {
    it('closes a stream before the first read', async () => {
        const source = new PassThrough();
        const messages = createMessageStream(source);
        try {
            await messages.return!();
            expect(source.destroyed).toBe(true);
        } finally {
            source.destroy();
        }
    });

    it('closes an idle stream while a read is pending', async () => {
        const source = new PassThrough();
        const messages = createMessageStream(source);
        const pending = messages.next();
        const closing = messages.return!();
        try {
            expect(source.destroyed).toBe(true);
        } finally {
            source.end();
            await Promise.all([pending, closing]);
        }
    });

    it('closes the source when a consumer breaks iteration', async () => {
        const source = new PassThrough();
        source.write(JSON.stringify({ id: 'message-1' }) + '\r\n');
        for await (const message of createMessageStream(source)) {
            expect(message.id).toBe('message-1');
            break;
        }
        expect(source.destroyed).toBe(true);
    });

    it('preserves full-message content including nested objects and escaped delimiters', async () => {
        const message = {
            id: 'full-1',
            headers: { received: ['first hop', 'second hop'] },
            parts: [{ body: 'quoted "text" with {braces} and \r\n' }]
        };
        const messages = createMessageStream(Readable.from([Buffer.from(JSON.stringify(message) + '\r\n')]));
        expect(await messages.next()).toEqual({ value: message, done: false });
        expect((await messages.next()).done).toBe(true);
    });

    it('finishes a stream containing only keepalives', async () => {
        const messages = createMessageStream(Readable.from([Buffer.from('{"ping":1}\r\n')]));
        expect((await messages.next()).done).toBe(true);
    });

    it('propagates network errors to a pending reader', async () => {
        const source = new PassThrough();
        const messages = createMessageStream(source);
        const pending = messages.next();
        source.destroy(new Error('connection lost'));
        await expect(pending).rejects.toThrow('connection lost');
        expect(source.destroyed).toBe(true);
    });

    it('propagates malformed JSON and closes the source', async () => {
        const source = Readable.from([Buffer.from('{invalid}\r\n')]);
        await expect(createMessageStream(source).next()).rejects.toThrow(SyntaxError);
        expect(source.destroyed).toBe(true);
    });

    it('reports a truncated record instead of silently losing it', async () => {
        const messages = createMessageStream(Readable.from([Buffer.from('{"id":"partial"')]));
        await expect(messages.next()).rejects.toThrow('incomplete record');
    });
});

describe('Message stream cancellation', () => {
    it('propagates abort to an idle reader', async () => {
        const controller = new AbortController();
        const source = addAbortSignal(controller.signal, new PassThrough());
        const messages = createMessageStream(source);
        const pending = messages.next();
        controller.abort();
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        expect(source.destroyed).toBe(true);
    });

    it('retains an abort that arrives before iteration starts', async () => {
        const controller = new AbortController();
        const source = addAbortSignal(controller.signal, new PassThrough());
        const messages = createMessageStream(source);
        controller.abort();
        await expect(messages.next()).rejects.toMatchObject({ name: 'AbortError' });
    });
});

describe('Message stream close and early failures', () => {
    it('close interrupts a pending read without waiting for another message', async () => {
        const source = new PassThrough();
        const messages = createMessageStream(source);
        const pending = messages.next();
        messages.close();
        expect(source.destroyed).toBe(true);
        expect((await pending).done).toBe(true);
        expect((await messages.next()).done).toBe(true);
    });

    it('retains a source error emitted before iteration starts', async () => {
        const source = new PassThrough();
        const messages = createMessageStream(source);
        source.destroy(new Error('connection lost before first read'));
        await new Promise<void>(resolve => source.once('close', resolve));
        await expect(messages.next()).rejects.toThrow('connection lost before first read');
    });
});
