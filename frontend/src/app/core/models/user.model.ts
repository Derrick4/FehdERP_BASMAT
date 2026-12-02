export interface User {
  id?: number;
  fullNameEnglish: string;
  fullNameArabic?: string;
  name: string;
  nameArabic?: string;
  email: string;
  phone?: string;
  role: string;
  department: string;
  status: string;
  lastLogin?: string | null;
  hasProfilePicture?: boolean;
}
