/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Subject, Document, GroupMessage, PrivateMessage, AuthResponse, MaskedUser } from '../types';

const API_BASE = '/api';

// Simple reactive state for Auth
class AuthState {
  private user: User | null = null;
  private token: string | null = null;
  private listeners: (() => void)[] = [];

  constructor() {
    this.token = localStorage.getItem('firsahi_token');
    const savedUser = localStorage.getItem('firsahi_user');
    if (savedUser) {
      try {
        this.user = JSON.parse(savedUser);
      } catch (e) {
        this.logout();
      }
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l());
  }

  public setSession(user: User, token: string) {
    this.user = user;
    this.token = token;
    localStorage.setItem('firsahi_token', token);
    localStorage.setItem('firsahi_user', JSON.stringify(user));
    this.notify();
  }

  public logout() {
    this.user = null;
    this.token = null;
    localStorage.removeItem('firsahi_token');
    localStorage.removeItem('firsahi_user');
    this.notify();
  }

  public getUser() {
    return this.user;
  }

  public getToken() {
    return this.token;
  }

  public isAuthenticated() {
    return !!this.token;
  }
}

export const authState = new AuthState();

// Helper to make authorized fetch requests
async function authFetch(endpoint: string, options: RequestInit = {}): Promise<any> {
  const token = authState.getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  if (response.status === 401) {
    // Session expired or unauthorized
    authState.logout();
    throw new Error('Your session has expired. Please log in again.');
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'An unexpected error occurred.');
  }

  return data;
}

// ==========================================
// API CLIENT IMPLEMENTATION
// ==========================================

export const api = {
  // Auth API
  login: async (credentials: any): Promise<AuthResponse> => {
    const data = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    authState.setSession(data.user, data.token);
    return data;
  },

  signup: async (fields: any): Promise<AuthResponse> => {
    const data = await authFetch('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(fields)
    });
    authState.setSession(data.user, data.token);
    return data;
  },

  resetPassword: async (email: string): Promise<{ message: string }> => {
    return fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');
      return data;
    });
  },

  // Users API
  getUsers: async (): Promise<any[]> => {
    return authFetch('/users');
  },

  getStudents: async (): Promise<User[]> => {
    return authFetch('/users/students');
  },

  createProfessor: async (fields: any): Promise<User> => {
    return authFetch('/users/professors/create', {
      method: 'POST',
      body: JSON.stringify(fields)
    });
  },

  toggleUserActive: async (userId: string): Promise<User> => {
    return authFetch(`/users/${userId}/toggle-active`, {
      method: 'POST'
    });
  },

  // Subjects API
  getSubjects: async (): Promise<Subject[]> => {
    return authFetch('/subjects');
  },

  createSubject: async (name: string): Promise<Subject> => {
    return authFetch('/subjects/create', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
  },

  deleteSubject: async (subjectId: string): Promise<any> => {
    return authFetch(`/subjects/${subjectId}`, {
      method: 'DELETE'
    });
  },

  assignProfessor: async (subjectId: string, professorId: string, action: 'add' | 'remove'): Promise<any> => {
    return authFetch(`/subjects/${subjectId}/professors`, {
      method: 'POST',
      body: JSON.stringify({ professorId, action })
    });
  },

  enrollStudent: async (subjectId: string, studentId: string, action: 'add' | 'remove'): Promise<any> => {
    return authFetch(`/subjects/${subjectId}/students`, {
      method: 'POST',
      body: JSON.stringify({ studentId, action })
    });
  },

  // Documents API
  getDocuments: async (subjectId?: string): Promise<Document[]> => {
    const query = subjectId ? `?subjectId=${subjectId}` : '';
    return authFetch(`/documents${query}`);
  },

  uploadDocument: async (subjectId: string, fileName: string, fileType: string, base64Data: string): Promise<Document> => {
    return authFetch('/documents/upload', {
      method: 'POST',
      body: JSON.stringify({ subjectId, fileName, fileType, base64Data })
    });
  },

  // Group Chat API
  getGroupMessages: async (subjectId: string): Promise<GroupMessage[]> => {
    return authFetch(`/chat/group/${subjectId}`);
  },

  sendGroupMessage: async (subjectId: string, content: string): Promise<GroupMessage> => {
    return authFetch(`/chat/group/${subjectId}/send`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
  },

  deleteGroupMessage: async (messageId: string): Promise<GroupMessage> => {
    return authFetch(`/chat/group/delete/${messageId}`, {
      method: 'POST'
    });
  },

  // Private Chat API
  getPrivateMessages: async (): Promise<PrivateMessage[]> => {
    return authFetch('/chat/private');
  },

  sendPrivateMessage: async (recipientId: string, content: string): Promise<PrivateMessage> => {
    return authFetch('/chat/private/send', {
      method: 'POST',
      body: JSON.stringify({ recipientId, content })
    });
  },

  markPrivateMessagesAsRead: async (senderId: string): Promise<any> => {
    return authFetch('/chat/private/read', {
      method: 'POST',
      body: JSON.stringify({ senderId })
    });
  },

  // Document AI Q&A API
  getDocumentChatSession: async (documentId: string): Promise<{ session: any; history: any[] }> => {
    return authFetch(`/chat/document/${documentId}`);
  },

  sendDocumentQuestion: async (documentId: string, question: string): Promise<{ userMessage: any; assistantMessage: any }> => {
    return authFetch(`/chat/document/${documentId}/send`, {
      method: 'POST',
      body: JSON.stringify({ question })
    });
  }
};
