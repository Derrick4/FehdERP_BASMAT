import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy } from '@angular/core';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { finalize, of, switchMap, tap } from 'rxjs';
import { UserUpdateRequest, UsersService } from '../../core/services/users.service';
import { AuthService } from '../../core/services/auth.service';
import { User as ApiUser } from '../../core/models/user.model';
import { getFallbackProfileAvatar } from '../../core/utils/profile-avatar';

interface User {
  id: number | string;
  name: string;
  nameArabic: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  status: 'Active' | 'Suspended' | 'Pending';
  lastLogin: string | null;
  avatar: string;
  hasProfilePicture: boolean;
  adminNotes: string;
}

interface RolePermission {
  name: string;
  description: string;
  usersManagement: boolean;
  approveInvoices: boolean;
  budgetControl: boolean;
  editTenders: boolean;
  viewReports: boolean;
}

@Component({
  selector: 'app-users-roles',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule
  ],

  templateUrl: './users-roles.component.html',
  styleUrl: './users-roles.component.scss'
})
export class UsersRolesComponent implements OnDestroy {

  // =====================================================
  // PAGE
  // =====================================================

  activeTab: 'users' | 'permissions' = 'users';

  searchTerm = '';

  selectedRole = 'All Roles';
  selectedDepartment = 'All Departments';
  selectedStatus = 'All Statuses';


  // =====================================================
  // REGISTER MODAL
  // =====================================================

  showRegisterModal = false;

  registerForm: FormGroup;
  isCreatingUser = false;
  registerError = '';
  profilePictureFile: File | null = null;
  profilePicturePreviewUrl: string | null = null;
  profilePictureError = '';
  profilePictureLoadError = '';
  private readonly profilePictureObjectUrls = new Set<string>();


  // =====================================================
  // EDIT MODAL
  // =====================================================

  showEditModal = false;

  editingUser: User | null = null;
  editingProfilePictureFile: File | null = null;
  editingProfilePicturePreviewUrl: string | null = null;
  editingProfilePictureError = '';
  isSavingUser = false;
  editError = '';
  deletingUserId: number | null = null;
  updatingStatusUserId: number | null = null;
  resettingPasswordUserId: number | null = null;


  // =====================================================
  // ROLE OPTIONS
  // =====================================================

  readonly roleOptions = [

    {
      value: 'Admin',
      label: 'Admin (مدير النظام)'
    },

    {
      value: 'General Manager',
      label: 'General Manager (المدير العام)'
    },

    {
      value: 'Finance Manager',
      label: 'Finance Manager (مدير المالية)'
    },

    {
      value: 'Finance Team',
      label: 'Finance Team (الفريق المالي)'
    },

    {
      value: 'Accountant',
      label: 'Accountant (محاسب)'
    },

    {
      value: 'Project Manager',
      label: 'Project Manager (مدير مشروع)'
    },

    {
      value: 'Site Engineer',
      label: 'Site Engineer (مهندس موقع)'
    },

    {
      value: 'Procurement',
      label: 'Procurement (المشتريات)'
    }

  ];


  // =====================================================
  // DEPARTMENT OPTIONS
  // =====================================================

  readonly departmentOptions = [

    'IT & Security',

    'Executive Office',

    'Finance & Accounting',

    'Site Operations',

    'Engineering',

    'Supply Chain',

    'Human Resources',

    'Quality & Safety'

  ];


  // =====================================================
  // STATUS OPTIONS
  // =====================================================

  readonly statusOptions: Array<
    'Active' | 'Suspended' | 'Pending'
  > = [

    'Active',

    'Suspended',

    'Pending'

  ];


  // =====================================================
  // USERS
  // =====================================================

  users: User[] = [];


  // =====================================================
  // PERMISSIONS MATRIX
  // =====================================================

  roles: RolePermission[] = [

    {
      name: 'Admin',
      description:
        'Full administrative access across all modules, system configurations, and user management.',
      usersManagement: true,
      approveInvoices: true,
      budgetControl: true,
      editTenders: true,
      viewReports: true
    },

    {
      name: 'General Manager',
      description:
        'Executive overview, approval for major contracts, financial statements, and high-level KPI monitoring.',
      usersManagement: true,
      approveInvoices: true,
      budgetControl: true,
      editTenders: true,
      viewReports: true
    },

    {
      name: 'Finance Manager',
      description:
        'Full financial authority: GL, Cash Flow, Bank Guarantees, Progress Invoices, Budget Controls, and Accounts.',
      usersManagement: false,
      approveInvoices: true,
      budgetControl: true,
      editTenders: false,
      viewReports: true
    },

    {
      name: 'Accountant',
      description:
        'Journal entry creation, supplier invoice verification, client payment entry, and ledger auditing.',
      usersManagement: false,
      approveInvoices: false,
      budgetControl: false,
      editTenders: false,
      viewReports: true
    },

    {
      name: 'Project Manager',
      description:
        'Full access to assigned projects, milestones, BOQ, sub-contractors, progress invoices, and site team.',
      usersManagement: false,
      approveInvoices: false,
      budgetControl: false,
      editTenders: false,
      viewReports: true
    },

    {
      name: 'Site Engineer',
      description:
        'Submit field measurements, draft progress invoices, log site attendance, and upload progress photos.',
      usersManagement: false,
      approveInvoices: false,
      budgetControl: false,
      editTenders: false,
      viewReports: false
    },

    {
      name: 'Procurement',
      description:
        'Manage tenders, suppliers, purchase orders, goods receipts, and vendor evaluations.',
      usersManagement: false,
      approveInvoices: false,
      budgetControl: false,
      editTenders: true,
      viewReports: true
    },

    {
      name: 'Finance Team',
      description:
        'Operational financial processing, expense reports, advance recovery, and audit tracking.',
      usersManagement: false,
      approveInvoices: false,
      budgetControl: false,
      editTenders: false,
      viewReports: true
    }

  ];


  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(
    private fb: FormBuilder,
    private usersService: UsersService,
    private authService: AuthService
  ) {

    this.registerForm = this.fb.group({

      fullNameEnglish: [
        '',
        Validators.required
      ],

      fullNameArabic: [
        ''
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      phone: [
        ''
      ],

      role: [
        'Accountant',
        Validators.required
      ],

      department: [
        'Finance & Accounting',
        Validators.required
      ],

      password: [
        'Password123!',
        Validators.required
      ],

      status: [
        'Active',
        Validators.required
      ],

      sendEmailNotification: [
        true
      ]

    });

    this.activeTab = this.canManageUsers ? 'users' : 'permissions';
    if (this.canManageUsers) {
      this.loadUsers();
    }

  }

  loadUsers(): void {
    if (!this.canManageUsers) {
      this.users = [];
      return;
    }

    const filters = {
      q: this.searchTerm || undefined,
      role: this.selectedRole !== 'All Roles' ? this.apiRole(this.selectedRole) : undefined,
      department: this.selectedDepartment !== 'All Departments' ? this.selectedDepartment : undefined,
      status: this.selectedStatus !== 'All Statuses' ? this.selectedStatus : undefined
    };
    this.usersService.getAllUsers(filters).subscribe({
      next: users => {
        this.releaseUserProfilePictures();
        this.profilePictureLoadError = '';
        this.users = users.map(user => this.toPageUser(user));
        this.users.filter(user => user.hasProfilePicture).forEach(user => this.loadUserProfilePicture(user));
      },
      error: () => this.registerError = 'Unable to load users from the server.'
    });
  }

  ngOnDestroy(): void {
    this.resetProfilePictureSelection();
    this.resetEditingProfilePictureSelection();
    this.releaseUserProfilePictures();
    document.body.style.overflow = '';
  }

  resetToFirstPage(): void {
    this.activeTab = this.canManageUsers ? 'users' : 'permissions';
    this.searchTerm = '';
    this.selectedRole = 'All Roles';
    this.selectedDepartment = 'All Departments';
    this.selectedStatus = 'All Statuses';
    this.showRegisterModal = false;
    this.showEditModal = false;
    this.loadUsers();
  }

  private toPageUser(user: ApiUser): User {
    const demoUser = this.demoUserDetails[user.email.toLowerCase()];
    const existingUser = this.users.find(current => current.id === user.id);
    const role = this.displayRole(user.role);

    return {
      id: user.id ?? '',
      name: user.name || demoUser?.name || user.email,
      nameArabic: user.nameArabic ?? demoUser?.nameArabic ?? '',
      email: user.email,
      phone: user.phone || demoUser?.phone || '',
      role,
      department: user.department || demoUser?.department || '',
      status: this.displayStatus(user.status),
      lastLogin: user.lastLogin ?? null,
      avatar: existingUser?.avatar || getFallbackProfileAvatar(user.email) || '',
      hasProfilePicture: user.hasProfilePicture ?? false,
      adminNotes: ''
    };
  }

  private loadUserProfilePicture(user: User): void {
    if (typeof user.id !== 'number') {
      this.profilePictureLoadError = 'A profile picture could not be loaded because the user ID is invalid.';
      return;
    }

    this.usersService.getProfilePicture(user.id).subscribe({
      next: picture => {
        if (!picture.type.startsWith('image/')) {
          this.profilePictureLoadError = 'A profile picture returned by the server is invalid.';
          return;
        }
        const url = URL.createObjectURL(picture);
        this.profilePictureObjectUrls.add(url);
        this.users = this.users.map(current =>
          current.id === user.id ? { ...current, avatar: url } : current
        );
      },
      error: () => {
        this.profilePictureLoadError = 'One or more user profile pictures could not be loaded.';
      }
    });
  }

  private releaseUserProfilePictures(): void {
    this.profilePictureObjectUrls.forEach(url => URL.revokeObjectURL(url));
    this.profilePictureObjectUrls.clear();
    this.users = this.users.map(user => ({ ...user, avatar: '' }));
  }

  private readonly demoUserDetails: Record<string, {
    name: string;
    nameArabic: string;
    phone: string;
    department: string;
  }> = {
    'admin@basmat.sa': {
      name: 'Ahmed Al-Otaibi', nameArabic: 'أحمد العتيبي', phone: '+966 50 123 4567',
      department: 'IT & Security'
    },
    'gm@basmat.sa': {
      name: 'Tariq Al-Ghamdi', nameArabic: 'طارق الغامدي', phone: '+966 55 987 6543',
      department: 'Executive Office'
    },
    'finance@basmat.sa': {
      name: 'Faisal Al-Dosari', nameArabic: 'فيصل الدوساري', phone: '+966 54 321 9876',
      department: 'Finance & Accounting'
    },
    'accountant@basmat.sa': {
      name: 'Mona Al-Qahtani', nameArabic: 'منى القحطاني', phone: '+966 56 456 7890',
      department: 'Finance & Accounting'
    },
    'pm@basmat.sa': {
      name: 'Khalid Al-Shehri', nameArabic: 'خالد الشهري', phone: '+966 59 111 2233',
      department: 'Site Operations'
    },
    'site@basmat.sa': {
      name: 'Omar Al-Mansoor', nameArabic: 'عمر المنصور', phone: '+966 58 777 8899',
      department: 'Engineering'
    },
    'procurement@basmat.sa': {
      name: 'Sarah Al-Harbi', nameArabic: 'سارة الحربي', phone: '+966 53 444 5566',
      department: 'Supply Chain'
    }
  };

  private displayRole(role: string): string {
    const aliases: Record<string, string> = {
      ADMIN: 'Admin',
      GM: 'General Manager',
      FINANCE: 'Finance Manager',
      FINANCE_TEAM: 'Finance Team',
      ACCOUNTANT: 'Accountant',
      PM: 'Project Manager',
      ENGINEER: 'Site Engineer',
      PROCUREMENT: 'Procurement'
    };
    return aliases[role.toUpperCase()] ?? role;
  }

  private apiRole(role: string): string {
    const aliases: Record<string, string> = {
      Admin: 'ADMIN',
      'General Manager': 'GM',
      'Finance Manager': 'FINANCE',
      'Finance Team': 'FINANCE_TEAM',
      Accountant: 'ACCOUNTANT',
      'Project Manager': 'PM',
      'Site Engineer': 'ENGINEER',
      Procurement: 'PROCUREMENT'
    };
    return aliases[role] ?? role;
  }

  private displayStatus(status: string | undefined): User['status'] {
    if (status === 'Suspended' || status === 'Pending') {
      return status;
    }
    return 'Active';
  }


  // =====================================================
  // STATISTICS
  // =====================================================

  get totalUsers(): number {

    return this.users.length;

  }


  get activeUsers(): number {

    return this.users.filter(
      user => user.status === 'Active'
    ).length;

  }


  get systemAdmins(): number {

    return this.users.filter(
      user => user.role === 'Admin'
    ).length;

  }


  get pendingUsers(): number {

    return this.users.filter(
      user => user.status === 'Pending'
    ).length;

  }


  // =====================================================
  // FILTERED USERS
  // =====================================================

  get filteredUsers(): User[] {

    const search =
      this.searchTerm
        .toLowerCase()
        .trim();

    return this.users.filter(user => {

      const matchesSearch =
        !search ||
        user.name.toLowerCase().includes(search) ||
        user.nameArabic.includes(search) ||
        user.email.toLowerCase().includes(search) ||
        user.phone.toLowerCase().includes(search) ||
        String(user.id).toLowerCase().includes(search);

      const matchesRole =
        this.selectedRole === 'All Roles' ||
        user.role === this.selectedRole;

      const matchesDepartment =
        this.selectedDepartment === 'All Departments' ||
        user.department === this.selectedDepartment;

      const matchesStatus =
        this.selectedStatus === 'All Statuses' ||
        user.status === this.selectedStatus;

      return (
        matchesSearch &&
        matchesRole &&
        matchesDepartment &&
        matchesStatus
      );

    });

  }


  // =====================================================
  // ROLE CLASS
  // =====================================================

  getRoleClass(role: string): string {

    switch (role) {

      case 'Admin':
        return 'role-admin';

      case 'General Manager':
        return 'role-general-manager';

      case 'Finance Manager':
        return 'role-finance';

      case 'Finance Team':
        return 'role-finance-team';

      case 'Accountant':
        return 'role-accountant';

      case 'Project Manager':
        return 'role-project';

      case 'Site Engineer':
        return 'role-site';

      case 'Procurement':
        return 'role-procurement';

      default:
        return '';

    }

  }


  // =====================================================
  // STATUS CLASS
  // =====================================================

  getStatusClass(status: string): string {

    switch (status) {

      case 'Active':
        return 'status-active';

      case 'Suspended':
        return 'status-suspended';

      case 'Pending':
        return 'status-pending';

      default:
        return '';

    }

  }

  isProtectedAdmin(user: User): boolean {
    return user.email.toLowerCase() === 'admin@basmat.sa';
  }

  get canManageUsers(): boolean {
    return this.currentRolePermissions?.usersManagement ?? false;
  }

  private get currentRolePermissions(): RolePermission | undefined {
    const role = this.authService.getUser()?.role;
    if (!role) {
      return undefined;
    }
    const displayRole = this.displayRole(role);
    return this.roles.find(permission => permission.name === displayRole);
  }


  // =====================================================
  // REGISTER USER
  // =====================================================

  registerUser(): void {
    if (!this.canManageUsers) {
      return;
    }
    this.openRegisterModal();

  }


  // =====================================================
  // OPEN REGISTER MODAL
  // =====================================================

  openRegisterModal(): void {
    if (!this.canManageUsers) {
      return;
    }

    this.resetProfilePictureSelection();
    this.registerForm.reset({

      fullNameEnglish: '',

      fullNameArabic: '',

      email: '',

      phone: '',

      role: 'Accountant',

      department: 'Finance & Accounting',

      password: 'Password123!',

      status: 'Active',

      sendEmailNotification: true

    });

    this.showRegisterModal = true;

    document.body.style.overflow = 'hidden';

  }


  // =====================================================
  // CLOSE REGISTER MODAL
  // =====================================================

  closeRegisterModal(): void {

    this.showRegisterModal = false;

    document.body.style.overflow = '';
    this.resetProfilePictureSelection();

    this.registerForm.reset({

      fullNameEnglish: '',

      fullNameArabic: '',

      email: '',

      phone: '',

      role: 'Accountant',

      department: 'Finance & Accounting',

      password: 'Password123!',

      status: 'Active',

      sendEmailNotification: true

    });

  }

  onProfilePictureSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.resetProfilePictureSelection();
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.profilePictureError = 'Choose a PNG or JPEG image.';
      input.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.profilePictureError = 'Profile pictures must be 2 MB or smaller.';
      input.value = '';
      return;
    }

    this.profilePictureFile = file;
    this.profilePicturePreviewUrl = URL.createObjectURL(file);
  }

  clearProfilePictureSelection(): void {
    this.resetProfilePictureSelection();
    const input = document.getElementById('registerProfilePicture') as HTMLInputElement | null;
    if (input) {
      input.value = '';
    }
  }

  private resetProfilePictureSelection(): void {
    if (this.profilePicturePreviewUrl) {
      URL.revokeObjectURL(this.profilePicturePreviewUrl);
    }
    this.profilePictureFile = null;
    this.profilePicturePreviewUrl = null;
    this.profilePictureError = '';
  }


  // =====================================================
  // AUTO GENERATE PASSWORD
  // =====================================================

  generatePassword(): void {

    const characters =
      'ABCDEFGHJKLMNPQRSTUVWXYZ' +
      'abcdefghijkmnopqrstuvwxyz' +
      '23456789' +
      '!@#$%';

    let password = '';

    for (let i = 0; i < 12; i++) {

      const randomIndex =
        Math.floor(
          Math.random() * characters.length
        );

      password += characters[randomIndex];

    }

    this.registerForm.patchValue({
      password
    });

  }


  // =====================================================
  // CREATE USER
  // =====================================================

  createUser(): void {
    if (!this.canManageUsers) {
      return;
    }

    if (this.registerForm.invalid) {

      this.registerForm.markAllAsTouched();

      return;

    }

    const formValue =
      this.registerForm.getRawValue();

    this.isCreatingUser = true;
    this.registerError = '';

    const request = {
      fullNameEnglish: formValue.fullNameEnglish.trim(),
      fullNameArabic: formValue.fullNameArabic?.trim() || '',
      email: formValue.email.trim(),
      phone: formValue.phone?.trim() || '',
      role: this.apiRole(formValue.role),
      department: formValue.department,
      password: formValue.password,
      status: formValue.status,
      sendEmailNotification: formValue.sendEmailNotification
    };
    const submittedProfilePicture = this.profilePictureFile;
    const createUserRequest = submittedProfilePicture
      ? this.usersService.createUserWithProfilePicture(request, submittedProfilePicture)
      : this.usersService.createUser(request);
    let createdUserBeforePictureSave: ApiUser | null = null;

    createUserRequest.pipe(
      switchMap(createdUser => {
        createdUserBeforePictureSave = createdUser;
        if (submittedProfilePicture && !createdUser.hasProfilePicture && typeof createdUser.id === 'number') {
          return this.usersService.updateProfilePicture(createdUser.id, submittedProfilePicture);
        }
        return of(createdUser);
      }),
      finalize(() => this.isCreatingUser = false)
    ).subscribe({
      next: createdUser => {
        if (submittedProfilePicture && !createdUser.hasProfilePicture) {
          this.loadUsers();
          this.closeRegisterModal();
          alert(`User "${createdUser.name}" was created, but the profile picture could not be saved. Edit the user to upload it again.`);
          return;
        }
        const pageUser = this.toPageUser(createdUser);
        this.users = [...this.users, pageUser];
        if (pageUser.hasProfilePicture) {
          this.loadUserProfilePicture(pageUser);
        }
        this.closeRegisterModal();
        alert(`User "${createdUser.name}" has been created successfully.`);
      },
      error: (error: HttpErrorResponse) => {
        if (createdUserBeforePictureSave) {
          const createdUser = createdUserBeforePictureSave;
          this.loadUsers();
          this.closeRegisterModal();
          alert(`User "${createdUser.name}" was created, but the profile picture could not be saved. ${this.getUserErrorMessage(error)}`);
          return;
        }
        this.registerError = this.getUserErrorMessage(error);
      }
    });

  }

  private getUserErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 409) {
      return error.error?.message ?? 'This action conflicts with existing data.';
    }
    if (error.status === 400) return error.error?.message ?? 'Please check the form details.';
    if (error.status === 401) return 'Your session has expired. Please sign in again.';
    if (error.status === 403) return 'You do not have permission to create users.';
    return 'Unable to create the user. Please try again.';
  }


  // =====================================================
  // OPEN EDIT MODAL
  // =====================================================

  editUser(user: User): void {
    if (!this.canManageUsers) {
      return;
    }

    this.resetEditingProfilePictureSelection();
    this.editingUser = {
      ...user
    };
    this.editError = '';

    this.showEditModal = true;

    document.body.style.overflow = 'hidden';

  }


  // =====================================================
  // CLOSE EDIT MODAL
  // =====================================================

  closeEditModal(): void {

    this.showEditModal = false;

    this.editingUser = null;
    this.resetEditingProfilePictureSelection();

    document.body.style.overflow = '';

  }

  onEditingProfilePictureSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.resetEditingProfilePictureSelection();
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.editingProfilePictureError = 'Choose a PNG or JPEG image.';
      input.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.editingProfilePictureError = 'Profile pictures must be 2 MB or smaller.';
      input.value = '';
      return;
    }

    this.editingProfilePictureFile = file;
    this.editingProfilePicturePreviewUrl = URL.createObjectURL(file);
  }

  clearEditingProfilePictureSelection(): void {
    this.resetEditingProfilePictureSelection();
    const input = document.getElementById('editProfilePicture') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  private resetEditingProfilePictureSelection(): void {
    if (this.editingProfilePicturePreviewUrl) {
      URL.revokeObjectURL(this.editingProfilePicturePreviewUrl);
    }
    this.editingProfilePictureFile = null;
    this.editingProfilePicturePreviewUrl = null;
    this.editingProfilePictureError = '';
  }


  // =====================================================
  // SAVE EDITED USER
  // =====================================================

  saveChanges(): void {
    if (!this.canManageUsers) {
      return;
    }

    if (!this.editingUser) {
      return;
    }

    const userId = this.editingUser.id;
    if (typeof userId !== 'number') {
      this.editError = 'This user cannot be edited because it has no database ID.';
      return;
    }

    const editingUser = this.editingUser;
    const request: UserUpdateRequest = {
      fullNameEnglish: editingUser.name.trim(),
      fullNameArabic: editingUser.nameArabic?.trim() || '',
      phone: editingUser.phone?.trim() || '',
      role: this.apiRole(editingUser.role),
      department: editingUser.department,
      status: editingUser.status
    };

    this.isSavingUser = true;
    this.editError = '';

    const pictureFile = this.editingProfilePictureFile;
    let userDetailsSaved = false;
    const saveRequest = this.usersService.updateUser(userId, request).pipe(
      tap(() => userDetailsSaved = true),
      switchMap(updatedUser => pictureFile
        ? this.usersService.updateProfilePicture(userId, pictureFile)
        : of(updatedUser))
    );

    saveRequest.pipe(
      finalize(() => this.isSavingUser = false)
    ).subscribe({
      next: updatedUser => {
        this.users = this.users.map(user =>
          user.id === editingUser.id ? { ...this.toPageUser(updatedUser), avatar: '' } : user
        );
        if (updatedUser.hasProfilePicture) {
          const updatedPageUser = this.users.find(user => user.id === editingUser.id);
          if (updatedPageUser) this.loadUserProfilePicture(updatedPageUser);
        }
        this.closeEditModal();
        alert(`User "${updatedUser.name}" has been updated successfully.`);
      },
      error: (error: HttpErrorResponse) => {
        this.editError = pictureFile && userDetailsSaved
          ? `User details were saved, but the profile picture could not be uploaded. ${this.getUserErrorMessage(error)}`
          : this.getUserErrorMessage(error);
      }
    });

  }


  // =====================================================
  // RESET PASSWORD
  // =====================================================

  resetPassword(user: User): void {
    if (!this.canManageUsers) {
      return;
    }
    if (typeof user.id !== 'number') {
      alert('This user cannot be updated because it has no database ID.');
      return;
    }

    const password = prompt(
      `Enter a new password for "${user.name}" (8-128 characters):`
    );
    if (password === null) {
      return;
    }
    if (password.trim().length < 8 || password.length > 128) {
      alert('Password must be between 8 and 128 characters.');
      return;
    }

    this.resettingPasswordUserId = user.id;
    this.usersService.updateUser(user.id, {
      fullNameEnglish: user.name,
      fullNameArabic: user.nameArabic,
      phone: user.phone,
      role: this.apiRole(user.role),
      department: user.department,
      status: user.status,
      password
    }).pipe(
      finalize(() => this.resettingPasswordUserId = null)
    ).subscribe({
      next: updatedUser => {
        this.users = this.users.map(item =>
          item.id === user.id ? this.toPageUser(updatedUser) : item
        );
        alert(`Password for "${user.name}" has been updated.`);
      },
      error: (error: HttpErrorResponse) => alert(this.getUserErrorMessage(error))
    });

  }


  // =====================================================
  // SUSPEND / ACTIVATE ACCOUNT
  // =====================================================

  lockUser(user: User): void {

    if (!this.canManageUsers
      || this.isProtectedAdmin(user)
      || typeof user.id !== 'number') {
      return;
    }

    if (user.status === 'Suspended') {

      const confirmed =
        confirm(
          `Activate "${user.name}"'s account?`
        );

      if (!confirmed) {
        return;
      }

      this.updateUserStatus(user, 'Active');
      return;
    }


    const confirmed =
      confirm(

        `Suspend "${user.name}"'s account?\n\n` +

        `This user will no longer be able to access the ERP system.`

      );

    if (!confirmed) {
      return;
    }


    this.updateUserStatus(user, 'Suspended');

  }

  private updateUserStatus(user: User, status: 'Active' | 'Suspended'): void {
    if (!this.canManageUsers || typeof user.id !== 'number') {
      return;
    }

    this.updatingStatusUserId = user.id;
    this.usersService.updateUserStatus(user.id, status).pipe(
      finalize(() => this.updatingStatusUserId = null)
    ).subscribe({
      next: updatedUser => {
        this.users = this.users.map(item =>
          item.id === user.id ? this.toPageUser(updatedUser) : item
        );
        alert(`Account "${user.name}" is now ${status.toLowerCase()}.`);
      },
      error: (error: HttpErrorResponse) => alert(this.getUserErrorMessage(error))
    });
  }


  // =====================================================
  // DELETE ACCOUNT
  // =====================================================

  deleteUser(user: User): void {

    if (!this.canManageUsers || this.isProtectedAdmin(user) || typeof user.id !== 'number') {
      return;
    }

    const confirmed =
      confirm(

        `DELETE ACCOUNT\n\n` +

        `User: ${user.name}\n` +

        `Email: ${user.email}\n\n` +

        `This action cannot be undone.\n\n` +

        `Are you sure?`

      );

    if (!confirmed) {
      return;
    }

    this.deletingUserId = user.id;

    this.usersService.deleteUser(user.id).pipe(
      finalize(() => this.deletingUserId = null)
    ).subscribe({
      next: () => {
        this.users = this.users.filter(item => item.id !== user.id);
        alert(`Account "${user.name}" has been deleted successfully.`);
      },
      error: (error: HttpErrorResponse) => {
        alert(this.getUserErrorMessage(error));
      }
    });

  }


  // =====================================================
  // ESC KEY
  // =====================================================

  onKeyDown(event: KeyboardEvent): void {

    if (
      event.key === 'Escape' &&
      this.showEditModal
    ) {

      this.closeEditModal();

      return;

    }


    if (
      event.key === 'Escape' &&
      this.showRegisterModal
    ) {

      this.closeRegisterModal();

    }

  }

}