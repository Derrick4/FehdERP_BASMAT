import { getFallbackProfileAvatar } from './profile-avatar';

describe('getFallbackProfileAvatar', () => {
  it('restores a stable demo portrait for known accounts', () => {
    expect(getFallbackProfileAvatar('ADMIN@BASMAT.SA'))
      .toBe('https://i.pravatar.cc/150?img=12');
  });

  it('does not assign a generic portrait to personal accounts', () => {
    expect(getFallbackProfileAvatar('fehdounis9@gmail.com')).toBeNull();
    expect(getFallbackProfileAvatar('new.employee@example.com')).toBeNull();
  });
});
