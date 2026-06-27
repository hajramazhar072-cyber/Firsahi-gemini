/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, Subject, Document, GroupMessage, PrivateMessage } from '../types';
import { api } from '../lib/api';
import { 
  ShieldAlert, 
  Trash2, 
  Plus, 
  Users, 
  BookOpen, 
  Settings, 
  Layers, 
  GraduationCap, 
  Send,
  UserCheck2,
  UserX2,
  ToggleLeft,
  X,
  MessageSquare,
  AlertCircle,
  Clock,
  Compass,
  FileCheck2,
  FolderPlus,
  Lock,
  UserPlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AdminDashboardProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function AdminDashboard({ user, activeTab, setActiveTab }: AdminDashboardProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  
  // Creation States
  const [showCreateSubj, setShowCreateSubj] = useState<boolean>(false);
  const [newSubjName, setNewSubjName] = useState<string>('');
  
  const [showCreateProf, setShowCreateProf] = useState<boolean>(false);
  const [profName, setProfName] = useState<string>('');
  const [profEmail, setProfEmail] = useState<string>('');
  const [profPassword, setProfPassword] = useState<string>('');
  const [profGender, setProfGender] = useState<'Male' | 'Female' | 'Prefer not to say'>('Prefer not to say');

  // Assignment states
  const [showAssignProfModal, setShowAssignProfModal] = useState<Subject | null>(null);
  const [selectedProfId, setSelectedProfId] = useState<string>('');

  // Oversight state
  const [oversightSubject, setOversightSubject] = useState<Subject | null>(null);
  const [oversightMessages, setOversightMessages] = useState<GroupMessage[]>([]);
  const [oversightLoading, setOversightLoading] = useState<boolean>(false);

  // Private Chats state
  const [privateChats, setPrivateChats] = useState<PrivateMessage[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<User | null>(null);
  const [newPrivateMsg, setNewPrivateMsg] = useState<string>('');
  const [chatScrollerRef, setChatScrollerRef] = useState<HTMLDivElement | null>(null);

  const privateChatBottomRef = useRef<HTMLDivElement>(null);

  // Load Admin System Stats & Entities
  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const subjs = await api.getSubjects();
        setSubjects(subjs);

        const usersList = await api.getUsers();
        setAllUsers(usersList);

        const docs = await api.getDocuments();
        setDocuments(docs);

        if (activeTab === 'private-messages') {
          const pmHistory = await api.getPrivateMessages();
          setPrivateChats(pmHistory);
        }
      } catch (err) {
        console.error('Failed to load admin data', err);
      }
    };

    fetchAdminData();
  }, [activeTab]);

  // Load platform oversight chat messages
  useEffect(() => {
    if (!oversightSubject) return;

    const fetchOversightMessages = async () => {
      setOversightLoading(true);
      try {
        const msgs = await api.getGroupMessages(oversightSubject.id);
        setOversightMessages(msgs);
      } catch (err) {
        console.error('Oversight chat fetch failed', err);
      } finally {
        setOversightLoading(false);
      }
    };
    fetchOversightMessages();

    // Group chat updates polling
    const interval = setInterval(async () => {
      try {
        const msgs = await api.getGroupMessages(oversightSubject.id);
        setOversightMessages(msgs);
      } catch (e) {
        // Silent
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [oversightSubject]);

  // Direct private chats updates polling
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

  // Scroll direct chats to bottom
  useEffect(() => {
    privateChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [privateChats, selectedRecipient]);

  // Mark private messages as read
  useEffect(() => {
    if (!selectedRecipient || activeTab !== 'private-messages') return;
    api.markPrivateMessagesAsRead(selectedRecipient.id).catch(console.error);
  }, [selectedRecipient, privateChats, activeTab]);

  // --- Handlers ---

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;

    try {
      const res = await api.createSubject(newSubjName);
      setSubjects(prev => [...prev, res]);
      setNewSubjName('');
      setShowCreateSubj(false);
    } catch (err: any) {
      alert(err.message || 'Failed to create subject.');
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (!confirm('Are you sure you want to permanently delete this subject and all associated materials/chats? This is irreversible.')) return;
    try {
      await api.deleteSubject(subjectId);
      setSubjects(prev => prev.filter(s => s.id !== subjectId));
      if (oversightSubject?.id === subjectId) {
        setOversightSubject(null);
      }
    } catch (err: any) {
      alert(err.message || 'Deletion failed.');
    }
  };

  const handleCreateProfessor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profName || !profEmail || !profPassword) return;

    try {
      const res = await api.createProfessor({
        fullName: profName,
        email: profEmail,
        password: profPassword,
        gender: profGender
      });
      setAllUsers(prev => [...prev, res]);
      setProfName('');
      setProfEmail('');
      setProfPassword('');
      setShowCreateProf(false);
      alert(`Professor account for "${profName}" created successfully!`);
    } catch (err: any) {
      alert(err.message || 'Failed to create professor account.');
    }
  };

  const handleAssignProfessorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAssignProfModal || !selectedProfId) return;

    try {
      await api.assignProfessor(showAssignProfModal.id, selectedProfId, 'add');
      
      // Update local state
      setSubjects(prev => 
        prev.map(s => s.id === showAssignProfModal.id 
          ? { ...s, professorIds: [...(s.professorIds || []), selectedProfId] } 
          : s
        )
      );
      setShowAssignProfModal(null);
      setSelectedProfId('');
      alert('Professor assigned to subject successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to assign professor.');
    }
  };

  const handleToggleUserActive = async (targetUser: User) => {
    if (targetUser.id === user.id) {
      alert('You cannot deactivate your own admin account.');
      return;
    }
    const action = targetUser.isActive ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${action} the account for ${targetUser.fullName}?`)) return;

    try {
      const res = await api.toggleUserActive(targetUser.id);
      setAllUsers(prev => prev.map(u => u.id === targetUser.id ? res : u));
    } catch (err: any) {
      alert(err.message || 'Operation failed.');
    }
  };

  const handleDeleteGroupMessage = async (messageId: string) => {
    if (!confirm('Are you sure you want to delete this message?')) return;
    try {
      await api.deleteGroupMessage(messageId);
      setOversightMessages(prev => 
        prev.map(m => m.id === messageId ? { ...m, isDeleted: true } : m)
      );
    } catch (err: any) {
      alert(err.message || 'Deletion failed.');
    }
  };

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

  // Stats calculation
  const totalStudents = allUsers.filter(u => u.role === 'student').length;
  const totalProfessors = allUsers.filter(u => u.role === 'professor').length;
  const activeStudents = allUsers.filter(u => u.role === 'student' && u.isActive).length;

  return (
    <div className="flex flex-col h-full overflow-hidden text-neutral-300 font-sans bg-neutral-950" id="admin-panel">
      
      {activeTab === 'admin-dashboard' && (
        /* CONSOLE DASHBOARD VIEW */
        <div className="flex-1 p-8 overflow-y-auto bg-neutral-950" id="admin-dashboard-console">
          <div className="mb-8">
            <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
              <span className="text-outline mr-2">ADMIN</span>
              <span className="text-rose-500">CONTROL CONSOLE</span>
            </h1>
            <p className="text-neutral-400 text-xs mt-1 font-mono">// PLATFORM CONFIGURATION AND AUDIT METRICS LOGS</p>
          </div>
 
          {/* Metrics Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" id="admin-stats-grid">
            <div className="bg-neutral-900 border-2 border-neutral-800 p-6 relative overflow-hidden shadow-flat-sm">
              <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest block">// ENROLLED STUDENTS</span>
              <span className="text-4xl font-display font-black text-white block mt-2">{totalStudents}</span>
              <span className="text-[10px] text-lime-400 mt-2 block font-mono font-bold uppercase">{activeStudents} OPERATORS ACTIVE</span>
            </div>
 
            <div className="bg-neutral-900 border-2 border-neutral-800 p-6 relative overflow-hidden shadow-flat-sm">
              <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest block">// ACADEMIC FACULTY</span>
              <span className="text-4xl font-display font-black text-white block mt-2">{totalProfessors}</span>
              <span className="text-[10px] text-indigo-400 mt-2 block font-mono font-bold uppercase">PROFESSORS ASSIGNED</span>
            </div>
 
            <div className="bg-neutral-900 border-2 border-neutral-800 p-6 relative overflow-hidden shadow-flat-sm">
              <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest block">// COURSE MODULES</span>
              <span className="text-4xl font-display font-black text-white block mt-2">{subjects.length}</span>
              <span className="text-[10px] text-neutral-550 mt-2 block font-mono uppercase">LIVE SUBJECT COHORTS</span>
            </div>
 
            <div className="bg-neutral-900 border-2 border-neutral-800 p-6 relative overflow-hidden shadow-flat-sm">
              <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest block">// LECTURE SLIDES</span>
              <span className="text-4xl font-display font-black text-white block mt-2">{documents.length}</span>
              <span className="text-[10px] text-rose-500 mt-2 block font-mono font-bold uppercase">OCR EXTRACTIONS TRIGGERED</span>
            </div>
          </div>
 
          {/* Quick-links and platform-wide chat oversight split */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Quick configurations list left */}
            <div className="bg-neutral-900 border-2 border-neutral-800 p-6 flex flex-col gap-4 shadow-flat-sm">
              <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono border-b-2 border-neutral-800 pb-2 flex items-center gap-1">
                <Settings className="w-4 h-4 text-rose-500" />
                // QUICK CONSOLE ACTIONS
              </h3>
              <button
                onClick={() => { setActiveTab('subjects'); setShowCreateSubj(true); }}
                className="w-full bg-rose-500 hover:bg-rose-450 text-black font-black py-3 px-4 text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-black shadow-flat-sm active:translate-x-[1px] active:translate-y-[1px] uppercase tracking-wider"
              >
                <FolderPlus className="w-4 h-4" />
                Configure New Course
              </button>
              <button
                onClick={() => { setActiveTab('user-management'); setShowCreateProf(true); }}
                className="w-full bg-neutral-950 border-2 border-neutral-800 text-rose-500 hover:text-rose-400 py-3 px-4 text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-flat-sm uppercase tracking-wider font-bold"
              >
                <UserPlus className="w-4 h-4" />
                Create Faculty Account
              </button>
            </div>
 
            {/* Platform Wide Message Oversight right */}
            <div className="lg:col-span-2 bg-neutral-900 border-2 border-neutral-800 p-6 flex flex-col h-[350px] shadow-flat-sm">
              <div className="flex justify-between items-center border-b-2 border-neutral-800 pb-3 mb-3">
                <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-rose-500" />
                  // BULLETIN FEED OVERSIGHT
                </h3>
                <select 
                  onChange={(e) => {
                    const found = subjects.find(s => s.id === e.target.value);
                    setOversightSubject(found || null);
                  }}
                  className="bg-neutral-950 border-2 border-neutral-800 text-neutral-300 text-[10px] uppercase font-mono font-bold py-1.5 px-3 outline-none cursor-pointer"
                  id="oversight-subject-select"
                >
                  <option value="">Select subject to audit...</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
 
              {/* Oversight Messages feed area */}
              <div className="flex-1 overflow-y-auto space-y-3 p-1">
                {!oversightSubject ? (
                  <div className="text-neutral-500 text-xs py-12 text-center font-mono uppercase tracking-wider">// SELECT A LIVE SUBJECT COHORT TO AUDIT LOGS.</div>
                ) : oversightLoading ? (
                  <div className="text-neutral-500 text-xs py-10 text-center font-mono uppercase">// RETRIEVING CHAT REGISTERS...</div>
                ) : oversightMessages.length === 0 ? (
                  <div className="text-neutral-500 text-xs py-10 text-center italic font-mono">// No discussion logs found in this module.</div>
                ) : (
                  oversightMessages.map(msg => (
                    <div key={msg.id} className="bg-neutral-950 border-2 border-neutral-800 p-4 flex justify-between items-start font-mono">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-black text-rose-500 uppercase">{msg.senderName}</span>
                          <span className="text-[8px] text-neutral-600 font-bold">
                            {new Date(msg.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className={`text-xs ${msg.isDeleted ? 'text-neutral-600 italic' : 'text-neutral-300'}`}>
                          {msg.isDeleted ? '[THIS LOG WAS DELETED BY PLATFORM AUDITOR]' : msg.content}
                        </p>
                      </div>
                      {!msg.isDeleted && (
                        <button
                          onClick={() => handleDeleteGroupMessage(msg.id)}
                          className="text-rose-500 hover:text-rose-400 p-2 border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/10 transition-all cursor-pointer"
                          title="Delete message platform-wide"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
 
          </div>
        </div>
      )}
 
      {activeTab === 'subjects' && (
        /* SUBJECTS SETUP VIEW */
        <div className="flex-1 p-8 overflow-y-auto bg-neutral-950" id="admin-subjects-section">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
                <span className="text-outline mr-2">SETUP</span>
                <span className="text-rose-500">COURSE MODULES</span>
              </h1>
              <p className="text-neutral-400 text-xs font-mono mt-1">// PUBLISH COHORTS, LINK PROFESSORS AND VERIFY DATABASE STATE</p>
            </div>
 
            <button
              onClick={() => setShowCreateSubj(true)}
              className="bg-rose-500 hover:bg-rose-450 text-black font-black text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer border-2 border-black shadow-flat-sm transition-all uppercase tracking-wider"
              id="admin-create-subject-btn"
            >
              <Plus className="w-4 h-4" />
              Create Class Module
            </button>
          </div>
 
          {/* Subjects Table list */}
          {subjects.length === 0 ? (
            <div className="bg-neutral-900 border-2 border-neutral-800 p-8 text-center text-neutral-500 shadow-flat-sm">
              <Layers className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
              <p className="text-xs font-black uppercase tracking-wider text-white">// NO CLASS MODULES DEFINED</p>
              <p className="text-[10px] mt-1 text-neutral-500 font-mono">Publish your first university subject cohort to structure the workspace.</p>
            </div>
          ) : (
            <div className="bg-neutral-900 border-2 border-neutral-800 overflow-hidden shadow-flat-sm">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="bg-black border-b-2 border-neutral-800 text-neutral-400 font-black uppercase tracking-wider text-[10px]">
                    <th className="p-4">// Subject Course Name</th>
                    <th className="p-4">Assigned Professor Profiles</th>
                    <th className="p-4">Student Roll Count</th>
                    <th className="p-4">Created Timestamp</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-neutral-800 text-neutral-300">
                  {subjects.map(subj => {
                    const profNames = allUsers
                      .filter(u => u.role === 'professor' && subj.professorIds?.includes(u.id))
                      .map(u => u.fullName)
                      .join(', ');
 
                    return (
                      <tr key={subj.id} className="hover:bg-neutral-950/50 transition-all">
                        <td className="p-4 font-black text-white text-sm uppercase">{subj.name}</td>
                        <td className="p-4 text-indigo-400 font-black uppercase">{profNames || 'No professor linked'}</td>
                        <td className="p-4 text-lime-400 font-black">{subj.studentIds?.length || 0} ENROLLED</td>
                        <td className="p-4 text-neutral-500 uppercase">{new Date(subj.createdAt).toLocaleDateString()}</td>
                        <td className="p-4 text-right flex justify-end gap-2.5">
                          <button
                            onClick={() => setShowAssignProfModal(subj)}
                            className="bg-indigo-500 hover:bg-indigo-400 text-black text-[10px] font-black py-1.5 px-3 border-2 border-black shadow-flat-sm cursor-pointer transition-all uppercase tracking-wider"
                            id={`btn-assign-prof-${subj.id}`}
                          >
                            Assign Prof
                          </button>
                          <button
                            onClick={() => handleDeleteSubject(subj.id)}
                            className="text-rose-500 hover:text-rose-450 bg-rose-500/10 hover:bg-rose-500/20 p-2 border border-rose-500/20 transition-all cursor-pointer"
                            title="Delete course permanently"
                            id={`btn-delete-subject-${subj.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
 
      {activeTab === 'user-management' && (
        /* USERS SETUP VIEW */
        <div className="flex-1 p-8 overflow-y-auto bg-neutral-950" id="admin-users-section">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
                <span className="text-outline mr-2">USERS</span>
                <span className="text-rose-500">DIRECTORY</span>
              </h1>
              <p className="text-neutral-400 text-xs font-mono mt-1">// CONFIGURE PROFESSOR ROLES, STUDENTS, COHORTS AND STATUS CHECKS</p>
            </div>
 
            <button
              onClick={() => setShowCreateProf(true)}
              className="bg-rose-500 hover:bg-rose-450 text-black font-black text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer border-2 border-black shadow-flat-sm transition-all uppercase tracking-wider"
              id="admin-create-prof-btn"
            >
              <Plus className="w-4 h-4" />
              Create Faculty Profile
            </button>
          </div>
 
          <div className="bg-neutral-900 border-2 border-neutral-800 overflow-hidden shadow-flat-sm">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-black border-b-2 border-neutral-800 text-neutral-400 font-black uppercase tracking-wider text-[10px]">
                  <th className="p-4">// Registered Full Name</th>
                  <th className="p-4">Email Access</th>
                  <th className="p-4">Role Tag</th>
                  <th className="p-4">Credential Roll / Classes</th>
                  <th className="p-4">Operator Status</th>
                  <th className="p-4 text-right">Administrative Action</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-neutral-800 text-neutral-300">
                {allUsers.map(u => (
                  <tr key={u.id} className="hover:bg-neutral-950/50 transition-all">
                    <td className="p-4 font-black text-white text-sm uppercase">{u.fullName}</td>
                    <td className="p-4 font-mono">{u.email}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border-2 ${
                        u.role === 'admin' ? 'bg-rose-500/5 text-rose-400 border-rose-500/20' :
                        u.role === 'professor' ? 'bg-indigo-500/5 text-indigo-400 border-indigo-500/20' :
                        'bg-lime-500/5 text-lime-400 border-lime-500/20'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="p-4 font-mono font-bold text-neutral-400 uppercase">
                      {u.role === 'student' ? (u.rollNumber || 'STU-NONE') : 'CLASSES LINKED'}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1.5 text-[9px] font-black uppercase ${u.isActive ? 'text-lime-400' : 'text-neutral-500'}`}>
                        <span className={`w-1.5 h-1.5 ${u.isActive ? 'bg-lime-400' : 'bg-neutral-500'}`} />
                        {u.isActive ? 'ACTIVE' : 'DEACTIVATED'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleToggleUserActive(u)}
                        disabled={u.id === user.id}
                        className={`inline-flex items-center gap-1.5 text-[10px] font-black py-1.5 px-3 border-2 transition-all cursor-pointer ${
                          u.isActive 
                            ? 'bg-rose-500/5 hover:bg-rose-500/10 border-rose-500/20 text-rose-550' 
                            : 'bg-lime-500/5 hover:bg-lime-500/10 border-lime-500/20 text-lime-400'
                        }`}
                        id={`btn-toggle-user-${u.id}`}
                      >
                        {u.isActive ? <UserX2 className="w-3.5 h-3.5" /> : <UserCheck2 className="w-3.5 h-3.5" />}
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
 
      {activeTab === 'private-messages' && (
        /* PRIVATE CHATS SECTION (DIRECT MESSAGE COMPLIANCE) */
        <div className="flex-1 flex overflow-hidden">
          {/* User selector list left */}
          <div className="w-72 border-r-2 border-neutral-800 bg-neutral-900 flex flex-col overflow-hidden shrink-0">
            <div className="p-4 border-b-2 border-neutral-800 bg-black">
              <span className="text-xs font-black text-white uppercase tracking-wider font-mono">// DIRECTORY CHAT LIST</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {allUsers.filter(u => u.id !== user.id).length === 0 ? (
                <div className="text-neutral-500 text-xs p-4 italic font-mono">// No registered operators.</div>
              ) : (
                allUsers.filter(u => u.id !== user.id).map(target => {
                  const unreadCount = privateChats.filter(
                    pm => pm.senderId === target.id && pm.recipientId === user.id && !pm.isRead
                  ).length;
 
                  return (
                    <button
                      key={target.id}
                      onClick={() => setSelectedRecipient(target)}
                      className={`w-full flex items-center gap-3 p-3 transition-all cursor-pointer border-2 ${
                        selectedRecipient?.id === target.id
                          ? 'bg-rose-500 text-black border-black shadow-flat-sm'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-950 border-transparent bg-neutral-950/40 hover:border-neutral-800'
                      }`}
                    >
                      <div className={`w-8 h-8 border-2 flex items-center justify-center font-black text-xs uppercase shrink-0 ${
                        selectedRecipient?.id === target.id 
                          ? 'bg-black text-rose-550 border-black' 
                          : 'bg-neutral-900 text-rose-500 border-neutral-800'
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
                    <MessageSquare className="w-4 h-4 text-rose-500" />
                    <span className="text-xs font-black text-white uppercase tracking-wider font-mono">
                      Direct Communication Channel : {selectedRecipient.fullName}
                    </span>
                  </div>
                </div>
 
                {/* Messages scroller */}
                <div 
                  ref={(el) => setChatScrollerRef(el)}
                  className="flex-1 overflow-y-auto p-6 space-y-4 font-mono" 
                  id="private-chat-scroller"
                >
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
                                ? 'bg-rose-500/10 border-rose-500 text-white' 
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
                      className="w-full bg-neutral-900 border-2 border-neutral-800 focus:border-rose-500 text-white text-xs py-3 pl-4 pr-10 outline-none transition-all placeholder:text-neutral-700 font-mono"
                      required
                      id="private-chat-input"
                    />
                    <button 
                      type="submit"
                      disabled={!newPrivateMsg.trim()}
                      className="absolute right-1.5 p-1.5 bg-rose-500 hover:bg-rose-450 text-black border-2 border-black transition-all disabled:opacity-30 cursor-pointer"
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
 
      {/* Subject creation modal */}
      {showCreateSubj && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50" id="create-subject-modal">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm bg-neutral-900 border-2 border-neutral-800 p-6 shadow-flat-lg"
          >
            <h3 className="text-lg font-display font-black text-white uppercase tracking-tight mb-4 flex items-center gap-1">
              <FolderPlus className="w-5 h-5 text-rose-500" />
              Create Course Cohort
            </h3>
            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Subject Title Name</label>
                <input 
                  type="text"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  placeholder="e.g. Advanced Calculus, World Literature..."
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white text-xs py-3 px-4 outline-none transition-all placeholder:text-neutral-750 font-mono"
                  required
                  id="new-subject-name-input"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowCreateSubj(false)}
                  className="bg-neutral-950 border-2 border-neutral-800 text-neutral-400 hover:text-white text-xs font-black uppercase py-2 px-4 shadow-flat-sm transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="bg-rose-500 hover:bg-rose-450 text-black text-xs font-black uppercase py-2 px-4 border-2 border-black shadow-flat-sm transition-all"
                >
                  Create Module
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
 
      {/* Assign professor modal */}
      {showAssignProfModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50" id="assign-prof-modal">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm bg-neutral-900 border-2 border-neutral-800 p-6 shadow-flat-lg"
          >
            <h3 className="text-lg font-display font-black text-white uppercase tracking-tight mb-4">Link Prof to {showAssignProfModal.name}</h3>
            <form onSubmit={handleAssignProfessorSubmit} className="space-y-4">
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Select Faculty Operator</label>
                <select
                  value={selectedProfId}
                  onChange={(e) => setSelectedProfId(e.target.value)}
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white py-3 px-4 text-xs font-mono outline-none transition-all cursor-pointer"
                  required
                  id="assign-prof-select"
                >
                  <option value="">Choose a professor...</option>
                  {allUsers
                    .filter(u => u.role === 'professor' && !(showAssignProfModal.professorIds || []).includes(u.id))
                    .map(prof => (
                      <option key={prof.id} value={prof.id}>{prof.fullName.toUpperCase()} ({prof.email})</option>
                    ))
                  }
                </select>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowAssignProfModal(null)}
                  className="bg-neutral-950 border-2 border-neutral-800 text-neutral-400 hover:text-white text-xs font-black uppercase py-2 px-4 shadow-flat-sm transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={!selectedProfId}
                  className="bg-rose-500 hover:bg-rose-450 text-black text-xs font-black uppercase py-2 px-4 border-2 border-black shadow-flat-sm transition-all disabled:opacity-30"
                >
                  Assign Faculty
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
 
      {/* Create professor modal */}
      {showCreateProf && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50" id="create-professor-modal">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm bg-neutral-900 border-2 border-neutral-800 p-6 shadow-flat-lg"
          >
            <h3 className="text-lg font-display font-black text-white uppercase tracking-tight mb-4 flex items-center gap-1.5">
              <UserPlus className="w-5 h-5 text-rose-500" />
              Link Faculty Member
            </h3>
            <form onSubmit={handleCreateProfessor} className="space-y-4">
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Professor Full Name</label>
                <input 
                  type="text"
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  placeholder="e.g. Dr. Sarah Jenkins"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white text-xs py-3 px-4 outline-none transition-all placeholder:text-neutral-750 font-mono"
                  required
                  id="new-prof-name"
                />
              </div>
 
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Email Access Address</label>
                <input 
                  type="email"
                  value={profEmail}
                  onChange={(e) => setProfEmail(e.target.value)}
                  placeholder="name@firsahi.edu"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white text-xs py-3 px-4 outline-none transition-all placeholder:text-neutral-750 font-mono"
                  required
                  id="new-prof-email"
                />
              </div>
 
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Initial Key Pass</label>
                <input 
                  type="password"
                  value={profPassword}
                  onChange={(e) => setProfPassword(e.target.value)}
                  placeholder="prof123"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white text-xs py-3 px-4 outline-none transition-all placeholder:text-neutral-750 font-mono"
                  required
                  id="new-prof-password"
                />
              </div>
 
              <div>
                <label className="block text-neutral-400 text-[10px] font-mono font-black uppercase tracking-wider mb-2">// Gender Identity</label>
                <select 
                  value={profGender}
                  onChange={(e) => setProfGender(e.target.value as any)}
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-rose-500 text-white py-3 px-4 text-xs font-mono outline-none transition-all cursor-pointer"
                  required
                  id="new-prof-gender"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Prefer not to say">Prefer Not to Say</option>
                </select>
              </div>
 
              <div className="flex gap-2 justify-end pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowCreateProf(false)}
                  className="bg-neutral-950 border-2 border-neutral-800 text-neutral-400 hover:text-white text-xs font-black uppercase py-2 px-4 shadow-flat-sm transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="bg-rose-500 hover:bg-rose-450 text-black text-xs font-black uppercase py-2 px-4 border-2 border-black shadow-flat-sm transition-all"
                >
                  Create Profile
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
 
    </div>
  );
}
