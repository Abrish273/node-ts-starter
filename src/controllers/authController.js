
export function createAuthController(authService) {

  async function handleLogin(ctx) {
    const result = await authService.login(ctx.body);
    return { statusCode: 200, payload: result };
  }

  async function handleRefresh(ctx) {
    const result = await authService.refresh(ctx.body);
    return { statusCode: 200, payload: result };
  }

  async function handleLogout(ctx) {
    const result = await authService.logout(ctx.body);
    return { statusCode: 200, payload: result };
  }

  return { handleLogin, handleRefresh, handleLogout };
}
