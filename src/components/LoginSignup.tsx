/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { api } from '../lib/api';
import { User } from '../types';
import { KeyRound, Mail, User as UserIcon, ShieldAlert, GraduationCap, ArrowRight, UserPlus, Fingerprint } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LoginSignupProps {
  onLoginSuccess: (user: User) => void;
}

export default function LoginSignup({ onLoginSuccess }: LoginSignupProps) {
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  
  // Signup fields
  const [fullName, setFullName] = useState<string>('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Prefer not to say'>('Prefer not to say');
  const [rollNumber, setRollNumber] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState<boolean>(false);
  const [forgotEmail, setForgotEmail] = useState<string>('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.login({ email, password });
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !gender || !email || !password || !confirmPassword || !rollNumber) {
      setError('All fields are required.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.signup({
        fullName,
        gender,
        email,
        password,
        confirmPassword,
        rollNumber,
      });
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Signup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setLoading(true);
    setError(null);
    try {
      await api.resetPassword(forgotEmail);
      setSuccessMessage(`Reset link sent successfully to ${forgotEmail}.`);
      setShowForgotModal(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center p-4 relative overflow-hidden" id="auth-container">
      {/* Heavy grid line background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-lime-500/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md bg-neutral-900 border-2 border-neutral-800 p-8 shadow-flat-lg relative z-10"
        id="auth-box"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-neutral-950 text-lime-400 mb-4 border-2 border-neutral-800">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h1 className="text-4xl font-display font-black tracking-tighter text-white uppercase leading-none">
            <span className="text-outline block">FIRSAHI</span>
            <span className="text-lime-400 block">LMS PLATFORM</span>
          </h1>
          <p className="text-neutral-400 mt-3 text-xs uppercase tracking-widest font-mono">
            {isLogin ? '// USER AUTHENTICATION REQUIRED' : '// STUDENT SELF-REGISTRY'}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-rose-500/10 border-2 border-rose-500 text-rose-400 p-3 text-xs flex items-center gap-2 mb-6 font-mono font-bold"
              id="error-banner"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </motion.div>
          )}

          {successMessage && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-lime-500/10 border-2 border-lime-400 text-lime-400 p-3 text-xs flex items-center gap-2 mb-6 font-mono font-bold"
              id="success-banner"
            >
              <span>{successMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {isLogin ? (
          /* LOGIN FORM */
          <form onSubmit={handleLogin} className="space-y-5" id="login-form">
            <div>
              <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                <input 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="NAME@EMAIL.COM"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                  required
                  id="login-email-input"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-white text-xs font-black uppercase tracking-wider font-mono">// Password</label>
                <button 
                  type="button" 
                  onClick={() => setShowForgotModal(true)}
                  className="text-indigo-400 hover:text-indigo-300 text-[11px] font-black uppercase tracking-wider font-mono"
                  id="forgot-password-link"
                >
                  [Forgot?]
                </button>
              </div>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                  required
                  id="login-password-input"
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-lime-400 hover:bg-lime-300 text-black font-black uppercase py-3 px-4 transition-all flex items-center justify-center gap-2 text-xs border-2 border-black shadow-flat-sm active:translate-x-[2px] active:translate-y-[2px]"
              id="login-submit-btn"
            >
              {loading ? 'AUTHENTICATING...' : 'SIGN IN SYSTEM'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center pt-4 border-t-2 border-neutral-800 mt-6">
              <span className="text-neutral-500 text-xs uppercase font-mono font-bold">New operator? </span>
              <button 
                type="button" 
                onClick={() => { setIsLogin(false); setError(null); }}
                className="text-lime-400 hover:text-lime-300 text-xs font-black uppercase tracking-wider transition-all ml-1"
                id="toggle-signup-btn"
              >
                Register as Student
              </button>
            </div>
          </form>
        ) : (
          /* SIGNUP FORM */
          <form onSubmit={handleSignup} className="space-y-4" id="signup-form">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Full Name</label>
                <div className="relative">
                  <UserIcon className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                  <input 
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="JOHN DOE"
                    className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                    required
                    id="signup-name-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Gender</label>
                <select 
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 px-4 text-xs font-mono outline-none transition-all cursor-pointer"
                  required
                  id="signup-gender-select"
                >
                  <option value="Male">MALE</option>
                  <option value="Female">FEMALE</option>
                  <option value="Prefer not to say">PREFER NOT TO SAY</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Roll Number</label>
              <div className="relative">
                <Fingerprint className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                <input 
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="STU-2026-XYZ"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                  required
                  id="signup-roll-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                <input 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="STUDENT@EXAMPLE.COM"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                  required
                  id="signup-email-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Password</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                  <input 
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                    required
                    id="signup-password-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">// Confirm</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 w-4 h-4 text-neutral-500" />
                  <input 
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-lime-400 text-white py-3 pl-10 pr-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                    required
                    id="signup-confirm-input"
                  />
                </div>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase py-3 px-4 transition-all flex items-center justify-center gap-2 text-xs border-2 border-black shadow-flat-sm active:translate-x-[2px] active:translate-y-[2px]"
              id="signup-submit-btn"
            >
              {loading ? 'CREATING...' : 'REGISTER ACCOUNT'}
              <UserPlus className="w-4 h-4" />
            </button>

            <div className="text-center pt-4 border-t-2 border-neutral-800 mt-6">
              <span className="text-neutral-500 text-xs uppercase font-mono font-bold">Registered? </span>
              <button 
                type="button" 
                onClick={() => { setIsLogin(true); setError(null); }}
                className="text-indigo-400 hover:text-indigo-300 text-xs font-black uppercase tracking-wider transition-all ml-1"
                id="toggle-login-btn"
              >
                Sign In Instead
              </button>
            </div>
          </form>
        )}
      </motion.div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50" id="forgot-modal">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm bg-neutral-900 border-2 border-neutral-800 p-6 shadow-flat-lg"
          >
            <h3 className="text-xl font-display font-black text-white uppercase tracking-tight mb-2">// Reset Password</h3>
            <p className="text-neutral-400 text-xs font-mono mb-4 leading-relaxed">
              Enter your registered email address below, and we will send you a password reset link.
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-white text-xs font-black uppercase tracking-wider mb-2 font-mono">Email Address</label>
                <input 
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="NAME@EMAIL.COM"
                  className="w-full bg-neutral-950 border-2 border-neutral-800 focus:border-indigo-500 text-white py-3 px-4 text-xs font-mono outline-none transition-all placeholder:text-neutral-700"
                  required
                  id="forgot-email-input"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button 
                  type="button" 
                  onClick={() => setShowForgotModal(false)}
                  className="bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-black uppercase px-4 py-2 border-2 border-transparent hover:border-neutral-700 transition-all"
                  id="forgot-cancel-btn"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase px-4 py-2 border-2 border-black shadow-flat-sm active:translate-x-[1px] active:translate-y-[1px]"
                  id="forgot-submit-btn"
                >
                  Send Reset Link
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
