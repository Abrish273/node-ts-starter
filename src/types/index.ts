/**
 * Core domain type definitions.
 */

/**
 * User record from database with role information.
 */
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

/**
 * Authenticated user payload (for JWT and request context).
 */
export interface AuthUser {
  userId: string;
  email: string;
  role: string;
}

/**
 * Resource entity from database.
 */
export interface Resource {
  id: string;
  title: string;
  description: string;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Refresh token record from database.
 */
export interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

/**
 * Input for creating a new resource.
 */
export interface CreateResourceInput {
  title: string;
  description: string;
  status: string;
  createdBy: string;
}

/**
 * Input for creating a refresh token.
 */
export interface CreateRefreshTokenInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Filters for listing resources.
 */
export interface ResourceFilters {
  status?: string;
  limit?: number;
}

/**
 * Login credentials.
 */
export interface LoginCredentials {
  email: string;
  password: string;
}

/**
 * Login response with tokens.
 */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * Refresh token request.
 */
export interface RefreshTokenRequest {
  refreshToken: string;
}
