# OAuth2 Demo Server

A small OAuth 2.0 authorization server built with Node.js, TypeScript, and
`@node-oauth/oauth2-server`. It demonstrates the client credentials grant and
protects an HTTP endpoint with a bearer access token.

> This project is intended for learning and local development. Clients and
> tokens are stored in memory, and the included credentials must not be used in
> production.

## Features

- OAuth 2.0 client credentials grant
- Bearer token authentication
- Scope validation for the `read` scope
- In-memory client and token storage
- Request body size limit for the token endpoint
- Ready-to-use requests in `src/test/tests.rest`

## Requirements

- Node.js 20 or newer
- npm

## Installation

```bash
npm install
```

## Development

Start the server in watch mode:

```bash
npm run dev
```

The server listens on `http://localhost:3000` by default. Set `PORT` to use a
different port:

```bash
PORT=4000 npm run dev
```

## Demo credentials

| Value | Description |
| --- | --- |
| `demo-client` | Client ID |
| `demo-secret` | Client secret |
| `read` | Granted scope used by the protected endpoint |
| `write` | Additional scope available to the client |
| `foobar` | Preconfigured demo bearer token with the `read` scope |

The client credentials and tokens are defined in `src/model.ts`. Generated
tokens are stored only in memory and are lost when the server restarts.

## Obtain an access token

Send a form-encoded request to the token endpoint:

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'grant_type=client_credentials' \
  --data-urlencode 'client_id=demo-client' \
  --data-urlencode 'client_secret=demo-secret' \
  --data-urlencode 'scope=read'
```

Example response:

```json
{
  "access_token": "<generated-token>",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "read"
}
```

## Access the protected endpoint

Pass the returned access token as a bearer token:

```bash
curl http://localhost:3000/protected \
  -H 'Authorization: Bearer <generated-token>'
```

Example response:

```json
{
  "message": "Authenticated successfully.",
  "clientId": "demo-client",
  "scope": ["read"]
}
```

For a quick local test, the preconfigured `foobar` token can also be used:

```bash
curl http://localhost:3000/protected \
  -H 'Authorization: Bearer foobar'
```

## Endpoints

| Method | Path | Authentication | Description |
| --- | --- | --- | --- |
| `POST` | `/oauth/token` | Client credentials in the form body | Issues an access token |
| `GET` | `/protected` | Bearer token with the `read` scope | Returns the authenticated client |

Unsupported routes return `404 Not Found`.

## REST Client

Open `src/test/tests.rest` in VS Code with a compatible REST client extension.
The file contains requests for:

- Obtaining an access token
- Reusing the returned token automatically
- Calling the protected endpoint with the demo token
- Invalid client credentials
- Missing authentication
- Unknown routes

## Scripts

```bash
npm run dev        # Start the TypeScript server in watch mode
npm run build      # Compile TypeScript into dist/
npm run start      # Run the compiled server
npm run typecheck  # Type-check without emitting files
```

## Production considerations

Before using this architecture outside a local demo:

- Store clients and tokens in a persistent, secure data store.
- Load credentials and secrets from a secret manager.
- Use HTTPS and protect client credentials in transit.
- Add rate limiting and operational logging.
- Review token lifetime, supported scopes, and grant policies.
- Prevent secrets and generated credentials from entering source control.
