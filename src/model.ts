import type OAuth2Server from '@node-oauth/oauth2-server';
import { randomBytes } from 'node:crypto';

export default class Model implements OAuth2Server.ClientCredentialsModel {
    private readonly clients: OAuth2Server.Client[] = [
        {
            id: 'demo-client',
            secret: 'demo-secret',
            grants: ['client_credentials'],
            scopes: ['read', 'write']
        }
    ];

    private readonly tokens = new Map<string, OAuth2Server.Token>([
        [
            'foobar',
            {
                accessToken: 'foobar',
                accessTokenExpiresAt: new Date('2099-01-01T00:00:00.000Z'),
                scope: ['read'],
                client: this.clients[0]!,
                user: { id: 'demo-client' }
            }
        ]
    ]);

    async getUserFromClient(client: OAuth2Server.Client): Promise<OAuth2Server.User | OAuth2Server.Falsey> {
        const registeredClient = this.clients.find(({ id }) => id === client.id);

        return registeredClient ? { id: registeredClient.id } : false;
    }

    async validateScope(
        _user: OAuth2Server.User,
        client: OAuth2Server.Client,
        scope: string[] = []
    ): Promise<string[] | OAuth2Server.Falsey> {
        const allowedScopes = Array.isArray(client.scopes) ? client.scopes : [];
        const isValid = scope.every((requestedScope) => allowedScopes.includes(requestedScope));

        return isValid ? scope : false;
    }

    async generateAccessToken(
        _client: OAuth2Server.Client,
        _user: OAuth2Server.User,
        _scope: string[]
    ): Promise<string> {
        return randomBytes(32).toString('hex');
    }

    async getClient(clientId: string, clientSecret?: string): Promise<OAuth2Server.Client | OAuth2Server.Falsey> {
        const client = this.clients.find(({ id }) => id === clientId);

        if (!client || (clientSecret !== undefined && client.secret !== clientSecret)) {
            return false;
        }

        return client;
    }

    async saveToken(
        token: Omit<OAuth2Server.Token, 'client' | 'user'>,
        client: OAuth2Server.Client,
        user: OAuth2Server.User
    ): Promise<OAuth2Server.Token | OAuth2Server.Falsey> {
        const savedToken: OAuth2Server.Token = {
            ...token,
            accessToken: token.accessToken,
            client,
            user
        };
        this.tokens.set(savedToken.accessToken, savedToken);

        return savedToken;
    }

    async getAccessToken(accessToken: string): Promise<OAuth2Server.Token | OAuth2Server.Falsey> {
        return this.tokens.get(accessToken) ?? false;
    }

    async verifyScope(token: OAuth2Server.Token, scope: string[]): Promise<boolean> {
        const tokenScopes = token.scope ?? [];

        return scope.every((requiredScope) => tokenScopes.includes(requiredScope));
    }
}