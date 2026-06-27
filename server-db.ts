/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { User, Subject, Document, GroupMessage, PrivateMessage, DocumentChatSession, DocumentChatMessage } from './src/types';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');
const UPLOADS_DIR = path.join(DB_DIR, 'uploads');

// Ensure directories exist for storage backups
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface DatabaseSchema {
  users: (User & { passwordHash: string })[];
  subjects: Subject[];
  subject_professors: { subjectId: string; professorId: string; assignedAt: string }[];
  subject_students: { subjectId: string; studentId: string; enrolledAt: string }[];
  documents: Document[];
  group_messages: GroupMessage[];
  private_messages: PrivateMessage[];
  document_chat_sessions: DocumentChatSession[];
  document_chat_messages: DocumentChatMessage[];
}

const DEFAULT_DB: DatabaseSchema = {
  users: [
    {
      id: 'usr-admin-1',
      email: 'admin@firsahi.edu',
      fullName: 'Admin User',
      gender: 'Prefer not to say',
      role: 'admin',
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: 'admin123',
    },
    {
      id: 'usr-prof-1',
      email: 'professor@firsahi.edu',
      fullName: 'Dr. Sarah Jenkins',
      gender: 'Female',
      role: 'professor',
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: 'prof123',
    },
    {
      id: 'usr-prof-2',
      email: 'alex.rivera@firsahi.edu',
      fullName: 'Prof. Alex Rivera',
      gender: 'Male',
      role: 'professor',
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: 'prof123',
    },
    {
      id: 'usr-student-1',
      email: 'student@firsahi.edu',
      fullName: 'John Doe',
      gender: 'Male',
      role: 'student',
      rollNumber: 'STU-2026-001',
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: 'student123',
    },
    {
      id: 'usr-student-2',
      email: 'emma.watson@firsahi.edu',
      fullName: 'Emma Watson',
      gender: 'Female',
      role: 'student',
      rollNumber: 'STU-2026-002',
      isActive: true,
      createdAt: new Date().toISOString(),
      passwordHash: 'student123',
    },
  ],
  subjects: [
    {
      id: 'subj-math-101',
      name: 'Advanced Calculus',
      createdBy: 'usr-admin-1',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'subj-lit-201',
      name: 'English Literature',
      createdBy: 'usr-admin-1',
      createdAt: new Date().toISOString(),
    },
  ],
  subject_professors: [
    {
      subjectId: 'subj-math-101',
      professorId: 'usr-prof-1',
      assignedAt: new Date().toISOString(),
    },
    {
      subjectId: 'subj-lit-201',
      professorId: 'usr-prof-2',
      assignedAt: new Date().toISOString(),
    },
  ],
  subject_students: [
    {
      subjectId: 'subj-math-101',
      studentId: 'usr-student-1',
      enrolledAt: new Date().toISOString(),
    },
    {
      subjectId: 'subj-math-101',
      studentId: 'usr-student-2',
      enrolledAt: new Date().toISOString(),
    },
    {
      subjectId: 'subj-lit-201',
      studentId: 'usr-student-1',
      enrolledAt: new Date().toISOString(),
    },
  ],
  documents: [
    {
      id: 'doc-math-sample',
      subjectId: 'subj-math-101',
      uploadedBy: 'usr-prof-1',
      fileName: 'Limits_and_Continuity_Notes.pdf',
      fileType: 'application/pdf',
      fileUrl: '/uploads/Limits_and_Continuity_Notes.pdf',
      processingStatus: 'done',
      uploadedAt: new Date().toISOString(),
      txtContent: `Limits and Continuity Lecture Notes\n\n1. Definition of a Limit:\nWe say the limit of f(x) as x approaches c is L, written as lim_{x->c} f(x) = L, if for every epsilon > 0 there exists a delta > 0 such that |f(x) - L| < epsilon whenever 0 < |x - c| < delta.\n\n[DIAGRAM: A continuous graph curve showing a function y = f(x) tending towards L at coordinate point x = c. The delta band on the x-axis and epsilon band on the y-axis are clearly labeled for visual clarity.]\n\n2. Definition of Continuity:\nA function f is continuous at x = c if and only if:\n  a) f(c) is defined\n  b) lim_{x->c} f(x) exists\n  c) lim_{x->c} f(x) = f(c).\n\nIf any of these conditions fail, the function has a discontinuity. Examples of discontinuity include point/removable, jump, and infinite discontinuities.`,
    },
  ],
  group_messages: [
    {
      id: 'msg-math-1',
      subjectId: 'subj-math-101',
      senderId: 'usr-prof-1',
      senderName: 'Dr. Sarah Jenkins',
      senderRole: 'professor',
      content: 'Welcome everyone to Advanced Calculus! I have uploaded the first set of lecture notes. Please read them before Tuesday.',
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      isDeleted: false,
    },
    {
      id: 'msg-math-2',
      subjectId: 'subj-math-101',
      senderId: 'usr-student-1',
      senderName: 'John Doe',
      senderRole: 'student',
      content: 'Thank you Dr. Jenkins! I am excited to learn with the new AI Q&A features.',
      createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      isDeleted: false,
    },
  ],
  private_messages: [],
  document_chat_sessions: [],
  document_chat_messages: [],
};

// Seed sample PDF file so that downloading/viewing works smoothly
const samplePdfPath = path.join(UPLOADS_DIR, 'Limits_and_Continuity_Notes.pdf');
if (!fs.existsSync(samplePdfPath)) {
  fs.writeFileSync(samplePdfPath, 'Limits and Continuity PDF File Placeholder Content.');
}

// -------------------------------------------------------------
// Initialize Supabase Client if env variables are available
// -------------------------------------------------------------
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'get_from_supabase_dashboard'
  ? process.env.SUPABASE_SERVICE_ROLE_KEY
  : supabaseAnonKey;

let supabase: SupabaseClient | null = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceRoleKey);
    console.log('Supabase client successfully initialized in DBStore!');
  } catch (err) {
    console.error('Failed to initialize Supabase Client:', err);
  }
} else {
  console.warn('Supabase URL/Key missing. Using local file-based database fallback.');
}

export class DBStore {
  private data: DatabaseSchema;

  constructor() {
    this.data = DEFAULT_DB;
    this.loadLocal();
  }

  private loadLocal() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(fileContent);
        // Fallback checks
        this.data.users = this.data.users || DEFAULT_DB.users;
        this.data.subjects = this.data.subjects || DEFAULT_DB.subjects;
        this.data.subject_professors = this.data.subject_professors || DEFAULT_DB.subject_professors;
        this.data.subject_students = this.data.subject_students || DEFAULT_DB.subject_students;
        this.data.documents = this.data.documents || DEFAULT_DB.documents;
        this.data.group_messages = this.data.group_messages || DEFAULT_DB.group_messages;
        this.data.private_messages = this.data.private_messages || DEFAULT_DB.private_messages;
        this.data.document_chat_sessions = this.data.document_chat_sessions || DEFAULT_DB.document_chat_sessions;
        this.data.document_chat_messages = this.data.document_chat_messages || DEFAULT_DB.document_chat_messages;
      } else {
        this.saveLocal();
      }
    } catch (err) {
      console.error('Error loading local database:', err);
      this.data = DEFAULT_DB;
    }
  }

  public saveLocal() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving local database:', err);
    }
  }

  // --- Type Mappers (Postgres snake_case <-> Frontend camelCase) ---
  private mapUser(dbUser: any): User {
    return {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.full_name,
      gender: dbUser.gender,
      role: dbUser.role,
      rollNumber: dbUser.roll_number || undefined,
      isActive: dbUser.is_active !== false,
      createdAt: dbUser.created_at || new Date().toISOString(),
    };
  }

  private mapSubject(dbSubject: any): Subject {
    return {
      id: dbSubject.id,
      name: dbSubject.name,
      createdBy: dbSubject.created_by,
      createdAt: dbSubject.created_at,
    };
  }

  private mapDocument(dbDoc: any): Document {
    return {
      id: dbDoc.id,
      subjectId: dbDoc.subject_id,
      uploadedBy: dbDoc.uploaded_by,
      fileName: dbDoc.file_name,
      fileType: dbDoc.file_type,
      fileUrl: dbDoc.file_url,
      txtContent: dbDoc.txt_content,
      processingStatus: dbDoc.processing_status,
      uploadedAt: dbDoc.uploaded_at,
    };
  }

  // Server-side Student Name Masking helper
  public maskStudentName(fullName: string): string {
    const parts = fullName.trim().split(' ');
    const firstName = parts[0] || '';
    const lastName = parts.slice(1).join(' ');

    const visibleChars = 3;
    const maskedFirst = firstName.substring(0, visibleChars) +
      '#'.repeat(Math.max(0, firstName.length - visibleChars));
    
    const maskedLast = lastName ? lastName.split(' ').map(p => '#'.repeat(p.length)).join(' ') : '';
    return maskedLast ? `${maskedFirst} ${maskedLast}` : maskedFirst;
  }

  // Get user safe profile matching role permissions
  public getMaskedUser(user: User): any {
    return {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      displayName: user.role === 'student' ? this.maskStudentName(user.fullName) : user.fullName,
      email: user.email,
      rollNumber: user.rollNumber,
      gender: user.gender,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  // =============================================================
  // --- Auth & Users (Asynchronous Supabase / Synchronous Fallback) ---
  // =============================================================
  public async getUsers(): Promise<User[]> {
    if (supabase) {
      const { data, error } = await supabase.from('users').select('*');
      if (!error && data) {
        return data.map(u => this.mapUser(u));
      }
      console.error('Supabase getUsers error:', error);
    }
    return this.data.users;
  }

  public async getUserById(id: string): Promise<User | null> {
    if (supabase) {
      const { data, error } = await supabase.from('users').select('*').eq('id', id).maybeSingle();
      if (!error && data) {
        return this.mapUser(data);
      }
      console.error('Supabase getUserById error:', error);
    }
    return this.data.users.find(u => u.id === id) || null;
  }

  public async getUserByEmail(email: string): Promise<(User & { passwordHash?: string }) | null> {
    if (supabase) {
      const { data, error } = await supabase.from('users').select('*').ilike('email', email).maybeSingle();
      if (!error && data) {
        // Return a representation with dummy hash for password validations,
        // or check if auth handles credentials
        return {
          ...this.mapUser(data),
          passwordHash: 'dummy_hash_auth_handled_by_supabase'
        };
      }
      console.error('Supabase getUserByEmail error:', error);
    }
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  public async getUserByRollNumber(rollNumber: string): Promise<User | null> {
    if (supabase) {
      const { data, error } = await supabase.from('users').select('*').eq('roll_number', rollNumber).maybeSingle();
      if (!error && data) {
        return this.mapUser(data);
      }
      console.error('Supabase getUserByRollNumber error:', error);
    }
    return this.data.users.find(u => u.rollNumber === rollNumber) || null;
  }

  public async createUser(user: User, passwordHash: string): Promise<User> {
    if (supabase) {
      // Create user in public.users table (and Supabase Auth can sync automatically if using signup flow)
      const { error } = await supabase.from('users').insert({
        id: user.id,
        email: user.email,
        full_name: user.fullName,
        gender: user.gender,
        role: user.role,
        roll_number: user.rollNumber,
        is_active: user.isActive,
        created_at: user.createdAt
      });
      if (!error) {
        return user;
      }
      console.error('Supabase createUser error:', error);
    }
    
    // Local fallback
    this.data.users.push({ ...user, passwordHash });
    this.saveLocal();
    return user;
  }

  public async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    if (supabase) {
      const mappedUpdates: any = {};
      if (updates.fullName !== undefined) mappedUpdates.full_name = updates.fullName;
      if (updates.email !== undefined) mappedUpdates.email = updates.email;
      if (updates.gender !== undefined) mappedUpdates.gender = updates.gender;
      if (updates.role !== undefined) mappedUpdates.role = updates.role;
      if (updates.rollNumber !== undefined) mappedUpdates.roll_number = updates.rollNumber;
      if (updates.isActive !== undefined) mappedUpdates.is_active = updates.isActive;

      const { data, error } = await supabase
        .from('users')
        .update(mappedUpdates)
        .eq('id', id)
        .select()
        .single();
      if (!error && data) {
        return this.mapUser(data);
      }
      console.error('Supabase updateUser error:', error);
    }

    // Local fallback
    const idx = this.data.users.findIndex(u => u.id === id);
    if (idx !== -1) {
      this.data.users[idx] = { ...this.data.users[idx], ...updates };
      this.saveLocal();
      return this.data.users[idx];
    }
    return null;
  }

  // =============================================================
  // --- Subjects ---
  // =============================================================
  public async getSubjects(): Promise<Subject[]> {
    if (supabase) {
      const { data, error } = await supabase.from('subjects').select('*');
      if (!error && data) {
        return data.map(s => this.mapSubject(s));
      }
      console.error('Supabase getSubjects error:', error);
    }
    return this.data.subjects;
  }

  public async getSubjectById(id: string): Promise<Subject | null> {
    if (supabase) {
      const { data, error } = await supabase.from('subjects').select('*').eq('id', id).maybeSingle();
      if (!error && data) {
        return this.mapSubject(data);
      }
      console.error('Supabase getSubjectById error:', error);
    }
    return this.data.subjects.find(s => s.id === id) || null;
  }

  public async createSubject(subject: Subject): Promise<Subject> {
    if (supabase) {
      const { error } = await supabase.from('subjects').insert({
        id: subject.id,
        name: subject.name,
        created_by: subject.createdBy,
        created_at: subject.createdAt
      });
      if (!error) {
        return subject;
      }
      console.error('Supabase createSubject error:', error);
    }

    this.data.subjects.push(subject);
    this.saveLocal();
    return subject;
  }

  public async deleteSubject(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('subjects').delete().eq('id', id);
      if (!error) return;
      console.error('Supabase deleteSubject error:', error);
    }

    this.data.subjects = this.data.subjects.filter(s => s.id !== id);
    this.data.subject_professors = this.data.subject_professors.filter(sp => sp.subjectId !== id);
    this.data.subject_students = this.data.subject_students.filter(ss => ss.subjectId !== id);
    this.data.documents = this.data.documents.filter(d => d.subjectId !== id);
    this.data.group_messages = this.data.group_messages.filter(gm => gm.subjectId !== id);
    this.saveLocal();
  }

  // =============================================================
  // --- Subject-Professor Assignments ---
  // =============================================================
  public async getSubjectProfessors(): Promise<{ subjectId: string; professorId: string; assignedAt: string }[]> {
    if (supabase) {
      const { data, error } = await supabase.from('subject_professors').select('*');
      if (!error && data) {
        return data.map(sp => ({
          subjectId: sp.subject_id,
          professorId: sp.professor_id,
          assignedAt: sp.assigned_at
        }));
      }
      console.error('Supabase getSubjectProfessors error:', error);
    }
    return this.data.subject_professors;
  }

  public async assignProfessor(subjectId: string, professorId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('subject_professors').insert({
        subject_id: subjectId,
        professor_id: professorId
      });
      if (!error) return;
      console.error('Supabase assignProfessor error:', error);
    }

    const exists = this.data.subject_professors.some(
      sp => sp.subjectId === subjectId && sp.professorId === professorId
    );
    if (!exists) {
      this.data.subject_professors.push({
        subjectId,
        professorId,
        assignedAt: new Date().toISOString(),
      });
      this.saveLocal();
    }
  }

  public async removeProfessorAssignment(subjectId: string, professorId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('subject_professors')
        .delete()
        .eq('subject_id', subjectId)
        .eq('professor_id', professorId);
      if (!error) return;
      console.error('Supabase removeProfessorAssignment error:', error);
    }

    this.data.subject_professors = this.data.subject_professors.filter(
      sp => !(sp.subjectId === subjectId && sp.professorId === professorId)
    );
    this.saveLocal();
  }

  // =============================================================
  // --- Subject-Student Enrollments ---
  // =============================================================
  public async getSubjectStudents(): Promise<{ subjectId: string; studentId: string; enrolledAt: string }[]> {
    if (supabase) {
      const { data, error } = await supabase.from('subject_students').select('*');
      if (!error && data) {
        return data.map(ss => ({
          subjectId: ss.subject_id,
          studentId: ss.student_id,
          enrolledAt: ss.enrolled_at
        }));
      }
      console.error('Supabase getSubjectStudents error:', error);
    }
    return this.data.subject_students;
  }

  public async enrollStudent(subjectId: string, studentId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('subject_students').insert({
        subject_id: subjectId,
        student_id: studentId
      });
      if (!error) return;
      console.error('Supabase enrollStudent error:', error);
    }

    const exists = this.data.subject_students.some(
      ss => ss.subjectId === subjectId && ss.studentId === studentId
    );
    if (!exists) {
      this.data.subject_students.push({
        subjectId,
        studentId,
        enrolledAt: new Date().toISOString(),
      });
      this.saveLocal();
    }
  }

  public async removeStudentEnrollment(subjectId: string, studentId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('subject_students')
        .delete()
        .eq('subject_id', subjectId)
        .eq('student_id', studentId);
      if (!error) return;
      console.error('Supabase removeStudentEnrollment error:', error);
    }

    this.data.subject_students = this.data.subject_students.filter(
      ss => !(ss.subjectId === subjectId && ss.studentId === studentId)
    );
    this.saveLocal();
  }

  // =============================================================
  // --- Documents ---
  // =============================================================
  public async getDocuments(): Promise<Document[]> {
    if (supabase) {
      const { data, error } = await supabase.from('documents').select('*');
      if (!error && data) {
        return data.map(d => this.mapDocument(d));
      }
      console.error('Supabase getDocuments error:', error);
    }
    return this.data.documents;
  }

  public async getDocumentById(id: string): Promise<Document | null> {
    if (supabase) {
      const { data, error } = await supabase.from('documents').select('*').eq('id', id).maybeSingle();
      if (!error && data) {
        return this.mapDocument(data);
      }
      console.error('Supabase getDocumentById error:', error);
    }
    return this.data.documents.find(d => d.id === id) || null;
  }

  public async createDocument(doc: Document): Promise<Document> {
    if (supabase) {
      const { error } = await supabase.from('documents').insert({
        id: doc.id,
        subject_id: doc.subjectId,
        uploaded_by: doc.uploadedBy,
        file_name: doc.fileName,
        file_type: doc.fileType,
        file_url: doc.fileUrl,
        txt_content: doc.txtContent || null,
        processing_status: doc.processingStatus,
        uploaded_at: doc.uploadedAt
      });
      if (!error) {
        return doc;
      }
      console.error('Supabase createDocument error:', error);
    }

    this.data.documents.push(doc);
    this.saveLocal();
    return doc;
  }

  public async updateDocument(id: string, updates: Partial<Document>): Promise<Document | null> {
    if (supabase) {
      const mappedUpdates: any = {};
      if (updates.subjectId !== undefined) mappedUpdates.subject_id = updates.subjectId;
      if (updates.uploadedBy !== undefined) mappedUpdates.uploaded_by = updates.uploadedBy;
      if (updates.fileName !== undefined) mappedUpdates.file_name = updates.fileName;
      if (updates.fileType !== undefined) mappedUpdates.file_type = updates.fileType;
      if (updates.fileUrl !== undefined) mappedUpdates.file_url = updates.fileUrl;
      if (updates.txtContent !== undefined) mappedUpdates.txt_content = updates.txtContent;
      if (updates.processingStatus !== undefined) mappedUpdates.processing_status = updates.processingStatus;
      if (updates.uploadedAt !== undefined) mappedUpdates.uploaded_at = updates.uploadedAt;

      const { data, error } = await supabase
        .from('documents')
        .update(mappedUpdates)
        .eq('id', id)
        .select()
        .single();
      if (!error && data) {
        return this.mapDocument(data);
      }
      console.error('Supabase updateDocument error:', error);
    }

    const idx = this.data.documents.findIndex(d => d.id === id);
    if (idx !== -1) {
      this.data.documents[idx] = { ...this.data.documents[idx], ...updates };
      this.saveLocal();
      return this.data.documents[idx];
    }
    return null;
  }

  // =============================================================
  // --- Group Chat Messages ---
  // =============================================================
  public async getGroupMessagesBySubject(subjectId: string): Promise<GroupMessage[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('group_messages')
        .select('*, sender:users(full_name, role)')
        .eq('subject_id', subjectId)
        .order('created_at', { ascending: true });

      if (!error && data) {
        return data.map(gm => ({
          id: gm.id,
          subjectId: gm.subject_id,
          senderId: gm.sender_id,
          senderName: gm.sender?.full_name || 'Anonymous User',
          senderRole: (gm.sender?.role || 'student') as any,
          content: gm.content,
          createdAt: gm.created_at,
          isDeleted: gm.is_deleted === true
        }));
      }
      console.error('Supabase getGroupMessagesBySubject error:', error);
    }

    return this.data.group_messages.filter(gm => gm.subjectId === subjectId);
  }

  public async createGroupMessage(msg: GroupMessage): Promise<GroupMessage> {
    if (supabase) {
      const { error } = await supabase.from('group_messages').insert({
        id: msg.id,
        subject_id: msg.subjectId,
        sender_id: msg.senderId,
        content: msg.content,
        created_at: msg.createdAt,
        is_deleted: msg.isDeleted
      });
      if (!error) {
        return msg;
      }
      console.error('Supabase createGroupMessage error:', error);
    }

    this.data.group_messages.push(msg);
    this.saveLocal();
    return msg;
  }

  public async softDeleteGroupMessage(messageId: string): Promise<GroupMessage | null> {
    if (supabase) {
      const { data, error } = await supabase
        .from('group_messages')
        .update({ is_deleted: true })
        .eq('id', messageId)
        .select('*, sender:users(full_name, role)')
        .single();
      if (!error && data) {
        return {
          id: data.id,
          subjectId: data.subject_id,
          senderId: data.sender_id,
          senderName: data.sender?.full_name || 'Anonymous User',
          senderRole: (data.sender?.role || 'student') as any,
          content: data.content,
          createdAt: data.created_at,
          isDeleted: true
        };
      }
      console.error('Supabase softDeleteGroupMessage error:', error);
    }

    const idx = this.data.group_messages.findIndex(gm => gm.id === messageId);
    if (idx !== -1) {
      this.data.group_messages[idx].isDeleted = true;
      this.saveLocal();
      return this.data.group_messages[idx];
    }
    return null;
  }

  // =============================================================
  // --- Private Messages ---
  // =============================================================
  public async getPrivateMessages(): Promise<PrivateMessage[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('private_messages')
        .select('*, sender:users!private_messages_sender_id_fkey(full_name), recipient:users!private_messages_recipient_id_fkey(full_name)')
        .order('created_at', { ascending: true });

      if (!error && data) {
        return data.map(pm => ({
          id: pm.id,
          senderId: pm.sender_id,
          recipientId: pm.recipient_id,
          senderName: pm.sender?.full_name || 'Unknown User',
          recipientName: pm.recipient?.full_name || 'Unknown User',
          content: pm.content,
          createdAt: pm.created_at,
          isRead: pm.is_read === true
        }));
      }
      console.error('Supabase getPrivateMessages error:', error);
    }

    return this.data.private_messages;
  }

  public async createPrivateMessage(msg: PrivateMessage): Promise<PrivateMessage> {
    if (supabase) {
      const { error } = await supabase.from('private_messages').insert({
        id: msg.id,
        sender_id: msg.senderId,
        recipient_id: msg.recipientId,
        content: msg.content,
        created_at: msg.createdAt,
        is_read: msg.isRead
      });
      if (!error) {
        return msg;
      }
      console.error('Supabase createPrivateMessage error:', error);
    }

    this.data.private_messages.push(msg);
    this.saveLocal();
    return msg;
  }

  public async markPrivateMessagesAsRead(senderId: string, recipientId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('private_messages')
        .update({ is_read: true })
        .eq('sender_id', senderId)
        .eq('recipient_id', recipientId);
      if (!error) return;
      console.error('Supabase markPrivateMessagesAsRead error:', error);
    }

    let modified = false;
    this.data.private_messages.forEach(pm => {
      if (pm.senderId === senderId && pm.recipientId === recipientId && !pm.isRead) {
        pm.isRead = true;
        modified = true;
      }
    });
    if (modified) {
      this.saveLocal();
    }
  }

  // =============================================================
  // --- Document Chat Q&A ---
  // =============================================================
  public async getOrCreateDocumentChatSession(userId: string, documentId: string): Promise<DocumentChatSession> {
    if (supabase) {
      const { data: existing, error: getErr } = await supabase
        .from('document_chat_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('document_id', documentId)
        .maybeSingle();

      if (!getErr && existing) {
        return {
          id: existing.id,
          userId: existing.user_id,
          documentId: existing.document_id,
          createdAt: existing.created_at
        };
      }

      const newId = `sess-${Math.random().toString(36).substr(2, 9)}`;
      const { data: created, error: createErr } = await supabase
        .from('document_chat_sessions')
        .insert({
          id: newId,
          user_id: userId,
          document_id: documentId
        })
        .select()
        .single();

      if (!createErr && created) {
        return {
          id: created.id,
          userId: created.user_id,
          documentId: created.document_id,
          createdAt: created.created_at
        };
      }
      console.error('Supabase getOrCreateDocumentChatSession error:', createErr || getErr);
    }

    let session = this.data.document_chat_sessions.find(
      s => s.userId === userId && s.documentId === documentId
    );
    if (!session) {
      session = {
        id: `sess-${Math.random().toString(36).substr(2, 9)}`,
        userId,
        documentId,
        createdAt: new Date().toISOString(),
      };
      this.data.document_chat_sessions.push(session);
      this.saveLocal();
    }
    return session;
  }

  public async getDocumentChatMessages(sessionId: string): Promise<DocumentChatMessage[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('document_chat_messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (!error && data) {
        return data.map(m => ({
          id: m.id,
          sessionId: m.session_id,
          role: m.role as any,
          content: m.content,
          createdAt: m.created_at
        }));
      }
      console.error('Supabase getDocumentChatMessages error:', error);
    }

    return this.data.document_chat_messages.filter(m => m.sessionId === sessionId);
  }

  public async createDocumentChatMessage(msg: DocumentChatMessage): Promise<DocumentChatMessage> {
    if (supabase) {
      const { error } = await supabase.from('document_chat_messages').insert({
        id: msg.id,
        session_id: msg.sessionId,
        role: msg.role,
        content: msg.content,
        created_at: msg.createdAt
      });
      if (!error) {
        return msg;
      }
      console.error('Supabase createDocumentChatMessage error:', error);
    }

    this.data.document_chat_messages.push(msg);
    this.saveLocal();
    return msg;
  }
}

export const dbStore = new DBStore();
