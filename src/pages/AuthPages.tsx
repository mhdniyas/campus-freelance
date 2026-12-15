import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Verified Student Freelancer',
    name: 'Aarav Mehta (IIT Bombay)',
    email: 'aarav.mehta@iitb.campus.in',
    pass: 'Student@123',
    role: 'freelancer',
  },
  {
    label: 'Pending Verification Student',
    name: 'Siddharth Rao (BITS Pilani)',
    email: 'siddharth.rao@bits.campus.in',
    pass: 'Student@123',
    role: 'freelancer',
  },
  {
    label: 'Client Account',
    name: 'Priya Menon (Kora Botanicals)',
    email: 'priya.menon@kora.in',
    pass: 'Client@123',
    role: 'client',
  },
  {
    label: 'Platform Administrator',
    name: 'Vikram Deshmukh',
    email: 'admin@campusfreelance.in',
    pass: 'Admin@123',
    role: 'admin',
  },
];

export const LoginPage: React.FC<{
  adminOnly?: boolean;
  navigate: (path: string) => void;
}> = ({ adminOnly = false, navigate }) => {
  const { loginWithEmail, loginWithGoogle, loadingUser, toast } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const redirectForRole = (role: string) => {
    if (role === 'admin') navigate('/admin/dashboard');
    else if (role === 'freelancer') navigate('/freelancer/dashboard');
    else navigate('/client/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const u = await loginWithEmail(email, password, adminOnly);
      redirectForRole(u.role);
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    }
  };

  const handleDemoQuickLogin = async (demoEmail: string, demoPass: string, isAdmin: boolean) => {
    setError('');
    setEmail(demoEmail);
    setPassword(demoPass);
    try {
      const u = await loginWithEmail(demoEmail, demoPass, isAdmin && adminOnly);
      redirectForRole(u.role);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleGoogle = async () => {
    setError('');
    try {
      const u = await loginWithGoogle('client');
      redirectForRole(u.role);
    } catch (err: any) {
      const msg = err.message || 'Google sign-in was cancelled.';
      setError(msg);
      toast(msg, 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 pb-24 md:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="mb-6">
            {adminOnly && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Dedicated Administrator Portal</span>
              </p>
            )}
            <h1 className="text-2xl font-display font-bold text-slate-900">
              {adminOnly ? 'Administrator Sign In' : 'Sign in to Campus Freelance'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {adminOnly
                ? 'Authorized platform administrators can verify students, moderate content, and manage disputes.'
                : 'Access your student freelancer workspace or client dashboard.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="w-full min-h-[46px] px-3.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[46px] pl-3.5 pr-12 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loadingUser}
              className="w-full min-h-[48px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60"
            >
              {loadingUser ? 'Signing in...' : adminOnly ? 'Sign In to Admin Portal' : 'Sign In'}
            </button>
          </form>

          {!adminOnly && (
            <>
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <span className="relative bg-white px-3 text-xs text-slate-500">or continue with</span>
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={loadingUser}
                className="w-full min-h-[46px] border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors"
              >
                Continue with Google
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  New to Campus Freelance?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/register')}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Create an account
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/admin/login')}
                  className="text-slate-500 hover:text-slate-900"
                >
                  Admin Portal →
                </button>
              </div>
            </>
          )}

          {adminOnly && (
            <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-600">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="font-medium text-blue-700 hover:underline"
              >
                ← Back to Student & Client Sign In
              </button>
            </div>
          )}
        </div>

        {/* Demo Credentials Panel (Section 22) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-sm font-display font-semibold text-slate-900 mb-1">
            Demonstration Accounts
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Click any role below to test full end-to-end workflows with persisted PostgreSQL data.
          </p>

          <div className="space-y-3">
            {DEMO_ACCOUNTS.filter((a) => (!adminOnly ? true : a.role === 'admin')).map((acc) => (
              <div key={acc.email} className="border border-slate-200 rounded-lg p-3.5">
                <p className="text-xs font-semibold text-slate-900">{acc.label}</p>
                <p className="text-xs text-slate-600 mt-0.5">{acc.name}</p>
                <p className="text-[11px] font-mono-num text-slate-500 mt-1">
                  {acc.email} · {acc.pass}
                </p>
                <button
                  type="button"
                  disabled={loadingUser}
                  onClick={() => handleDemoQuickLogin(acc.email, acc.pass, acc.role === 'admin')}
                  className="mt-2.5 min-h-[38px] px-3 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                >
                  Sign in as {acc.role}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== REGISTRATION PAGE (FR-01) ====================
export const RegisterPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { registerAccount, loadingUser } = useAuth();
  const [role, setRole] = useState<'freelancer' | 'client'>('freelancer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organization, setOrganization] = useState('');

  // Freelancer-specific fields
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('3rd Year');
  const [studentIdNumber, setStudentIdNumber] = useState('');
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const fd = new FormData();
    fd.append('role', role);
    fd.append('fullName', fullName);
    fd.append('email', email);
    fd.append('phone', phone);
    fd.append('password', password);
    fd.append('confirmPassword', confirmPassword);
    fd.append('organization', organization);

    if (role === 'freelancer') {
      fd.append('collegeName', collegeName);
      fd.append('department', department);
      fd.append('academicYear', academicYear);
      fd.append('studentIdNumber', studentIdNumber);
      if (idCardFile) {
        fd.append('studentIdCard', idCardFile);
      }
    }

    try {
      const u = await registerAccount(fd);
      navigate(u.role === 'freelancer' ? '/freelancer/dashboard' : '/client/dashboard');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 pb-24">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h1 className="text-2xl font-display font-bold text-slate-900">Create your account</h1>
        <p className="text-sm text-slate-600 mt-1 mb-6">
          Join Campus Freelance as a student freelancer or as a client hiring campus talent.
        </p>

        {/* Role Selector */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg mb-6">
          <button
            type="button"
            onClick={() => setRole('freelancer')}
            className={`min-h-[44px] text-sm font-medium rounded-md transition-colors ${
              role === 'freelancer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Student Freelancer
          </button>
          <button
            type="button"
            onClick={() => setRole('client')}
            className={`min-h-[44px] text-sm font-medium rounded-md transition-colors ${
              role === 'client' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Client
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nisha Menon"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Confirm Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {role === 'client' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company / Organization (optional)
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Startup, agency, or campus club"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          ) : (
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div>
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Student Verification Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your ID card is stored privately and reviewed only by platform administrators.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">College / University Name</label>
                  <input
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="e.g. NIT Trichy"
                    className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computer Science"
                    className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Academic Year</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="Postgraduate">Postgraduate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Student ID Number</label>
                  <input
                    type="text"
                    required
                    value={studentIdNumber}
                    onChange={(e) => setStudentIdNumber(e.target.value)}
                    placeholder="e.g. NITT-24CS102"
                    className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Upload Student ID Card (PNG, JPG, PDF — max 5MB)
                </label>
                <label className="flex items-center justify-center gap-2 min-h-[52px] px-4 border border-dashed border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-4 h-4 text-slate-400" />
                  <span className="truncate">{idCardFile ? idCardFile.name : 'Choose student ID file'}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => setIdCardFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loadingUser}
            className="w-full min-h-[48px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60 mt-2"
          >
            {loadingUser ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-slate-600 mt-5 text-center">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-semibold text-blue-700 hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
};
