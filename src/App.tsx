/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User, Document } from './types';
import { authState } from './lib/api';
import LoginSignup from './components/LoginSignup';
import Sidebar from './components/Sidebar';
import StudentDashboard from './components/StudentDashboard';
import ProfessorDashboard from './components/ProfessorDashboard';
import AdminDashboard from './components/AdminDashboard';
import DocumentChat from './components/DocumentChat';
import { 
  User as UserIcon, 
  Calendar, 
  ShieldAlert, 
  Fingerprint, 
  Mail, 
  GraduationCap, 
  Compass, 
  BookOpen,
  Sparkles,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(authState.getUser());
  const [activeTab, setActiveTab] = useState<string>('subjects');
  const [activeDocumentChat, setActiveDocumentChat] = useState<Document | null>(null);

  // Synchronize authentication state from localStorage reactive state
  useEffect(() => {
    const unsubscribe = authState.subscribe(() => {
      const currentUser = authState.getUser();
      setUser(currentUser);
      
      // Auto-set starting tab depending on role
      if (currentUser) {
        if (currentUser.role === 'admin') {
          setActiveTab('admin-dashboard');
        } else {
          setActiveTab('subjects');
        }
      }
    });

    // Handle token initialization tabs on mount
    const currentUser = authState.getUser();
    if (currentUser) {
      if (currentUser.role === 'admin') {
        setActiveTab('admin-dashboard');
      } else {
        setActiveTab('subjects');
      }
    }

    return () => unsubscribe();
  }, []);

  const handleLogout = () => {
    setUser(null);
    setActiveDocumentChat(null);
  };

  const getRoleAccentColor = () => {
    if (!user) return '';
    switch (user.role) {
      case 'student': return 'text-lime-400';
      case 'professor': return 'text-indigo-400';
      case 'admin': return 'text-rose-500';
    }
  };

  const getProfileBorderColor = () => {
    if (!user) return '';
    switch (user.role) {
      case 'student': return 'border-lime-500/20 bg-lime-500/5';
      case 'professor': return 'border-indigo-500/20 bg-indigo-500/5';
      case 'admin': return 'border-rose-500/20 bg-rose-500/5';
    }
  };

  return (
    <div className="h-screen bg-neutral-950 flex overflow-hidden font-sans text-neutral-300" id="lms-workspace-root">
      
      {/* 1. AUTH SCREEN */}
      {!user ? (
        <LoginSignup onLoginSuccess={(u) => setUser(u)} />
      ) : (
        /* 2. MAIN CORE LMS WORKSPACE */
        <div className="flex flex-1 overflow-hidden h-full">
          
          {/* Navigation left column */}
          <Sidebar 
            user={user} 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            onLogout={handleLogout} 
          />

          {/* Action main view right column */}
          <main className="flex-1 flex flex-col min-w-0 bg-neutral-950 overflow-hidden relative" id="main-view-panel">
            
            {/* Animated Router View Outlet */}
            <div className="flex-1 overflow-hidden relative">
              {user.role === 'student' && activeTab === 'subjects' && (
                <StudentDashboard 
                  user={user} 
                  activeTab={activeTab} 
                  setActiveTab={setActiveTab} 
                  onOpenDocumentChat={(doc) => setActiveDocumentChat(doc)}
                />
              )}

              {user.role === 'professor' && (activeTab === 'subjects' || activeTab === 'private-messages') && (
                <ProfessorDashboard 
                  user={user} 
                  activeTab={activeTab} 
                  setActiveTab={setActiveTab} 
                  onOpenDocumentChat={(doc) => setActiveDocumentChat(doc)}
                />
              )}

              {user.role === 'admin' && (activeTab === 'admin-dashboard' || activeTab === 'subjects' || activeTab === 'user-management' || activeTab === 'private-messages') && (
                <AdminDashboard 
                  user={user} 
                  activeTab={activeTab} 
                  setActiveTab={setActiveTab} 
                />
              )}

              {/* SHARED GENERAL PROFILE VIEW */}
              {activeTab === 'profile' && (
                <div className="flex-1 p-8 overflow-y-auto bg-neutral-950 animate-fade-in" id="profile-pane">
                  <div className="mb-8">
                    <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
                      <span className="text-outline mr-2">PERSONAL</span>
                      <span className={getRoleAccentColor()}>LMS PROFILE</span>
                    </h1>
                    <p className="text-neutral-400 text-xs mt-1.5 font-mono">// VIEW REGISTERED OPERATOR DETAILS AND SYSTEM AUTHORIZATION STATUS</p>
                  </div>

                  <div className="max-w-xl bg-neutral-900 border-2 border-neutral-800 p-6 relative overflow-hidden shadow-flat-sm" id="profile-card">
                    <div className="flex items-center gap-4 border-b-2 border-neutral-800 pb-5 mb-5">
                      <div className={`w-14 h-14 border-2 flex items-center justify-center font-display font-black ${getRoleAccentColor()} ${getProfileBorderColor()} text-lg uppercase`}>
                        {user.fullName.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-white font-display font-black uppercase text-xl leading-none">{user.fullName}</h3>
                        <span className={`inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border-2 mt-2 ${getProfileBorderColor()} ${getRoleAccentColor()}`}>
                          {user.role} operator
                        </span>
                      </div>
                    </div>

                    <div className="space-y-4 text-xs font-mono text-neutral-350">
                      <div className="flex items-center justify-between py-2 border-b-2 border-neutral-800">
                        <span className="text-neutral-500 font-bold uppercase tracking-widest text-[9px] flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" />
                          Email Access
                        </span>
                        <span className="font-bold text-white">{user.email}</span>
                      </div>

                      {user.role === 'student' && (
                        <div className="flex items-center justify-between py-2 border-b-2 border-neutral-800">
                          <span className="text-neutral-500 font-bold uppercase tracking-widest text-[9px] flex items-center gap-1.5">
                            <Fingerprint className="w-3.5 h-3.5" />
                            Roll Number
                          </span>
                          <span className="font-bold text-lime-400">{user.rollNumber || 'STU-2026-REG'}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between py-2 border-b-2 border-neutral-800">
                        <span className="text-neutral-500 font-bold uppercase tracking-widest text-[9px] flex items-center gap-1.5">
                          <UserIcon className="w-3.5 h-3.5" />
                          Gender Identity
                        </span>
                        <span className="font-bold text-white uppercase">{user.gender || 'PREFER NOT TO SAY'}</span>
                      </div>

                      <div className="flex items-center justify-between py-2 border-b-2 border-neutral-800">
                        <span className="text-neutral-500 font-bold uppercase tracking-widest text-[9px] flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          Registry Date
                        </span>
                        <span className="text-neutral-450 font-bold">{new Date(user.createdAt).toLocaleDateString()}</span>
                      </div>

                      <div className="flex items-center justify-between py-2">
                        <span className="text-neutral-500 font-bold uppercase tracking-widest text-[9px] flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5" />
                          System Registry Status
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[9px] text-lime-400 font-black uppercase">
                          <span className="w-1.5 h-1.5 bg-lime-400" />
                          ONLINE ACTIVE
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* FLOATING OVERLAY: DOCUMENT Q&A CHAT */}
            {activeDocumentChat && (
              <DocumentChat 
                document={activeDocumentChat} 
                user={user} 
                onClose={() => setActiveDocumentChat(null)} 
              />
            )}

          </main>
        </div>
      )}
    </div>
  );
}
