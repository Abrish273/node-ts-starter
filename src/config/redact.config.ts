/**
 * Sensitive field paths to redact in logs
 * Following Harbor guide: values go in fields with known names for masking
 */
export const REDACT_PATHS = [
  // Authentication
  'password',
  'passwordHash',
  'password_hash',
  '*.password',
  '*.passwordHash',
  'req.body.password',
  'request.body.password',
  
  // Tokens
  'token',
  'accessToken',
  'refreshToken',
  'access_token',
  'refresh_token',
  'jwt',
  'bearer',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  'req.headers.authorization',
  'request.headers.authorization',
  
  // Secrets
  'secret',
  'apiKey',
  'api_key',
  'privateKey',
  'private_key',
  '*.secret',
  '*.apiKey',
  
  // Sensitive user data
  'otp',
  'pin',
  'cvv',
  'ssn',
  'creditCard',
  'credit_card',
  'cardNumber',
  'card_number',
  '*.otp',
  '*.pin',
  '*.cvv',
  
  // Session data
  'session',
  'sessionId',
  'session_id',
  'cookie',
  '*.session',
  
  // Database credentials
  'databaseUrl',
  'database_url',
  'connectionString',
  'connection_string',
];
