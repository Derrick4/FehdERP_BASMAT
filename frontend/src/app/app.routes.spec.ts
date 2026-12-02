import { routes } from './app.routes';

describe('app routes', () => {
  it('redirects the root URL to the protected dashboard route', () => {
    expect(routes[0]).toEqual({
      path: '',
      redirectTo: 'dashboard',
      pathMatch: 'full'
    });

    const protectedLayout = routes.find((route) => route.canActivate);
    expect(protectedLayout?.children?.some((route) => route.path === 'dashboard')).toBeTrue();
  });
});
