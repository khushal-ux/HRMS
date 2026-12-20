import { useState, type FormEvent } from 'react';
import { Building2, LockKeyhole, Mail, ArrowRight } from 'lucide-react';
import { DEMO_PASSWORD, getDemoAccounts, isOnboardingApiEnabled } from './auth';
import { getErrorMessage } from '../../utils/apiError';

type RegisterInput = { firstName: string; lastName: string; email: string; password: string; department: string; designation: string };
type Props = {
  onLogin: (email: string, password: string) => void | Promise<void>;
  onRegister: (input: RegisterInput) => void | Promise<void>;
};
const demoAccounts = getDemoAccounts();
const backendMode = isOnboardingApiEnabled();
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';

export default function LoginPage({ onLogin, onRegister }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(backendMode ? '' : demoAccounts[0]?.email ?? '');
  const [password, setPassword] = useState(backendMode ? '' : DEMO_PASSWORD);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [designation, setDesignation] = useState('Software Engineer');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (mode === 'login') await onLogin(email, password);
      else await onRegister({ firstName, lastName, email, password, department, designation });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-300/50 md:grid-cols-2">
        <section className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-700 to-violet-800 p-10 text-white md:flex">
          <div className="flex items-center gap-3"><span className="rounded-xl bg-white/15 p-2.5"><Building2 size={26}/></span><span className="text-xl font-bold tracking-tight">Enterprise HRMS</span></div>
          <div><p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-200">People first. Work smarter.</p><h1 className="max-w-sm text-4xl font-bold leading-tight">Your workplace, all in one place.</h1><p className="mt-5 max-w-sm text-sm leading-6 text-indigo-100">Manage your leave, expenses and employee information from one simple workspace.</p></div>
          <p className="text-xs text-indigo-200">{backendMode ? 'Connected to HRMS backend' : 'HRMS frontend demo · Mock data environment'}</p>
        </section>
        <section className="p-7 sm:p-10">
          <div className="mb-8 flex items-center gap-3 md:hidden"><span className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700"><Building2 size={24}/></span><span className="text-lg font-bold text-slate-900">Enterprise HRMS</span></div>
          <div className="mb-7"><p className="text-sm font-semibold text-indigo-600">EMPLOYEE WORKSPACE</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2><p className="mt-2 text-sm text-slate-500">{mode === 'login' ? 'Sign in to view your personal HR dashboard.' : backendMode ? 'Create an employee account.' : 'Register as a new employee in this demo.'}</p></div>
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1"><button type="button" onClick={() => {setMode('login');setError('');setEmail(backendMode ? '' : demoAccounts[0]?.email ?? '');setPassword(backendMode ? '' : DEMO_PASSWORD);}} className={`rounded-lg py-2.5 text-sm font-semibold ${mode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>Sign in</button><button type="button" onClick={() => {setMode('register');setError('');setEmail('');setPassword('');}} className={`rounded-lg py-2.5 text-sm font-semibold ${mode === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>New employee</button></div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-600">First name<input required value={firstName} onChange={(e)=>setFirstName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500" placeholder="First name"/></label><label className="block text-xs font-semibold text-slate-600">Last name<input required value={lastName} onChange={(e)=>setLastName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500" placeholder="Last name"/></label></div>}
            <label className="block text-xs font-semibold text-slate-600">Work email<div className="relative mt-1.5"><Mail className="absolute left-3 top-3.5 text-slate-400" size={17}/><input required type="email" value={email} onChange={(e)=>setEmail(e.target.value)} className={inputClass} placeholder="you@company.com"/></div></label>
            <label className="block text-xs font-semibold text-slate-600">Password<div className="relative mt-1.5"><LockKeyhole className="absolute left-3 top-3.5 text-slate-400" size={17}/><input required minLength={6} type="password" value={password} onChange={(e)=>setPassword(e.target.value)} className={inputClass} placeholder="Enter password"/></div></label>
            {mode === 'register' && <><label className="block text-xs font-semibold text-slate-600">Department<select value={department} onChange={(e)=>setDepartment(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500"><option>Engineering</option><option>Human Resources</option><option>Finance</option><option>Sales</option><option>Marketing</option><option>Operations</option><option>Design</option><option>Customer Support</option></select></label><label className="block text-xs font-semibold text-slate-600">Designation<input required value={designation} onChange={(e)=>setDesignation(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500" placeholder="e.g. QA Engineer"/></label></>}
            {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={isSubmitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? 'Please wait…' : mode === 'login' ? 'Sign in to HRMS' : 'Create employee account'}{!isSubmitting && <ArrowRight size={17}/>}</button>
          </form>
          {mode === 'login' && !backendMode && <div className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-800">Demo accounts</p><label className="block text-xs text-slate-600">Sign in as<select value={email} onChange={(e)=>{setEmail(e.target.value);setPassword(DEMO_PASSWORD);}} className="mt-1.5 w-full rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500">{demoAccounts.map((account)=><option key={account.id} value={account.email}>{account.firstName} {account.lastName} · {account.role} · {account.employeeId}</option>)}</select></label><p className="mt-2 text-[11px] leading-4 text-slate-500">Password for every demo account: <strong>{DEMO_PASSWORD}</strong>. Each account sees only its own leave, expenses and attendance.</p></div>}
        </section>
      </div>
    </main>
  );
}
