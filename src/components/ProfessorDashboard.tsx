/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, Subject, Document, GroupMessage, PrivateMessage } from '../types';
import { api } from '../lib/api';
import { 
  Plus, 
  Trash2, 
  Upload, 
  FileText, 
  Users, 
  UserPlus, 
  X,
  MessageSquare,
  Send,
  Eye,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  FileCheck2,
  FolderOpen,
  ArrowRight,
  RefreshCw,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ProfessorDashboardProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenDocumentChat: (doc: Document) => void;
}

export default function ProfessorDashboard({ user, activeTab, setActiveTab, onOpenDocumentChat }: ProfessorDashboardProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  
  // Subject Materials & Enrollment Management
  const [documents, setDocuments] = useState<Document[]>([]);
  const [enrolledStudents, setEnrolledStudents] = useState<User[]>([]);
  const [allRegisteredStudents, setAllRegisteredStudents] = useState<User[]>([]);
  const [chatMessages, setChatMessages] = useState<GroupMessage[]>([]);
  
  // Modals & Search Controls
  const [showAddStudentModal, setShowAddStudentModal] = useState<boolean>(false);
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  
  // Upload State
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Group Chat state
  const [newGroupMsg, setNewGroupMsg] = useState<string>('');
  const [groupChatLoading, setGroupChatLoading] = useState<boolean>(false);

  // Private Chats state
  const [privateChats, setPrivateChats] = useState<PrivateMessage[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<User | null>(null);
  const [newPrivateMsg, setNewPrivateMsg] = useState<string>('');
  const [privateChatLoading, setPrivateChatLoading] = useState<boolean>(false);

  const [subjDetailTab, setSubjDetailTab] = useState<'materials' | 'students' | 'chat'>('materials');

  const groupChatBottomRef = useRef<HTMLDivElement>(null);
  const privateChatBottomRef = useRef<HTMLDivElement>(null);

  // Fetch subjects, private message history, and users list
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const subjs = await api.getSubjects();
        setSubjects(subjs);
        if (subjs.length > 0) {
          setSelectedSubject(subjs[0]);
        }

        const registered = await api.getStudents();
        setAllRegisteredStudents(registered);

        if (activeTab === 'private-messages') {
          const list = await api.getUsers();
          setAllUsers(list.filter(u => u.id !== user.id));

          const pmHistory = await api.getPrivateMessages();
          setPrivateChats(pmHistory);
        }
      } catch (err) {
        console.error('Professor initial load failed', err);
      }
    };
    fetchInitialData();
  }, [activeTab, user.id]);

  // Load subject specific data (Documents, Enrolled Students, Group Messages)
  useEffect(() => {
    if (!selectedSubject) return;

    const fetchSubjectDetails = async () => {
      try {
        const docs = await api.getDocuments(selectedSubject.id);
        setDocuments(docs);

        const usersList = await api.getUsers();
        // filter enrolled
        const enrolled = usersList.filter(u => 
          u.role === 'student' && selectedSubject.studentIds?.includes(u.id)
        );
        setEnrolledStudents(enrolled);

        const msgs = await api.getGroupMessages(selectedSubject.id);
        setChatMessages(msgs);
      } catch (err) {
        console.error('Failed to load subject materials', err);
      }
    };

    fetchSubjectDetails();

    // Group chat updates polling
    const interval = setInterval(async () => {
      try {
        const msgs = await api.getGroupMessages(selectedSubject.id);
        setChatMessages(msgs);
      } catch (e) {
        // Silent
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [selectedSubject]);

  // Private messages history updates polling
  useEffect(() => {
    if (activeTab !== 'private-messages') return;

    const interval = setInterval(async () => {
      try {
        const pmHistory = await api.getPrivateMessages();
        setPrivateChats(pmHistory);
      } catch (e) {
        // Silent
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [activeTab]);

  // Scroll chats to bottom
  useEffect(() => {
    groupChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, subjDetailTab]);

  useEffect(() => {
    privateChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [privateChats, selectedRecipient]);

  // Mark private messages as read when opening conversation
  useEffect(() => {
    if (!selectedRecipient || activeTab !== 'private-messages') return;
    api.markPrivateMessagesAsRead(selectedRecipient.id).catch(console.error);
  }, [selectedRecipient, privateChats, activeTab]);

  // --- Handlers ---

  // Handle Drag & Drop / Click Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setUploadFile(files[0]);
      setUploadError(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject || !uploadFile) return;

    // FR-41 check maximum file size: 50MB
    if (uploadFile.size > 50 * 1024 * 1024) {
      setUploadError('File exceeds maximum size limit of 50MB.');
      return;
    }

    setUploadProgress('Compressing and uploading file...');
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64String = (reader.result as string).split(',')[1];
      try {
        const res = await api.uploadDocument(
          selectedSubject.id,
          uploadFile.name,
          uploadFile.type,
          base64String
        );
        setDocuments(prev => [res, ...prev]);
        setUploadFile(null);
        setUploadProgress(null);
        
        // Trigger alert of background Gemini OCR activation
        alert(`"${uploadFile.name}" saved. Google Gemini API is extracting structured contents in the background.`);
      } catch (err: any) {
        setUploadError(err.message || 'File upload failed.');
        setUploadProgress(null);
      }
    };
    reader.readAsDataURL(uploadFile);
  };

  // Student Enrollment Management
  const handleEnrollStudent = async (studentId: string) => {
    if (!selectedSubject) return;
    try {
      await api.enrollStudent(selectedSubject.id, studentId, 'add');
      
      // Update local state
      const newlyEnrolled = allRegisteredStudents.find(s => s.id === studentId);
      if (newlyEnrolled) {
        setEnrolledStudents(prev => [...prev, newlyEnrolled]);
        selectedSubject.studentIds = [...(selectedSubject.studentIds || []), studentId];
      }
      setShowAddStudentModal(false);
    } catch (err: any) {
      alert(err.message || 'Failed to enroll student.');
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    if (!selectedSubject) return;
    if (!confirm('Are you sure you want to remove this student from your class?')) return;
    try {
      await api.enrollStudent(selectedSubject.id, studentId, 'remove');
      
      // Update local state
      setEnrolledStudents(prev => prev.filter(s => s.id !== studentId));
      selectedSubject.studentIds = (selectedSubject.studentIds || []).filter(id => id !== studentId);
    } catch (err: any) {
      alert(err.message || 'Failed to remove student.');
    }
  };

  // Group Chat Moderation (Soft deletion)
  const handleDeleteGroupMessage = async (messageId: string) => {
    if (!confirm('Are you sure you want to delete this message?')) return;
    try {
      await api.deleteGroupMessage(messageId);
      setChatMessages(prev => 
        prev.map(m => m.id === messageId ? { ...m, isDeleted: true } : m)
      );
    } catch (err: any) {
      alert(err.message || 'Deletion failed.');
    }
  };

  const handleSendGroupMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject || !newGroupMsg.trim()) return;

    try {
      const res = await api.sendGroupMessage(selectedSubject.id, newGroupMsg);
      setChatMessages(prev => [...prev, res]);
      setNewGroupMsg('');
    } catch (err: any) {
      console.error('Failed to post message', err);
    }
  };

  // Private Messages Handlers
  const handleSendPrivateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipient || !newPrivateMsg.trim()) return;

    try {
      const res = await api.sendPrivateMessage(selectedRecipient.id, newPrivateMsg);
      setPrivateChats(prev => [...prev, res]);
      setNewPrivateMsg('');
    } catch (err: any) {
      console.error('Failed to send private message', err);
    }
  };

  // Filter out students not enrolled
  const nonEnrolledStudents = allRegisteredStudents.filter(
    s => s.isActive && !(selectedSubject?.studentIds || []).includes(s.id) &&
    s.fullName.toLowerCase().includes(studentSearchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full overflow-hidden text-neutral-300 font-sans bg-neutral-950" id="professor-panel">
      
      {activeTab === 'subjects' ? (
        /* SUBJECTS SECTION */
        <>
          {/* Header */}
          <div className="bg-neutral-900 border-b-2 border-neutral-800 p-6 flex flex-col gap-4 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
                  <span className="text-outline mr-2">PROFESSOR</span>
                  <span className="text-indigo-400">FACULTY CORE</span>
                </h1>
                <p className="text-neutral-400 text-xs font-mono mt-1">// MANAGE DOCUMENTS, CLASS REGISTER DIRECTORIES, AND DISCUSSION FORUMS</p>
              </div>
 
              {selectedSubject && (
                <div className="flex gap-2 bg-neutral-950 p-2 border-2 border-neutral-800 text-[10px] font-bold uppercase tracking-wider font-mono" id="subj-tab-header">
                  <button
                    onClick={() => setSubjDetailTab('materials')}
                    className={`px-3 py-1.5 border-2 transition-all cursor-pointer ${
                      subjDetailTab === 'materials' 
                        ? 'bg-indigo-500 border-black text-black font-black shadow-flat-sm' 
                        : 'border-transparent text-neutral-400 hover:text-white'
                    }`}
                  >
                    Course Materials
                  </button>
                  <button
                    onClick={() => setSubjDetailTab('students')}
                    className={`px-3 py-1.5 border-2 transition-all cursor-pointer ${
                      subjDetailTab === 'students' 
                        ? 'bg-indigo-500 border-black text-black font-black shadow-flat-sm' 
                        : 'border-transparent text-neutral-400 hover:text-white'
                    }`}
                  >
                    Class Register ({enrolledStudents.length})
                  </button>
                  <button
                    onClick={() => setSubjDetailTab('chat')}
                    className={`px-3 py-1.5 border-2 transition-all cursor-pointer ${
                      subjDetailTab === 'chat' 
                        ? 'bg-indigo-500 border-black text-black font-black shadow-flat-sm' 
                        : 'border-transparent text-neutral-400 hover:text-white'
                    }`}
                  >
                    Group Discussion
                  </button>
                </div>
              )}
            </div>
 
            {/* Subject tabs selectors */}
            <div className="flex gap-2.5 overflow-x-auto pb-1" id="subject-tab-selector">
              {subjects.length === 0 ? (
                <div className="text-neutral-500 text-xs italic font-mono">// You have not been assigned to teach any subjects. Contact administration.</div>
              ) : (
                subjects.map(subj => (
                  <button
                    key={subj.id}
                    onClick={() => setSelectedSubject(subj)}
                    className={`px-4 py-2 text-xs font-black uppercase tracking-wider cursor-pointer border-2 transition-all ${
                      selectedSubject?.id === subj.id
                        ? 'bg-indigo-500 border-black text-black shadow-flat-sm'
                        : 'bg-neutral-950 border-neutral-850 text-neutral-400 hover:text-white hover:border-neutral-700'
                    }`}
                  >
                    {subj.name}
                  </button>
                ))
              )}
            </div>
          </div>
 
          {/* Subtab main content container */}
          {selectedSubject && (
            <div className="flex-1 overflow-hidden flex bg-neutral-950">
              
              {subjDetailTab === 'materials' && (
                /* MATERIALS TAB */
                <div className="flex-1 flex overflow-hidden">
                  
                  {/* List of documents */}
                  <div className="flex-1 p-6 overflow-y-auto bg-neutral-950">
                    <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono mb-4 flex items-center gap-1.5">
                      <FolderOpen className="text-indigo-400 w-4 h-4" />
                      // PUBLISHED LECTURE SLIDES & NOTES
                    </h3>
                    {documents.length === 0 ? (
                      <div className="bg-neutral-900 border-2 border-neutral-800 p-8 text-center text-neutral-500 shadow-flat-sm">
                        <FileText className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
                        <p className="text-xs font-black uppercase tracking-widest text-white">// NO COURSE NOTES UPLOADED</p>
                        <p className="text-[10px] mt-1 text-neutral-500 font-mono">Use the right side panel to publish study notes or diagrams.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5" id="professor-materials-grid">
                        {documents.map(doc => (
                          <div 
                            key={doc.id}
                            className="bg-neutral-900 border-2 border-neutral-800 p-5 flex flex-col justify-between group relative overflow-hidden shadow-flat-sm hover:shadow-flat-md"
                          >
                            <div>
                              <div className="flex items-center justify-between mb-3">
                                <span className="text-[9px] font-mono font-black bg-neutral-950 text-indigo-400 border-2 border-neutral-800 uppercase px-2 py-0.5">
                                  {doc.fileType.split('/')[1] || 'PDF'}
                                </span>
                                <span className="text-[9px] text-neutral-500 font-mono uppercase font-bold">
                                  {new Date(doc.uploadedAt).toLocaleDateString()}
                                </span>
                              </div>
                              <h4 className="text-white font-display font-black text-base truncate" title={doc.fileName}>
                                {doc.fileName}
                              </h4>
                              
                              <div className="mt-3 flex items-center gap-1.5">
                                {doc.processingStatus === 'pending' ? (
                                  <span className="inline-flex items-center gap-1 text-[9px] text-amber-400 font-bold bg-amber-400/5 px-2 py-0.5 border border-amber-400/20 font-mono uppercase">
                                    <Clock className="w-3 h-3 animate-spin" />
                                    OCR IN PROGRESS...
                                  </span>
                                ) : doc.processingStatus === 'done' ? (
                                  <span className="inline-flex items-center gap-1 text-[9px] text-lime-400 font-bold bg-lime-400/5 px-2 py-0.5 border border-lime-400/20 font-mono uppercase">
                                    <FileCheck2 className="w-3 h-3" />
                                    AI OCR EXTRACTION COMPLETE
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[9px] text-rose-400 font-bold bg-rose-400/5 px-2 py-0.5 border border-rose-400/20 font-mono uppercase">
                                    <AlertCircle className="w-3 h-3" />
                                    OCR SYSTEM FAILED
                                  </span>
                                )}
                              </div>
                            </div>
 
                            <div className="mt-5 flex gap-2">
                              <button 
                                onClick={() => onOpenDocumentChat(doc)}
                                className="flex-1 bg-indigo-500 hover:bg-indigo-400 text-black font-black py-2.5 px-3 text-xs flex items-center justify-center gap-1.5 transition-all border-2 border-black shadow-flat-sm active:translate-x-[1px] active:translate-y-[1px] cursor-pointer uppercase tracking-wider"
                                id={`prof-btn-chat-doc-${doc.id}`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                Study AI Chat
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
 
                  {/* Right Column: Upload Document Zone (FR-22) */}
                  <div className="w-80 border-l-2 border-neutral-800 bg-neutral-900 flex flex-col p-6 shrink-0 overflow-y-auto">
                    <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono mb-4 flex items-center gap-1.5">
                      <Upload className="text-indigo-400 w-4 h-4" />
                      // PUBLISH STUDY FILE
                    </h3>
                    <form onSubmit={handleUploadSubmit} className="space-y-4" id="materials-upload-form">
                      {/* Drag & Drop Manual Selection Area */}
                      <div className="border-2 border-dashed border-neutral-800 hover:border-indigo-500 p-6 text-center bg-neutral-950/45 cursor-pointer transition-all relative">
                        <input 
                          type="file"
                          onChange={handleFileChange}
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          id="file-upload-raw-input"
                        />
                        <Upload className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
                        <span className="block text-xs font-black text-white uppercase tracking-wider">Select Document File</span>
                        <span className="block text-[10px] text-neutral-500 mt-1 uppercase font-mono">PDF, PNG, JPG, WEBP, TXT up to 50MB</span>
                      </div>
 
                      {uploadFile && (
                        <div className="bg-neutral-950 p-3 border-2 border-neutral-800 flex items-center justify-between">
                          <div className="min-w-0">
                            <span className="text-xs font-black text-white block truncate uppercase font-mono">{uploadFile.name}</span>
                            <span className="text-[9px] text-neutral-500 font-mono">{(uploadFile.size / 1024 / 1024).toFixed(2)} MB</span>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => setUploadFile(null)}
                            className="p-1 text-neutral-400 hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
 
                      {uploadProgress && (
                        <div className="text-[10px] text-indigo-400 flex items-center gap-1 font-mono font-bold uppercase" id="upload-progress-text">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          COMPRESSING & SENDING...
                        </div>
                      )}
 
                      {uploadError && (
                        <div className="bg-rose-500/10 border-2 border-rose-550 p-3 text-rose-400 text-[10px] flex items-center gap-1.5 font-mono uppercase" id="upload-error-text">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          {uploadError}
                        </div>
                      )}
 
                      <button
                        type="submit"
                        disabled={!uploadFile || !!uploadProgress}
                        className="w-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-30 text-black font-black py-2.5 px-4 text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-black shadow-flat-sm active:translate-x-[1px] active:translate-y-[1px] uppercase tracking-wider"
                        id="file-upload-submit-btn"
                      >
                        Publish Material
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
 
                </div>
              )}
 
              {subjDetailTab === 'students' && (
                /* STUDENTS TAB */
                <div className="flex-1 p-6 overflow-y-auto bg-neutral-950">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono flex items-center gap-1.5">
                        <Users className="text-indigo-400 w-4 h-4" />
                        // STUDENT ENROLLED DIRECTORY
                      </h3>
                      <p className="text-neutral-500 text-[10px] mt-1 font-mono">// UNMASKED CALCULUS CLASSROOM REGISTRY LOGS</p>
                    </div>
 
                    <button
                      onClick={() => { setShowAddStudentModal(true); setStudentSearchQuery(''); }}
                      className="bg-indigo-500 hover:bg-indigo-400 text-black font-black text-xs py-2 px-4 flex items-center gap-1.5 cursor-pointer border-2 border-black shadow-flat-sm transition-all uppercase tracking-wider"
                      id="prof-add-student-trigger"
                    >
                      <UserPlus className="w-4 h-4" />
                      Enroll Student
                    </button>
                  </div>
 
                  {enrolledStudents.length === 0 ? (
                    <div className="bg-neutral-900 border-2 border-neutral-800 p-8 text-center text-neutral-500 shadow-flat-sm">
                      <Users className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
                      <p className="text-xs font-black uppercase tracking-widest text-white">// NO STUDENTS ENROLLED</p>
                      <p className="text-[10px] mt-1 text-neutral-500 font-mono">Enroll students in this Calculus class to allow them view files and ask questions.</p>
                    </div>
                  ) : (
                    <div className="bg-neutral-900 border-2 border-neutral-800 overflow-hidden shadow-flat-sm" id="students-directory-table">
                      <table className="w-full text-left border-collapse text-xs font-mono">
                        <thead>
                          <tr className="bg-black border-b-2 border-neutral-800 text-neutral-400 font-black uppercase tracking-wider text-[10px]">
                            <th className="p-4">// Student Profile Name</th>
                            <th className="p-4">Email Address</th>
                            <th className="p-4">Roll Number</th>
                            <th className="p-4">Gender</th>
                            <th className="p-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y-2 divide-neutral-800 text-neutral-300">
                          {enrolledStudents.map(student => (
                            <tr key={student.id} className="hover:bg-neutral-950/50 transition-all">
                              <td className="p-4 font-black text-white">{student.fullName}</td>
                              <td className="p-4">{student.email}</td>
                              <td className="p-4 font-bold text-indigo-400">{student.rollNumber || 'STU-UNKNOWN'}</td>
                              <td className="p-4 uppercase">{student.gender || 'Prefer not to say'}</td>
                              <td className="p-4 text-right">
                                <button
                                  onClick={() => handleRemoveStudent(student.id)}
                                  className="text-rose-500 hover:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 p-2 border border-rose-500/20 transition-all cursor-pointer"
                                  title="Unenroll student"
                                  id={`btn-unenroll-student-${student.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
 
              {subjDetailTab === 'chat' && (
                /* GROUP CHAT PANEL WITH MODERATION (FR-27) */
                <div className="flex-1 flex overflow-hidden bg-neutral-950">
                  <div className="flex-1 flex flex-col overflow-hidden">
                    
                    {/* Chat scroller */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-4" id="prof-class-chat-scroller">
                      {chatMessages.length === 0 ? (
                        <div className="text-neutral-500 text-xs text-center py-10 font-mono">// No bulletin feed announcements posted yet.</div>
                      ) : (
                        chatMessages.map(msg => (
                          <div key={msg.id} className="flex flex-col max-w-2xl">
                            <div className="flex items-baseline justify-between mb-1">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-[10px] font-black uppercase tracking-wider ${
                                  msg.senderRole === 'professor' ? 'text-indigo-400' : 'text-neutral-400'
                                }`}>
                                  {msg.senderName}
                                </span>
                                {msg.senderRole === 'student' && (
                                  <span className="text-[8px] uppercase tracking-wider font-bold text-neutral-500 bg-neutral-900 border border-neutral-850 px-1.5 py-0.2">
                                    STUDENT
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[8px] text-neutral-500 font-mono">
                                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {!msg.isDeleted && (
                                  <button
                                    onClick={() => handleDeleteGroupMessage(msg.id)}
                                    className="text-neutral-600 hover:text-rose-400 transition-all p-1"
                                    title="Delete Message"
                                    id={`btn-delete-msg-${msg.id}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
 
                            <div className={`p-3 text-xs font-sans border-2 ${
                              msg.isDeleted 
                                ? 'bg-neutral-950/40 border-neutral-800 text-neutral-600 italic' 
                                : 'bg-neutral-950 border-neutral-800 text-neutral-200'
                            }`}>
                              {msg.isDeleted ? 'This broadcast message was deleted by a faculty moderator.' : msg.content}
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={groupChatBottomRef} />
                    </div>
 
                    {/* Chat posting form */}
                    <form onSubmit={handleSendGroupMessage} className="p-4 border-t-2 border-neutral-800 bg-neutral-950 shrink-0" id="prof-class-chat-form">
                      <div className="relative flex items-center">
                        <input 
                          type="text"
                          value={newGroupMsg}
                          onChange={(e) => setNewGroupMsg(e.target.value)}
                          placeholder="Broadcast an announcement or class update..."
                          className="w-full bg-neutral-900 border-2 border-neutral-800 focus:border-indigo-400 text-white text-xs py-3 pl-4 pr-10 outline-none transition-all placeholder:text-neutral-750 font-mono"
                          required
                          id="prof-class-chat-input"
                        />
                        <button 
                          type="submit"
                          disabled={!newGroupMsg.trim()}
                          className="absolute right-1.5 p-1.5 bg-indigo-500 hover:bg-indigo-400 text-black border-2 border-black transition-all disabled:opacity-30 cursor-pointer"
                          id="prof-class-chat-submit-btn"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
 
            </div>
          )}
        </>
      ) : (
        /* PRIVATE CHATS SECTION (FR-28) */
        <div className="flex-1 flex overflow-hidden">
          {/* User selector list left */}
          <div className="w-72 border-r-2 border-neutral-800 bg-neutral-900 flex flex-col overflow-hidden shrink-0">
            <div className="p-4 border-b-2 border-neutral-800 bg-black">
              <span className="text-xs font-black text-white uppercase tracking-wider font-mono">// DIRECTORY CHAT LIST</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {allUsers.length === 0 ? (
                <div className="text-neutral-500 text-xs p-4 italic font-mono">// No registered operators.</div>
              ) : (
                allUsers.map(target => {
                  const unreadCount = privateChats.filter(
                    pm => pm.senderId === target.id && pm.recipientId === user.id && !pm.isRead
                  ).length;
 
                  return (
                    <button
                      key={target.id}
                      onClick={() => setSelectedRecipient(target)}
                      className={`w-full flex items-center gap-3 p-3 transition-all cursor-pointer border-2 ${
                        selectedRecipient?.id === target.id
                          ? 'bg-indigo-500 text-black border-black shadow-flat-sm'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-950 border-transparent bg-neutral-950/40 hover:border-neutral-800'
                      }`}
                    >
                      <div className={`w-8 h-8 border-2 flex items-center justify-center font-black text-xs uppercase shrink-0 ${
                        selectedRecipient?.id === target.id 
                          ? 'bg-black text-indigo-400 border-black' 
                          : 'bg-neutral-900 text-indigo-400 border-neutral-800'
                      }`}>
                        {target.fullName.substring(0, 2)}
                      </div>
                      <div className="min-w-0 text-left flex-1">
                        <span className="text-xs font-black block truncate leading-tight">{target.fullName}</span>
                        <span className={`text-[9px] uppercase tracking-wider font-mono font-bold block mt-1 ${selectedRecipient?.id === target.id ? 'text-black' : 'text-neutral-500'}`}>
                          {target.role}
                        </span>
                      </div>
                      {unreadCount > 0 && (
                        <span className="w-5 h-5 bg-lime-400 text-black font-mono text-[9px] flex items-center justify-center font-black border border-black shadow-flat-sm">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
 
          {/* Active messaging stream right */}
          <div className="flex-1 flex flex-col overflow-hidden bg-neutral-950">
            {selectedRecipient ? (
              <>
                {/* Conversation Header */}
                <div className="h-12 border-b-2 border-neutral-800 px-6 flex items-center justify-between bg-black shrink-0">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black text-white uppercase tracking-wider font-mono">
                      Direct Communication Channel : {selectedRecipient.fullName}
                    </span>
                  </div>
                </div>
 
                {/* Messages scroller */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4 font-mono" id="private-chat-scroller">
                  {privateChats.filter(
                    pm => (pm.senderId === user.id && pm.recipientId === selectedRecipient.id) ||
                          (pm.senderId === selectedRecipient.id && pm.recipientId === user.id)
                  ).length === 0 ? (
                    <div className="text-neutral-500 text-xs text-center py-10 italic font-mono">// No direct messages posted. Compose a request.</div>
                  ) : (
                    privateChats
                      .filter(
                        pm => (pm.senderId === user.id && pm.recipientId === selectedRecipient.id) ||
                              (pm.senderId === selectedRecipient.id && pm.recipientId === user.id)
                      )
                      .map(pm => {
                        const isSelf = pm.senderId === user.id;
                        return (
                          <div 
                            key={pm.id}
                            className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className={`p-3 border-2 text-xs max-w-[70%] font-mono ${
                              isSelf 
                                ? 'bg-indigo-500/10 border-indigo-500 text-white' 
                                : 'bg-neutral-900 border-neutral-800 text-neutral-300'
                            }`}>
                              <div className="whitespace-pre-wrap">{pm.content}</div>
                              <span className="block text-[8px] text-neutral-500 mt-1.5 text-right font-mono font-bold">
                                {new Date(pm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        );
                      })
                  )}
                  <div ref={privateChatBottomRef} />
                </div>
 
                {/* Direct text composer */}
                <form onSubmit={handleSendPrivateMessage} className="p-4 border-t-2 border-neutral-800 bg-neutral-950 shrink-0" id="private-chat-form">
                  <div className="relative flex items-center">
                    <input 
                      type="text"
                      value={newPrivateMsg}
                      onChange={(e) => setNewPrivateMsg(e.target.value)}
                      placeholder={`Send a direct private message to ${selectedRecipient.fullName}...`}
                      className="w-full bg-neutral-900 border-2 border-neutral-800 focus:border-indigo-400 text-white text-xs py-3 pl-4 pr-10 outline-none transition-all placeholder:text-neutral-700 font-mono"
                      required
                      id="private-chat-input"
                    />
                    <button 
                      type="submit"
                      disabled={!newPrivateMsg.trim()}
                      className="absolute right-1.5 p-1.5 bg-indigo-500 hover:bg-indigo-400 text-black border-2 border-black transition-all disabled:opacity-30 cursor-pointer"
                      id="private-chat-submit-btn"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-neutral-500 p-6 font-mono bg-neutral-950">
                <MessageSquare className="w-12 h-12 text-neutral-700 mb-3 animate-pulse" />
                <h5 className="text-white font-black uppercase text-sm tracking-wider">// COMMUNICATE WITH OPERATORS</h5>
                <p className="text-[10px] mt-1 max-w-xs text-center uppercase leading-relaxed text-neutral-600">
                  Select a student, professor, or admin from the left directory logs to initiate a dedicated private peer-to-peer session.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
 
      {/* Add Student enrollment modal */}
      {showAddStudentModal && selectedSubject && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50" id="enrollment-modal">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-neutral-900 border-2 border-neutral-800 p-6 flex flex-col max-h-[80vh] shadow-flat-lg"
          >
            <div className="flex justify-between items-center mb-4 border-b-2 border-neutral-800 pb-3">
              <h3 className="text-base font-display font-black text-white uppercase tracking-tight flex items-center gap-1.5">
                <UserPlus className="text-indigo-400 w-5 h-5" />
                Enroll Student to {selectedSubject.name}
              </h3>
              <button 
                onClick={() => setShowAddStudentModal(false)}
                className="p-1 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
 
            {/* Search Input */}
            <input 
              type="text"
              value={studentSearchQuery}
              onChange={(e) => setStudentSearchQuery(e.target.value)}
              placeholder="Search by student operator name..."
              className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-indigo-400 text-white text-xs py-2.5 px-4 outline-none transition-all placeholder:text-neutral-700 font-mono mb-4"
              id="enrollment-student-search"
            />
 
            {/* Students List */}
            <div className="flex-1 overflow-y-auto space-y-2 p-1" id="non-enrolled-students-list">
              {nonEnrolledStudents.length === 0 ? (
                <div className="text-neutral-500 text-xs italic py-6 text-center font-mono">// No matching unregistered students found.</div>
              ) : (
                nonEnrolledStudents.map(student => (
                  <div 
                    key={student.id}
                    className="bg-neutral-950 p-3 border-2 border-neutral-800 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-black text-white block uppercase leading-none mb-1">{student.fullName}</span>
                      <span className="text-[9px] font-mono text-neutral-500">{student.rollNumber || 'NO ROLL NUMBER'}</span>
                    </div>
                    <button
                      onClick={() => handleEnrollStudent(student.id)}
                      className="bg-indigo-500 hover:bg-indigo-400 text-black font-black text-[10px] py-1.5 px-3 border-2 border-black shadow-flat-sm cursor-pointer transition-all uppercase tracking-wider"
                      id={`enroll-btn-student-${student.id}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Enroll Student
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
