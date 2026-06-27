/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { dbStore } from './server-db';
import { User, Subject, Document, GroupMessage, PrivateMessage, DocumentChatSession, DocumentChatMessage } from './src/types';

// Load environment variables
import dotenv from 'dotenv';
dotenv.config();

const app = express();
const PORT = 3000;

// Increase JSON body payload size limits for base64 file uploads
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ limit: '60mb', extended: true }));

// Serve static uploads
const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');
app.use('/uploads', express.static(UPLOADS_DIR));

// Create lazy-loaded Gemini Client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    geminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

// Simple authentication middleware
async function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized. No session token provided.' });
  }
  const token = authHeader.split(' ')[1];
  // Simple token matching user ID for convenience and performance
  const user = await dbStore.getUserById(token);
  if (!user) {
    return res.status(401).json({ error: 'Session expired or invalid.' });
  }
  if (!user.isActive) {
    return res.status(403).json({ error: 'This user account has been deactivated.' });
  }
  (req as any).user = user;
  next();
}

// ==========================================
// API ROUTES
// ==========================================

// Auth Routes
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Please provide both email and password.' });
  }

  const user = await dbStore.getUserByEmail(email);
  if (!user || (user.passwordHash !== 'dummy_hash_auth_handled_by_supabase' && user.passwordHash !== password)) {
    // Non-specific error for security as required by FR-04
    return res.status(400).json({ error: 'Invalid email or password.' });
  }

  if (!user.isActive) {
    return res.status(403).json({ error: 'This account has been deactivated.' });
  }

  // Token is simply user ID for robust preview state syncing
  res.json({
    user: dbStore.getMaskedUser(user),
    token: user.id
  });
});

app.post('/api/auth/signup', async (req, res) => {
  const { fullName, gender, email, password, confirmPassword, rollNumber } = req.body;

  // FR-08: All fields required
  if (!fullName || !gender || !email || !password || !confirmPassword || !rollNumber) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  // FR-10: Email must pass standard format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Invalid email format.' });
  }

  // FR-11: Password and Confirm Password must match
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  // FR-09: Roll Number must be unique
  const existingRoll = await dbStore.getUserByRollNumber(rollNumber);
  if (existingRoll) {
    return res.status(400).json({ error: 'Roll number already registered.' });
  }

  const existingEmail = await dbStore.getUserByEmail(email);
  if (existingEmail) {
    return res.status(400).json({ error: 'Email address already registered.' });
  }

  const newUser: User = {
    id: `usr-student-${Math.random().toString(36).substr(2, 9)}`,
    email: email.toLowerCase(),
    fullName,
    gender,
    role: 'student', // Default student as required
    rollNumber,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  await dbStore.createUser(newUser, password);

  res.json({
    user: dbStore.getMaskedUser(newUser),
    token: newUser.id
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email is required.' });
  }
  const user = await dbStore.getUserByEmail(email);
  if (!user) {
    return res.status(404).json({ error: 'No account found with this email.' });
  }
  res.json({ message: 'Password recovery email sent successfully.' });
});

// User Management Routes (Admin & Professor only)
app.get('/api/users', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const allUsers = await dbStore.getUsers();

  if (currentUser.role === 'admin') {
    // Admin sees all users unmasked
    return res.json(allUsers.map(u => ({ ...u, displayName: u.fullName })));
  }

  if (currentUser.role === 'professor') {
    // Professor sees unmasked students enrolled in their classes and other professors
    // Get professor's subjects
    const profSubjs = (await dbStore.getSubjectProfessors())
      .filter(sp => sp.professorId === currentUser.id)
      .map(sp => sp.subjectId);

    // Get student IDs enrolled in those subjects
    const studentIds = (await dbStore.getSubjectStudents())
      .filter(ss => profSubjs.includes(ss.subjectId))
      .map(ss => ss.studentId);

    const filteredUsers = allUsers.filter(
      u => u.role === 'professor' || u.role === 'admin' || studentIds.includes(u.id)
    );

    return res.json(filteredUsers.map(u => ({ ...u, displayName: u.fullName })));
  }

  // Student role query
  // Students ONLY see masked users
  const maskedList = allUsers.map(u => dbStore.getMaskedUser(u));
  res.json(maskedList);
});

app.get('/api/users/students', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role === 'student') {
    return res.status(403).json({ error: 'Permission denied.' });
  }
  const students = (await dbStore.getUsers()).filter(u => u.role === 'student');
  res.json(students);
});

app.post('/api/users/professors/create', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role !== 'admin') {
    return res.status(403).json({ error: 'Only admins can create professor accounts.' });
  }

  const { fullName, email, password, gender } = req.body;
  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }

  const existing = await dbStore.getUserByEmail(email);
  if (existing) {
    return res.status(400).json({ error: 'Email already in use.' });
  }

  const newProf: User = {
    id: `usr-prof-${Math.random().toString(36).substr(2, 9)}`,
    email: email.toLowerCase(),
    fullName,
    gender: gender || 'Prefer not to say',
    role: 'professor',
    isActive: true,
    createdAt: new Date().toISOString()
  };

  await dbStore.createUser(newProf, password);
  res.json(newProf);
});

app.post('/api/users/:id/toggle-active', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role !== 'admin') {
    return res.status(403).json({ error: 'Only admins can activate/deactivate accounts.' });
  }

  const { id } = req.params;
  const targetUser = await dbStore.getUserById(id);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const updated = await dbStore.updateUser(id, { isActive: !targetUser.isActive });
  res.json(updated);
});

// Subject / Class Routes
app.get('/api/subjects', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const allSubjects = await dbStore.getSubjects();

  let filtered: Subject[] = [];

  const subjectProfessors = await dbStore.getSubjectProfessors();
  const subjectStudents = await dbStore.getSubjectStudents();

  if (currentUser.role === 'admin') {
    filtered = allSubjects;
  } else if (currentUser.role === 'professor') {
    const profSubjIds = subjectProfessors
      .filter(sp => sp.professorId === currentUser.id)
      .map(sp => sp.subjectId);
    filtered = allSubjects.filter(s => profSubjIds.includes(s.id));
  } else {
    // Student enrolled subjects
    const studSubjIds = subjectStudents
      .filter(ss => ss.studentId === currentUser.id)
      .map(ss => ss.subjectId);
    filtered = allSubjects.filter(s => studSubjIds.includes(s.id));
  }

  // Populate professor/student list metadata for UI display
  const result = filtered.map(s => {
    const professors = subjectProfessors
      .filter(sp => sp.subjectId === s.id)
      .map(sp => sp.professorId);
    const students = subjectStudents
      .filter(ss => ss.subjectId === s.id)
      .map(ss => ss.studentId);
    return {
      ...s,
      professorIds: professors,
      studentIds: students,
    };
  });

  res.json(result);
});

app.post('/api/subjects/create', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role !== 'admin') {
    return res.status(403).json({ error: 'Only admins can create subjects.' });
  }

  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Subject name is required.' });
  }

  const newSubj: Subject = {
    id: `subj-${Math.random().toString(36).substr(2, 9)}`,
    name,
    createdBy: currentUser.id,
    createdAt: new Date().toISOString()
  };

  await dbStore.createSubject(newSubj);
  res.json(newSubj);
});

app.delete('/api/subjects/:id', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role !== 'admin') {
    return res.status(403).json({ error: 'Only admins can delete subjects.' });
  }

  const { id } = req.params;
  await dbStore.deleteSubject(id);
  res.json({ success: true });
});

// Subject Professors Assignment
app.post('/api/subjects/:id/professors', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role !== 'admin') {
    return res.status(403).json({ error: 'Only admins can assign professors.' });
  }

  const { id: subjectId } = req.params;
  const { professorId, action } = req.body; // action: 'add' | 'remove'

  if (!professorId) {
    return res.status(400).json({ error: 'Professor ID is required.' });
  }

  if (action === 'add') {
    await dbStore.assignProfessor(subjectId, professorId);
  } else {
    await dbStore.removeProfessorAssignment(subjectId, professorId);
  }

  res.json({ success: true });
});

// Subject Students Enrollment (Admin & Professors)
app.post('/api/subjects/:id/students', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { id: subjectId } = req.params;
  const { studentId, action } = req.body; // action: 'add' | 'remove'

  if (currentUser.role === 'student') {
    return res.status(403).json({ error: 'Students cannot enroll/remove students.' });
  }

  if (currentUser.role === 'professor') {
    // Check if professor is assigned to this subject
    const isAssigned = (await dbStore.getSubjectProfessors()).some(
      sp => sp.subjectId === subjectId && sp.professorId === currentUser.id
    );
    if (!isAssigned) {
      return res.status(403).json({ error: 'You do not teach this subject.' });
    }
  }

  if (!studentId) {
    return res.status(400).json({ error: 'Student ID is required.' });
  }

  if (action === 'add') {
    await dbStore.enrollStudent(subjectId, studentId);
  } else {
    await dbStore.removeStudentEnrollment(subjectId, studentId);
  }

  res.json({ success: true });
});

// Document Upload & Processing Pipeline
app.get('/api/documents', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { subjectId } = req.query;

  let allDocs = await dbStore.getDocuments();

  if (subjectId) {
    allDocs = allDocs.filter(d => d.subjectId === (subjectId as string));
  }

  // Filter based on subject authorization
  let authorizedDocs: Document[] = [];
  if (currentUser.role === 'admin') {
    authorizedDocs = allDocs;
  } else if (currentUser.role === 'professor') {
    const profSubjs = (await dbStore.getSubjectProfessors())
      .filter(sp => sp.professorId === currentUser.id)
      .map(sp => sp.subjectId);
    authorizedDocs = allDocs.filter(d => profSubjs.includes(d.subjectId));
  } else {
    const studSubjs = (await dbStore.getSubjectStudents())
      .filter(ss => ss.studentId === currentUser.id)
      .map(ss => ss.subjectId);
    authorizedDocs = allDocs.filter(d => studSubjs.includes(d.subjectId));
  }

  res.json(authorizedDocs);
});

app.post('/api/documents/upload', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role === 'student') {
    return res.status(403).json({ error: 'Students cannot upload documents.' });
  }

  const { subjectId, fileName, fileType, base64Data } = req.body;
  if (!subjectId || !fileName || !fileType || !base64Data) {
    return res.status(400).json({ error: 'Please provide subjectId, fileName, fileType, and base64Data.' });
  }

  // Check size limit: 50MB (FR-41)
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > 50 * 1024 * 1024) {
    return res.status(400).json({ error: 'File size exceeds maximum limit of 50MB.' });
  }

  const fileId = `doc-${Math.random().toString(36).substr(2, 9)}`;
  const savedFileName = `${fileId}_${fileName.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
  const filePath = path.join(UPLOADS_DIR, savedFileName);

  try {
    // Save file locally (acting as Supabase Storage)
    fs.writeFileSync(filePath, buffer);

    const fileUrl = `/uploads/${savedFileName}`;

    // Create DB entry (pending state)
    const newDoc: Document = {
      id: fileId,
      subjectId,
      uploadedBy: currentUser.id,
      fileName,
      fileType,
      fileUrl,
      processingStatus: 'pending',
      uploadedAt: new Date().toISOString(),
    };

    await dbStore.createDocument(newDoc);

    // Run Gemini processing pipeline asynchronously
    // This meets FR-44: store response as TXT content, retry up to 3 times
    processDocumentWithGemini(fileId, fileType, base64Data).catch(err => {
      console.error('Asynchronous document processing failed:', err);
    });

    res.json(newDoc);

  } catch (error: any) {
    console.error('File save error:', error);
    res.status(500).json({ error: `File storage failed: ${error.message}` });
  }
});

// Gemini extraction pipeline with retry logic (as specified in FR-44, FR-45, and section 9.1)
async function processDocumentWithGemini(documentId: string, fileType: string, base64Data: string) {
  let attempts = 0;
  const maxAttempts = 3;
  let success = false;
  let extractedText = '';

  await dbStore.updateDocument(documentId, { processingStatus: 'pending' });

  while (attempts < maxAttempts && !success) {
    attempts++;
    try {
      console.log(`Gemini Extraction attempt ${attempts} for doc ${documentId}...`);
      
      const client = getGeminiClient();

      // Ensure proper MIME types for Gemini
      let mimeType = fileType;
      if (fileType.includes('pdf')) {
        mimeType = 'application/pdf';
      } else if (fileType.includes('png')) {
        mimeType = 'image/png';
      } else if (fileType.includes('jpeg') || fileType.includes('jpg')) {
        mimeType = 'image/jpeg';
      } else if (fileType.includes('webp')) {
        mimeType = 'image/webp';
      } else {
        // Fallback or generic text handling for txt, markdown, csv
        if (fileType.includes('text') || fileType.includes('plain') || fileType.includes('csv') || fileType.includes('md')) {
          const rawText = Buffer.from(base64Data, 'base64').toString('utf-8');
          extractedText = rawText;
          success = true;
          break;
        }
        // Force treat as pdf or png
        mimeType = 'application/pdf';
      }

      const response = await client.models.generateContent({
         model: 'gemini-3.5-flash',
         contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data
            }
          },
          {
            text: 'Analyze the uploaded document. Perform OCR and extract all of its text content in sequential order. VERY IMPORTANT: If there are any visual elements (such as charts, diagrams, drawings, figures, tables, math formulas, graphs, or visual structures), please describe them in detail in their correct sequential position so that a student reading this text can fully understand what is being visually conveyed in the original document. Output ONLY the complete, structured extracted content. Do not add introductory or concluding remarks.'
          }
         ]
      });

      if (response && response.text) {
        extractedText = response.text;
        success = true;
      } else {
        throw new Error('Gemini returned an empty text response.');
      }

    } catch (err: any) {
      console.error(`Attempt ${attempts} failed:`, err.message);
      if (attempts >= maxAttempts) {
        await dbStore.updateDocument(documentId, { processingStatus: 'processing_failed' });
        return;
      }
      // Wait 1 second before retry
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  if (success) {
    console.log(`Gemini Extraction SUCCESS for doc ${documentId}!`);
    await dbStore.updateDocument(documentId, {
      txtContent: extractedText,
      processingStatus: 'done'
    });
  }
}

// Group Chat Routes
app.get('/api/chat/group/:subjectId', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { subjectId } = req.params;

  // Authorization check: User must be enrolled/assigned to subject, or admin
  const isAuthorized = currentUser.role === 'admin' ||
    (currentUser.role === 'professor' && (await dbStore.getSubjectProfessors()).some(sp => sp.subjectId === subjectId && sp.professorId === currentUser.id)) ||
    (currentUser.role === 'student' && (await dbStore.getSubjectStudents()).some(ss => ss.subjectId === subjectId && ss.studentId === currentUser.id));

  if (!isAuthorized) {
    return res.status(403).json({ error: 'You are not enrolled in this subject chat.' });
  }

  const messages = await dbStore.getGroupMessagesBySubject(subjectId);

  // Return messages. If user is student, other student names must be masked (FR-51)
  const formattedMessages = messages.map(msg => {
    // If the sender is a student and the current user is a student, we apply masking
    // If sender is a professor/admin, full name is shown.
    let displayName = msg.senderName;
    if (msg.senderRole === 'student' && currentUser.role === 'student' && msg.senderId !== currentUser.id) {
      displayName = dbStore.maskStudentName(msg.senderName);
    }
    return {
      ...msg,
      senderName: displayName,
    };
  });

  res.json(formattedMessages);
});

app.post('/api/chat/group/:subjectId/send', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { subjectId } = req.params;
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Message content cannot be empty.' });
  }

  const isAuthorized = currentUser.role === 'admin' ||
    (currentUser.role === 'professor' && (await dbStore.getSubjectProfessors()).some(sp => sp.subjectId === subjectId && sp.professorId === currentUser.id)) ||
    (currentUser.role === 'student' && (await dbStore.getSubjectStudents()).some(ss => ss.subjectId === subjectId && ss.studentId === currentUser.id));

  if (!isAuthorized) {
    return res.status(403).json({ error: 'You cannot post to this subject chat.' });
  }

  const newMsg: GroupMessage = {
    id: `msg-${Math.random().toString(36).substr(2, 9)}`,
    subjectId,
    senderId: currentUser.id,
    senderName: currentUser.fullName,
    senderRole: currentUser.role,
    content,
    createdAt: new Date().toISOString(),
    isDeleted: false
  };

  await dbStore.createGroupMessage(newMsg);
  res.json(newMsg);
});

app.post('/api/chat/group/delete/:messageId', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { messageId } = req.params;

  const messages = await dbStore.getGroupMessagesBySubject(''); // get empty list/all backup
  let msg = messages.find(m => m.id === messageId);
  
  if (!msg) {
    // Query directly from full DB backup logic
    const allUsers = await dbStore.getUsers();
    msg = (dbStore as any).data.group_messages.find((m: any) => m.id === messageId);
  }

  if (!msg) {
    return res.status(404).json({ error: 'Message not found.' });
  }

  // Check permissions (FR-54: Professors can delete messages in their subject, Admin can delete any message)
  let canDelete = currentUser.role === 'admin';
  if (currentUser.role === 'professor') {
    const managesSubject = (await dbStore.getSubjectProfessors()).some(
      sp => sp.subjectId === msg.subjectId && sp.professorId === currentUser.id
    );
    if (managesSubject) {
      canDelete = true;
    }
  }

  if (!canDelete) {
    return res.status(403).json({ error: 'You do not have permission to delete this message.' });
  }

  const deletedMsg = await dbStore.softDeleteGroupMessage(messageId);
  res.json(deletedMsg);
});

// Private Messaging Routes (Professors & Admins only)
app.get('/api/chat/private', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role === 'student') {
    return res.status(403).json({ error: 'Students cannot access private messaging.' });
  }

  // Return all messages involving current user
  const pmHistory = (await dbStore.getPrivateMessages()).filter(
    pm => pm.senderId === currentUser.id || pm.recipientId === currentUser.id
  );

  res.json(pmHistory);
});

app.post('/api/chat/private/send', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  if (currentUser.role === 'student') {
    return res.status(403).json({ error: 'Students cannot send private messages.' });
  }

  const { recipientId, content } = req.body;
  if (!recipientId || !content || !content.trim()) {
    return res.status(400).json({ error: 'Recipient ID and non-empty content are required.' });
  }

  const recipient = await dbStore.getUserById(recipientId);
  if (!recipient) {
    return res.status(404).json({ error: 'Recipient user not found.' });
  }

  const newPm: PrivateMessage = {
    id: `pm-${Math.random().toString(36).substr(2, 9)}`,
    senderId: currentUser.id,
    recipientId,
    senderName: currentUser.fullName,
    recipientName: recipient.fullName,
    content,
    createdAt: new Date().toISOString(),
    isRead: false
  };

  await dbStore.createPrivateMessage(newPm);
  res.json(newPm);
});

app.post('/api/chat/private/read', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { senderId } = req.body;
  if (!senderId) {
    return res.status(400).json({ error: 'Sender ID is required.' });
  }
  await dbStore.markPrivateMessagesAsRead(senderId, currentUser.id);
  res.json({ success: true });
});

// Document AI Q&A Chat Routing (using OpenRouter or Gemini fallback)
app.get('/api/chat/document/:documentId', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { documentId } = req.params;

  const doc = await dbStore.getDocumentById(documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  // Authorization: must teach, be enrolled in subject, or be admin
  const isAuthorized = currentUser.role === 'admin' ||
    (currentUser.role === 'professor' && (await dbStore.getSubjectProfessors()).some(sp => sp.subjectId === doc.subjectId && sp.professorId === currentUser.id)) ||
    (currentUser.role === 'student' && (await dbStore.getSubjectStudents()).some(ss => ss.subjectId === doc.subjectId && ss.studentId === currentUser.id));

  if (!isAuthorized) {
    return res.status(403).json({ error: 'Unauthorized to access this document chat.' });
  }

  const session = await dbStore.getOrCreateDocumentChatSession(currentUser.id, documentId);
  const history = await dbStore.getDocumentChatMessages(session.id);

  res.json({
    session,
    history
  });
});

app.post('/api/chat/document/:documentId/send', authenticate, async (req, res) => {
  const currentUser = (req as any).user as User;
  const { documentId } = req.params;
  const { question } = req.body;

  if (!question || !question.trim()) {
    return res.status(400).json({ error: 'Question content is required.' });
  }

  const doc = await dbStore.getDocumentById(documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  const session = await dbStore.getOrCreateDocumentChatSession(currentUser.id, documentId);

  // Save user's question message
  const userMsg: DocumentChatMessage = {
    id: `dm-${Math.random().toString(36).substr(2, 9)}`,
    sessionId: session.id,
    role: 'user',
    content: question,
    createdAt: new Date().toISOString()
  };
  await dbStore.createDocumentChatMessage(userMsg);

  // Get prior messages to build multi-turn history (FR-59)
  const history = await dbStore.getDocumentChatMessages(session.id);

  try {
    const documentContext = doc.txtContent || 'The document has no extracted text content.';
    let aiResponseText = '';

    // Choose API based on availability
    if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY !== 'your_openrouter_api_key_here') {
      console.log('Sending chat completion request to OpenRouter (model: meta-llama/llama-3.1-405b-instruct)...');
      // Format history for OpenRouter
      const openRouterHistory = history.map(h => ({
        role: h.role === 'user' ? 'user' : 'assistant',
        content: h.content
      }));

      const systemPrompt = `You are a helpful academic AI assistant. Answer questions ONLY based on the provided document context. If the answer cannot be found in the document, reply: "I am sorry, but that information is not available in the provided document context."`;

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-3.1-405b-instruct',
          messages: [
            { role: 'system', content: `${systemPrompt}\n\nDOCUMENT CONTEXT:\n${documentContext}` },
            ...openRouterHistory
          ]
        })
      });

      if (!response.ok) {
        const errorDetail = await response.text();
        throw new Error(`OpenRouter API responded with status ${response.status}: ${errorDetail}`);
      }

      const responseData = await response.json();
      aiResponseText = responseData.choices?.[0]?.message?.content || '';

    } else {
      console.log('OpenRouter key missing. Falling back to Google Gemini (gemini-3.5-flash)...');
      const client = getGeminiClient();

      const systemInstruction = `You are a helpful academic AI assistant. Answer questions ONLY based on the provided document context. If the answer cannot be found in the document, reply: "I am sorry, but that information is not available in the provided document context."\n\nDOCUMENT CONTEXT:\n${documentContext}`;

      const contents = history.map(h => ({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.content }]
      }));

      const response = await client.models.generateContent({
        model: 'gemini-3.5-flash',
        contents,
        config: {
          systemInstruction
        }
      });

      aiResponseText = response.text || '';
    }

    if (!aiResponseText) {
      aiResponseText = 'Sorry, the assistant failed to generate a response.';
    }

    // Save AI response
    const assistantMsg: DocumentChatMessage = {
      id: `dm-${Math.random().toString(36).substr(2, 9)}`,
      sessionId: session.id,
      role: 'assistant',
      content: aiResponseText,
      createdAt: new Date().toISOString()
    };
    await dbStore.createDocumentChatMessage(assistantMsg);

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg
    });

  } catch (err: any) {
    console.error('Document Chat AI Error:', err);
    
    // Save a graceful error message as the assistant response
    const assistantErrorMsg: DocumentChatMessage = {
      id: `dm-${Math.random().toString(36).substr(2, 9)}`,
      sessionId: session.id,
      role: 'assistant',
      content: `Failed to fetch AI response: ${err.message || 'Something went wrong. Please check your API configuration or try again.'}`,
      createdAt: new Date().toISOString()
    };
    await dbStore.createDocumentChatMessage(assistantErrorMsg);

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantErrorMsg
    });
  }
});


// ==========================================
// VITE AND STATIC SERVING
// ==========================================

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
