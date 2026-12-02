import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User } from '../models/user.model';
import { environment } from '../../../environments/environment';

export interface UserRequest {
  fullNameEnglish: string;
  fullNameArabic?: string;
  email: string;
  password?: string;
  phone?: string;
  role: string;
  department: string;
  status?: string;
  sendEmailNotification?: boolean;
}

export interface UserUpdateRequest {
  fullNameEnglish: string;
  fullNameArabic?: string;
  phone?: string;
  role: string;
  department: string;
  status: string;
  password?: string;
}

export interface UserStats {
  total: number;
  active: number;
  admins: number;
  pending: number;
}

@Injectable({
  providedIn: 'root'
})
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/users`;

  getAllUsers(filters?: { q?: string; role?: string; department?: string; status?: string }): Observable<User[]> {
    let params = '';
    if (filters) {
      const queryParams = new URLSearchParams();
      if (filters.q) queryParams.append('q', filters.q);
      if (filters.role) queryParams.append('role', filters.role);
      if (filters.department) queryParams.append('department', filters.department);
      if (filters.status) queryParams.append('status', filters.status);
      params = '?' + queryParams.toString();
    }
    return this.http.get<User[]>(`${this.API_URL}${params}`);
  }

  getUserStats(): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.API_URL}/stats`);
  }

  getUserById(id: number): Observable<User> {
    return this.http.get<User>(`${this.API_URL}/${id}`);
  }

  createUser(request: UserRequest): Observable<User> {
    return this.http.post<User>(this.API_URL, request);
  }

  createUserWithProfilePicture(request: UserRequest, profilePicture: File): Observable<User> {
    const body = new FormData();
    body.append('user', new Blob([JSON.stringify(request)], { type: 'application/json' }));
    body.append('profilePicture', profilePicture);
    return this.http.post<User>(`${this.API_URL}/with-profile-picture`, body);
  }

  getProfilePicture(id: number): Observable<Blob> {
    return this.http.get(`${this.API_URL}/${id}/profile-picture`, { responseType: 'blob' });
  }

  updateProfilePicture(id: number, profilePicture: File): Observable<User> {
    const body = new FormData();
    body.append('profilePicture', profilePicture);
    return this.http.put<User>(`${this.API_URL}/${id}/profile-picture`, body);
  }

  updateUser(id: number, request: UserUpdateRequest): Observable<User> {
    return this.http.put<User>(`${this.API_URL}/${id}`, request);
  }

  updateUserStatus(id: number, status: string): Observable<User> {
    return this.http.patch<User>(`${this.API_URL}/${id}/status`, { status });
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }
}
