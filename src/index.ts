import { Buffer } from 'node:buffer';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import process from 'node:process';
import OAuth2Server from '@node-oauth/oauth2-server';
import Model from './model.js';

const Request = OAuth2Server.Request;
const Response = OAuth2Server.Response;
/**
 * OAuth 2.0 server backed by the application's in-memory model.
 */
const oauth = new OAuth2Server({ model: new Model() });

/** Port on which the HTTP server listens, defaulting to 3000. */
const port = Number.parseInt(process.env.PORT ?? '3000', 10);

/**
 * Serializes a JSON response and sends it through the Node.js HTTP response.
 *
 * @param response - The underlying Node.js response.
 * @param status - HTTP status code to return.
 * @param body - Value to serialize as JSON.
 * @param headers - Optional headers to merge into the response.
 */
function sendJson(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
    const payload = JSON.stringify(body);

    response.writeHead(status, {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        ...headers
    });
    response.end(payload);
}

/**
 * Copies an OAuth library response into the Node.js HTTP response.
 *
 * The library can provide a protocol-specific body, status, and headers.
 * Missing statuses fall back to 200 because the response object starts in a
 * successful state.
 *
 * @param httpResponse - The underlying Node.js response.
 * @param oauthResponse - The response populated by the OAuth library.
 */
function sendOAuthResponse(httpResponse: ServerResponse, oauthResponse: OAuth2Server.Response): void {
    sendJson(
        httpResponse,
        oauthResponse.status ?? 200,
        oauthResponse.body,
        oauthResponse.headers
    );
}

/**
 * Reads and decodes an application/x-www-form-urlencoded request body.
 *
 * @param request - Incoming request whose stream should be consumed.
 * @returns The decoded form fields.
 * @throws If the body exceeds the 16 KiB limit.
 */
async function readFormBody(request: IncomingMessage): Promise<Record<string, string>> {
    const chunks: Buffer[] = [];
    let size = 0;

    for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;

        if (size > 16 * 1024) {
            throw new Error('Request body is too large');
        }

        chunks.push(buffer);
    }

    return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
}

/**
 * Adapts a Node.js request to the request shape expected by the OAuth server.
 *
 * @param request - Incoming HTTP request.
 * @param body - Parsed form fields, if the endpoint accepts a body.
 * @returns A request that can be passed to the OAuth library.
 */
function createOAuthRequest(
    request: IncomingMessage,
    body: Record<string, string> = {}
): OAuth2Server.Request {
    const url = new URL(request.url ?? '/', 'http://localhost');

    return new Request({
        headers: request.headers,
        method: request.method ?? 'GET',
        query: Object.fromEntries(url.searchParams),
        body
    });
}

/**
 * Converts a structured OAuth error into an HTTP status and JSON body.
 *
 * Unknown errors are intentionally rethrown so programming errors are not
 * misrepresented as valid OAuth protocol errors.
 *
 * @param error - Value thrown by the OAuth library.
 * @returns The HTTP status and OAuth error payload.
 * @throws The original value when it is not a recognizable OAuth error.
 */
function oauthErrorBody(error: unknown): { status: number; body: { error: string; error_description: string } } {
    if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof error.code === 'number' &&
        'name' in error &&
        typeof error.name === 'string' &&
        'message' in error &&
        typeof error.message === 'string'
    ) {
        return {
            status: error.code,
            body: {
                error: error.name,
                error_description: error.message
            }
        };
    }

    throw error;
}

/**
 * Routes the supported OAuth token and protected-resource requests.
 *
 * `POST /oauth/token` issues tokens using the client credentials grant.
 * `GET /protected` authenticates a bearer token and requires the `read` scope.
 */
const server = createServer(async (request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;

    if (pathname === '/oauth/token' && request.method === 'POST') {
        const oauthResponse = new Response();

        try {
            const body = await readFormBody(request);
            await oauth.token(createOAuthRequest(request, body), oauthResponse);
        } catch (error) {
            // Preserve a protocol response already prepared by the OAuth library.
            if (oauthResponse.status === 200) {
                const { status, body } = oauthErrorBody(error);
                oauthResponse.status = status;
                oauthResponse.body = body;
            }
        }

        sendOAuthResponse(response, oauthResponse);
        return;
    }

    if (pathname === '/protected' && request.method === 'GET') {
        const oauthResponse = new Response();

        try {
            const token = await oauth.authenticate(
                createOAuthRequest(request),
                oauthResponse,
                { scope: ['read'] }
            );

            sendJson(response, 200, {
                message: 'Authenticated successfully.',
                clientId: token.client.id,
                scope: token.scope
            }, oauthResponse.headers);
        } catch (error) {
            const { status, body } = oauthErrorBody(error);
            sendJson(response, status, body, oauthResponse.headers);
        }
        return;
    }

    sendJson(response, 404, { error: 'not_found' });
});

/** Starts the configured HTTP server. */
server.listen(port, () => {
    console.log(`OAuth server listening on http://localhost:${port}`);
});
