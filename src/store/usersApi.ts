import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './store';

export interface UserItem {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'STAFF' | 'ADMIN';
  permissions?: string[];
  status: 'ACTIVE' | 'SUSPENDED';
  avatarUrl?: string;
  bio?: string;
  mobile?: string;
  username?: string;
  accountType?: string;
  dob?: string;
  gender?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  createdAt: string;
}

interface PaginatedUsersResponse {
  success: boolean;
  data: UserItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ['Users', 'Me'],
  endpoints: (builder) => ({
    getMe: builder.query<{ success: boolean; data: UserItem }, void>({
      query: () => '/users/me',
      providesTags: ['Me'],
    }),
    updateMe: builder.mutation<
      { success: boolean; data: UserItem },
      { name?: string; bio?: string; avatarUrl?: string }
    >({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Me', 'Users'],
    }),
    getUsers: builder.query<
      PaginatedUsersResponse,
      { page?: number; limit?: number; search?: string; role?: 'USER' | 'ADMIN' }
    >({
      query: ({ page = 1, limit = 10, search, role }) => {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (search) params.set('search', search);
        if (role) params.set('role', role);
        return `/users?${params.toString()}`;
      },
      providesTags: ['Users'],
    }),
    createUser: builder.mutation<
      { success: boolean; data: UserItem },
      {
        name: string;
        email: string;
        mobile: string;
        username?: string;
        accountType: 'PERSONAL' | 'BUSINESS' | 'ENTERPRISE';
        role?: 'USER' | 'ADMIN';
        avatarUrl?: string;
        dob?: string;
        gender?: string;
        bio?: string;
        address?: string;
        city?: string;
        state?: string;
        country?: string;
        pincode?: string;
      }
    >({
      query: (body) => ({
        url: '/users',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Users'],
    }),
    updateUser: builder.mutation<
      { success: boolean; data: UserItem },
      {
        id: string;
        name?: string;
        email?: string;
        bio?: string;
        role?: 'USER' | 'STAFF' | 'ADMIN';
        permissions?: string[];
        status?: 'ACTIVE' | 'SUSPENDED';
        avatarUrl?: string;
        mobile?: string;
        username?: string;
        accountType?: string;
        dob?: string;
        gender?: string;
        address?: string;
        city?: string;
        state?: string;
        country?: string;
        pincode?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/users/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Users'],
    }),
    deleteUser: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/users/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Users'],
    }),
    getStaff: builder.query<{ success: boolean; data: UserItem[] }, void>({
      query: () => '/users/staff',
      providesTags: ['Users'],
    }),
    inviteStaff: builder.mutation<
      { success: boolean; data: UserItem },
      { name: string; email: string; permissions: string[] }
    >({
      query: (body) => ({
        url: '/users/invite-staff',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Users'],
    }),
    updateStaff: builder.mutation<
      { success: boolean; data: UserItem },
      { id: string; name?: string; permissions?: string[]; status?: 'ACTIVE' | 'SUSPENDED' }
    >({
      query: ({ id, ...body }) => ({
        url: `/users/staff/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Users'],
    }),
    deleteStaff: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/users/staff/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Users'],
    }),
    resetMyPassword: builder.mutation<
      { success: boolean; message: string },
      { password: string; confirmPassword: string }
    >({
      query: (body) => ({
        url: '/users/me/reset-password',
        method: 'POST',
        body,
      }),
    }),
    adminResetPassword: builder.mutation<
      { success: boolean; message: string },
      { id: string; password: string; confirmPassword: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/users/${id}/reset-password`,
        method: 'POST',
        body,
      }),
    }),
    updateUserRole: builder.mutation<
      { success: boolean; data: UserItem },
      { id: string; role: 'USER' | 'ADMIN'; status?: 'ACTIVE' | 'SUSPENDED' }
    >({
      query: ({ id, ...body }) => ({
        url: `/users/${id}/role`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Users'],
    }),
  }),
});

export const {
  useGetMeQuery,
  useUpdateMeMutation,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useGetStaffQuery,
  useInviteStaffMutation,
  useUpdateStaffMutation,
  useDeleteStaffMutation,
  useResetMyPasswordMutation,
  useAdminResetPasswordMutation,
  useUpdateUserRoleMutation,
} = usersApi;
