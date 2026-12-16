/** Optional query parameters accepted by both message streaming endpoints. */
export interface MessageStreamOptions {
    full?: boolean;
    limit?: number;
    throttleInterval?: number;
    delete?: string;
}
