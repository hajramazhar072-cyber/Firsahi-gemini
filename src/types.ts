/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'student' | 'professor' | 'admin';

export interface User {
  id: string;
  email: string;
  fullName: string;
  gender?: 'Male' | 'Female' | 'Prefer not to say';
  role: UserRole;
  rollNumber?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
  professorIds?: string[];
  studentIds?: string[];
}

export interface Document {
  id: string;
  subjectId: string;
  uploadedBy: string;
  fileName: string;
  fileType: string;
  fileUrl: string;
  txtContent?: string;
  processingStatus: 'pending' | 'done' | 'processing_failed';
  uploadedAt: string;
}

export interface GroupMessage {
  id: string;
  subjectId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  createdAt: string;
  isDeleted: boolean;
}

export interface PrivateMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  content: string;
  createdAt: string;
  isRead: boolean;
}

export interface DocumentChatSession {
  id: string;
  userId: string;
  documentId: string;
  createdAt: string;
}

export interface DocumentChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

// Auth Types
export interface AuthResponse {
  user: User;
  token: string;
}

export interface MaskedUser {
  id: string;
  role: UserRole;
  displayName: string;
  email?: string;
  rollNumber?: string;
  gender?: string;
  isActive: boolean;
  createdAt: string;
}
