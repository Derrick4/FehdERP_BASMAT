import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { User as ApiUser } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { UsersService } from '../../core/services/users.service';
import { UsersRolesComponent } from './users-roles.component';

const makeApiUser = (role: string): ApiUser => ({
  id: 7,
  fullNameEnglish: 'Test User',
  name: 'Test User',
  email: 'test@example.com',
  role,
  department: 'Finance & Accounting',
  status: 'Active'
});

describe('UsersRolesComponent', () => {
  let usersService: jasmine.SpyObj<UsersService>;
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    usersService = jasmine.createSpyObj<UsersService>('UsersService', [
      'getAllUsers',
      'createUser',
      'createUserWithProfilePicture',
      'getProfilePicture',
      'updateProfilePicture',
      'updateUser',
      'updateUserStatus',
      'deleteUser'
    ]);
    usersService.getAllUsers.and.returnValue(of([]));
    usersService.getProfilePicture.and.returnValue(of(new Blob([], { type: 'image/png' })));
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['getUser']);
    authService.getUser.and.returnValue({ email: 'admin@basmat.sa', role: 'ADMIN' });

    await TestBed.configureTestingModule({
      imports: [UsersRolesComponent],
      providers: [
        { provide: UsersService, useValue: usersService },
        { provide: AuthService, useValue: authService }
      ]
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(UsersRolesComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('applies the permissions matrix to each role', () => {
    const roleCases = [
      { code: 'ADMIN', usersManagement: true },
      { code: 'GM', usersManagement: true },
      { code: 'FINANCE', usersManagement: false },
      { code: 'ACCOUNTANT', usersManagement: false },
      { code: 'PM', usersManagement: false },
      { code: 'ENGINEER', usersManagement: false },
      { code: 'PROCUREMENT', usersManagement: false },
      { code: 'FINANCE_TEAM', usersManagement: false }
    ];
    let expectedLoads = 0;

    for (const roleCase of roleCases) {
      authService.getUser.and.returnValue({
        email: `${roleCase.code.toLowerCase()}@basmat.sa`,
        role: roleCase.code
      });
      const fixture = TestBed.createComponent(UsersRolesComponent);
      const component = fixture.componentInstance;

      expect(component.canManageUsers).toBe(roleCase.usersManagement);
      if (roleCase.usersManagement) {
        expectedLoads++;
      }
      expect(usersService.getAllUsers).toHaveBeenCalledTimes(expectedLoads);
      fixture.destroy();
    }
  });

  it('matches the permissions shown for every role in the matrix', () => {
    const component = TestBed.createComponent(UsersRolesComponent).componentInstance;

    expect(component.roles.map(role => [
      role.name,
      role.usersManagement,
      role.approveInvoices,
      role.budgetControl,
      role.editTenders,
      role.viewReports
    ])).toEqual([
      ['Admin', true, true, true, true, true],
      ['General Manager', true, true, true, true, true],
      ['Finance Manager', false, true, true, false, true],
      ['Accountant', false, false, false, false, true],
      ['Project Manager', false, false, false, false, true],
      ['Site Engineer', false, false, false, false, false],
      ['Procurement', false, false, false, true, true],
      ['Finance Team', false, false, false, false, true]
    ]);
  });

  it('opens the permissions matrix and avoids user API calls for a role without user management access', () => {
    authService.getUser.and.returnValue({ email: 'finance@basmat.sa', role: 'FINANCE' });

    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;

    expect(component.activeTab).toBe('permissions');
    expect(component.canManageUsers).toBeFalse();
    expect(usersService.getAllUsers).not.toHaveBeenCalled();

    component.openRegisterModal();
    component.loadUsers();

    expect(component.showRegisterModal).toBeFalse();
    expect(usersService.getAllUsers).not.toHaveBeenCalled();
  });

  it('displays canonical backend role codes as their frontend labels', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('GM')]));

    const fixture = TestBed.createComponent(UsersRolesComponent);

    expect(fixture.componentInstance.users[0].role).toBe('General Manager');
  });

  it('displays Finance Team as a supported role', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('FINANCE_TEAM')]));

    const fixture = TestBed.createComponent(UsersRolesComponent);

    expect(fixture.componentInstance.users[0].role).toBe('Finance Team');
  });

  it('displays a successful login timestamp and shows Never when absent', () => {
    usersService.getAllUsers.and.returnValue(of([
      { ...makeApiUser('GM'), lastLogin: '2026-11-27T10:00:00Z' },
      { ...makeApiUser('ACCOUNTANT'), id: 8, email: 'new@example.com' }
    ]));

    const fixture = TestBed.createComponent(UsersRolesComponent);
    fixture.detectChanges();
    const loginLabels = Array.from(
      fixture.nativeElement.querySelectorAll('.last-login'),
      (element: HTMLElement) => element.textContent?.trim()
    );

    expect(loginLabels[0]).toContain('2026');
    expect(loginLabels[1]).toBe('Never');
  });

  it('sends canonical role codes when creating a user', () => {
    usersService.createUser.and.returnValue(of(makeApiUser('FINANCE')));
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.registerForm.patchValue({
      fullNameEnglish: 'New User',
      email: 'new@example.com',
      role: 'Finance Manager'
    });

    component.createUser();

    expect(usersService.createUser).toHaveBeenCalledWith(
      jasmine.objectContaining({ role: 'FINANCE' })
    );
  });

  it('creates Finance Team users using the canonical backend role code', () => {
    usersService.createUser.and.returnValue(of(makeApiUser('FINANCE_TEAM')));
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.registerForm.patchValue({
      fullNameEnglish: 'Finance Team',
      email: 'team@example.com',
      role: 'Finance Team'
    });

    component.createUser();

    expect(usersService.createUser).toHaveBeenCalledWith(
      jasmine.objectContaining({ role: 'FINANCE_TEAM' })
    );
  });

  it('creates a new user with the selected profile picture', () => {
    usersService.createUserWithProfilePicture.and.returnValue(
      of({ ...makeApiUser('ACCOUNTANT'), hasProfilePicture: true })
    );
    spyOn(window, 'alert');
    const component = TestBed.createComponent(UsersRolesComponent).componentInstance;
    component.registerForm.patchValue({
      fullNameEnglish: 'New User',
      email: 'new@example.com'
    });
    const picture = new File(['image'], 'profile.png', { type: 'image/png' });
    component.profilePictureFile = picture;

    component.createUser();

    expect(usersService.createUserWithProfilePicture).toHaveBeenCalledWith(
      jasmine.objectContaining({ email: 'new@example.com' }),
      picture
    );
    expect(usersService.createUser).not.toHaveBeenCalled();
  });

  it('previews the selected image in the add-user panel', () => {
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.openRegisterModal();
    fixture.detectChanges();
    spyOn(URL, 'createObjectURL').and.returnValue('blob:selected-profile-picture');

    const picture = new File(['image'], 'profile.png', { type: 'image/png' });
    const input = fixture.nativeElement.querySelector('#registerProfilePicture') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [picture] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.profilePictureFile).toBe(picture);
    expect(fixture.nativeElement.querySelector('.profile-picture-preview img')?.src)
      .toContain('blob:selected-profile-picture');
  });

  it('loads the uploaded profile image after adding the user', () => {
    const userId = 7;
    const user = { ...makeApiUser('ACCOUNTANT'), id: userId, hasProfilePicture: true };
    usersService.createUserWithProfilePicture.and.returnValue(of(user));
    usersService.getProfilePicture.and.returnValue(of(new Blob(['image'], { type: 'image/png' })));
    spyOn(URL, 'createObjectURL').and.returnValue('blob:saved-profile-picture');
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.registerForm.patchValue({
      fullNameEnglish: 'New User',
      email: 'new@example.com'
    });
    component.profilePictureFile = new File(['image'], 'profile.png', { type: 'image/png' });

    component.createUser();
    fixture.detectChanges();

    expect(usersService.createUserWithProfilePicture).toHaveBeenCalled();
    expect(usersService.getProfilePicture).toHaveBeenCalledWith(userId);
    expect(component.users[0].avatar).toBe('blob:saved-profile-picture');
  });

  it('saves the selected picture separately if the create response omitted it', () => {
    const user = makeApiUser('ACCOUNTANT');
    const savedUser = { ...user, hasProfilePicture: true };
    usersService.createUserWithProfilePicture.and.returnValue(of(user));
    usersService.updateProfilePicture.and.returnValue(of(savedUser));
    usersService.getProfilePicture.and.returnValue(of(new Blob(['image'], { type: 'image/png' })));
    spyOn(URL, 'createObjectURL').and.returnValue('blob:recovered-profile-picture');
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.registerForm.patchValue({
      fullNameEnglish: 'New User',
      email: 'new@example.com'
    });
    const picture = new File(['image'], 'profile.png', { type: 'image/png' });
    component.profilePictureFile = picture;

    component.createUser();

    expect(usersService.updateProfilePicture).toHaveBeenCalledWith(7, picture);
    expect(usersService.getProfilePicture).toHaveBeenCalledWith(7);
    expect(component.users[0].avatar).toBe('blob:recovered-profile-picture');
  });

  it('renders a saved profile picture in the user directory', () => {
    usersService.getAllUsers.and.returnValue(of([
      { ...makeApiUser('ACCOUNTANT'), hasProfilePicture: true }
    ]));
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test-profile-picture');

    const fixture = TestBed.createComponent(UsersRolesComponent);
    fixture.detectChanges();

    expect(usersService.getProfilePicture).toHaveBeenCalledWith(7);
    expect(fixture.nativeElement.querySelector('.user-cell img.avatar')?.getAttribute('src'))
      .toBe('blob:test-profile-picture');
    expect(fixture.nativeElement.querySelector('.avatar-initials')).toBeNull();
    fixture.destroy();
  });

  it('does not replace a personal user without a saved photo with a random portrait', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('ACCOUNTANT')]));

    const fixture = TestBed.createComponent(UsersRolesComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.user-cell img.avatar')).toBeNull();
    expect(fixture.nativeElement.querySelector('.avatar-initials')?.textContent.trim()).toBe('T');
  });

  it('uploads a profile picture when editing an existing user', () => {
    const user = makeApiUser('ACCOUNTANT');
    usersService.getAllUsers.and.returnValue(of([user]));
    usersService.updateUser.and.returnValue(of(user));
    usersService.updateProfilePicture.and.returnValue(of({ ...user, hasProfilePicture: true }));
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.editUser(component.users[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#editProfilePicture')).toBeTruthy();
    const picture = new File(['image'], 'profile.png', { type: 'image/png' });
    component.editingProfilePictureFile = picture;

    component.saveChanges();

    expect(usersService.updateProfilePicture).toHaveBeenCalledWith(7, picture);
    expect(component.users[0].hasProfilePicture).toBeTrue();
    expect(usersService.getProfilePicture).toHaveBeenCalledWith(7);
  });

  it('sends canonical role codes when updating a user', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('FINANCE')]));
    usersService.updateUser.and.returnValue(of(makeApiUser('GM')));
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;
    component.editUser(component.users[0]);
    component.editingUser!.role = 'General Manager';

    component.saveChanges();

    expect(usersService.updateUser).toHaveBeenCalledWith(
      7,
      jasmine.objectContaining({ role: 'GM' })
    );
  });

  it('sends canonical role codes when filtering users', () => {
    const fixture = TestBed.createComponent(UsersRolesComponent);
    usersService.getAllUsers.calls.reset();
    fixture.componentInstance.selectedRole = 'General Manager';

    fixture.componentInstance.loadUsers();

    expect(usersService.getAllUsers).toHaveBeenCalledWith(
      jasmine.objectContaining({ role: 'GM' })
    );
  });

  it('filters Finance Team users with its canonical role code', () => {
    const fixture = TestBed.createComponent(UsersRolesComponent);
    usersService.getAllUsers.calls.reset();
    fixture.componentInstance.selectedRole = 'Finance Team';

    fixture.componentInstance.loadUsers();

    expect(usersService.getAllUsers).toHaveBeenCalledWith(
      jasmine.objectContaining({ role: 'FINANCE_TEAM' })
    );
  });

  it('saves a reset password through the backend', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('GM')]));
    usersService.updateUser.and.returnValue(of(makeApiUser('GM')));
    spyOn(window, 'prompt').and.returnValue('NewPassword123!');
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;

    component.resetPassword(component.users[0]);

    expect(usersService.updateUser).toHaveBeenCalledWith(
      7,
      jasmine.objectContaining({
        fullNameEnglish: 'Test User',
        role: 'GM',
        password: 'NewPassword123!'
      })
    );
  });

  it('saves status changes through the backend', () => {
    const activeUser = makeApiUser('GM');
    usersService.getAllUsers.and.returnValue(of([activeUser]));
    usersService.updateUserStatus.and.returnValue(of({
      ...activeUser,
      status: 'Suspended'
    }));
    authService.getUser.and.returnValue({ email: 'gm@basmat.sa', role: 'GM' });
    spyOn(window, 'confirm').and.returnValue(true);
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;

    component.lockUser(component.users[0]);

    expect(usersService.updateUserStatus).toHaveBeenCalledWith(7, 'Suspended');
    expect(component.users[0].status).toBe('Suspended');
  });

  it('deletes users through the backend after confirmation', () => {
    usersService.getAllUsers.and.returnValue(of([makeApiUser('GM')]));
    usersService.deleteUser.and.returnValue(of(void 0));
    spyOn(window, 'confirm').and.returnValue(true);
    spyOn(window, 'alert');
    const fixture = TestBed.createComponent(UsersRolesComponent);
    const component = fixture.componentInstance;

    component.deleteUser(component.users[0]);

    expect(usersService.deleteUser).toHaveBeenCalledWith(7);
    expect(component.users).toEqual([]);
  });
});
