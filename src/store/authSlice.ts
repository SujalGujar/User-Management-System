import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  role: 'USER' | 'STAFF' | 'ADMIN';
  permissions?: string[];
  avatarUrl?: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  mfaVerified: boolean;
}

const initialState: AuthState = {
  user: null,
  token: null,
  mfaVerified: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: AuthUser; token: string; mfaVerified?: boolean }>
    ) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.mfaVerified = action.payload.mfaVerified ?? false;
    },
    setMfaVerified: (state, action: PayloadAction<boolean>) => {
      state.mfaVerified = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.mfaVerified = false;
    },
  },
});

export const { setCredentials, setMfaVerified, logout } = authSlice.actions;
export default authSlice.reducer;
