import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export interface AuthenticatedRequest extends Request {
  apiKey?: string;
  clientId?: string;
}

interface ApiKeyData {
  id: string;
  name: string;
  permissions: string[];
  createdAt: Date;
  lastUsed?: Date;
}

class ApiKeyManager {
  private static instance: ApiKeyManager;
  private apiKeys: Map<string, ApiKeyData> = new Map();

  private constructor() {
    // Initialize with default API keys for testing
    this.generateDefaultKeys();
  }

  public static getInstance(): ApiKeyManager {
    if (!ApiKeyManager.instance) {
      ApiKeyManager.instance = new ApiKeyManager();
    }
    return ApiKeyManager.instance;
  }

  private generateDefaultKeys(): void {
    // Generate demo API keys for testing
    const demoKeys = [
      {
        key: 'doma_test_key_1234567890abcdef',
        data: {
          id: 'client_demo_1',
          name: 'Demo Client 1',
          permissions: ['read', 'write'],
          createdAt: new Date(),
        }
      },
      {
        key: 'doma_prod_key_fedcba0987654321',
        data: {
          id: 'client_prod_1',
          name: 'Production Client 1',
          permissions: ['read', 'write', 'admin'],
          createdAt: new Date(),
        }
      }
    ];

    demoKeys.forEach(({ key, data }) => {
      this.apiKeys.set(key, data);
    });

    console.log('🔑 Initialized API keys:', Array.from(this.apiKeys.keys()));
  }

  public generateApiKey(clientName: string, permissions: string[] = ['read']): string {
    const apiKey = `doma_${crypto.randomBytes(16).toString('hex')}`;
    const keyData: ApiKeyData = {
      id: `client_${crypto.randomBytes(8).toString('hex')}`,
      name: clientName,
      permissions,
      createdAt: new Date(),
    };

    this.apiKeys.set(apiKey, keyData);
    return apiKey;
  }

  public validateApiKey(apiKey: string): ApiKeyData | null {
    const keyData = this.apiKeys.get(apiKey);
    if (keyData) {
      keyData.lastUsed = new Date();
      return keyData;
    }
    return null;
  }

  public getAllKeys(): { key: string; data: ApiKeyData }[] {
    return Array.from(this.apiKeys.entries()).map(([key, data]) => ({ key, data }));
  }

  public revokeApiKey(apiKey: string): boolean {
    return this.apiKeys.delete(apiKey);
  }
}

export const apiKeyManager = ApiKeyManager.getInstance();

export const authenticateApiKey = (required: boolean = true) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const apiKey = req.headers['api-key'] as string || req.headers['authorization']?.replace('Bearer ', '');

    // Allow health check without API key
    if (req.path === '/health' || req.path === '/api/v1/docs') {
      return next();
    }

    if (!apiKey) {
      if (required) {
        return res.status(401).json({
          error: 'API key required',
          message: 'Please provide a valid API key in the Api-Key header or Authorization header',
          code: 'MISSING_API_KEY',
          timestamp: new Date().toISOString(),
        });
      }
      return next();
    }

    const keyData = apiKeyManager.validateApiKey(apiKey);
    if (!keyData) {
      return res.status(401).json({
        error: 'Invalid API key',
        message: 'The provided API key is not valid or has been revoked',
        code: 'INVALID_API_KEY',
        timestamp: new Date().toISOString(),
      });
    }

    // Attach API key info to request
    req.apiKey = apiKey;
    req.clientId = keyData.id;

    // Add client info to response headers for debugging
    res.set('X-Client-ID', keyData.id);
    res.set('X-Client-Name', keyData.name);

    next();
  };
};

export const requirePermission = (permission: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.apiKey) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'API key authentication is required for this endpoint',
        code: 'AUTH_REQUIRED',
        timestamp: new Date().toISOString(),
      });
    }

    const keyData = apiKeyManager.validateApiKey(req.apiKey);
    if (!keyData || !keyData.permissions.includes(permission)) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        message: `This operation requires '${permission}' permission`,
        code: 'INSUFFICIENT_PERMISSIONS',
        requiredPermission: permission,
        userPermissions: keyData?.permissions || [],
        timestamp: new Date().toISOString(),
      });
    }

    next();
  };
};

export default { authenticateApiKey, requirePermission, apiKeyManager };