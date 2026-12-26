import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Check, Kanban, MessageSquare, Sparkles, Users, Zap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { billingAPI } from '../../services/api';
import DemoVideo from './DemoVideo';
import EnquiryButton from '../../components/support/EnquiryButton';
import HelpFloat from '../../components/support/HelpFloat';
import { FEATURES } from '../../components/features/features';
import { planList, priceText } from '../../components/billing/plans';
import { BRAND } from '../../brand';
import usePageMeta from '../../hooks/usePageMeta';

const TOUR = [
  {
    video: 'board', icon: Kanban, title: 'See the whole sprint on one board',
    text: 'Drag a card to the next column and everyone sees where the work stands.',
    points: ['Sprints, backlog, epics and user stories', 'Filter by person, label or status', 'Story points and estimates on each card'],
  },
  {
    video: 'ticket', icon: Users, title: 'Everything about a ticket in one place',
    text: 'Assign it, label it, link it to related work and talk about it right there.',
    points: ['Short ticket numbers that are easy to say', 'Sub-tasks, links and comments', 'A history of who it was assigned to'],
  },
  {
    video: 'chat', icon: MessageSquare, title: 'Talk where the work is',
    text: 'Team chat is built in. Mention a ticket number and its status shows under your message.',
    points: ['Channels and direct messages', 'Replies and reactions', 'Turn a message into a ticket'],
  },
  {
    video: 'progress', icon: BarChart3, title: 'Know how things are going',
    text: 'The dashboard shows what is pending, in testing and done. Bug reports download in one click.',
    points: ['A dashboard for every team member', 'Bug numbers for each project', 'A separate, limited view for your clients'],
  },
];

const AI = [
  {
    video: 'triage', title: 'AI sorts new tickets',
    text: 'It suggests labels and related tickets, and says why. Nothing changes until you accept.',
  },
  {
    video: 'agent', title: 'AI writes the first fix',
    text: 'Start the coding agent on a ticket. It reads your code, makes the change and commits it to a new branch as a draft pull request. Your team reviews and merges.',
  },
];

const solid = 'inline-flex items-center justify-center gap-2 rounded-[8px] bg-brand-600 px-6 py-3 text-base font-bold text-white hover:bg-brand-700';
const outline = 'inline-flex items-center justify-center gap-2 rounded-[8px] border border-slate-300 bg-white px-6 py-3 text-base font-bold text-slate-800 hover:bg-slate-50';

const Landing = () => {
  const [info, setInfo] = useState(null);

  usePageMeta({
    title: 'Plan, track and talk in one place',
    description: 'Novasprint is an all-in-one Agile workspace for software teams — plan sprints, track bugs and tickets, chat in real time, and automate triage with AI.',
    path: '/',
  });

  useEffect(() => {
    billingAPI.signupInfo().then((res) => setInfo(res.data)).catch(() => {});
  }, []);

  const open = !!info?.signups_open;
  const trial = open ? `Free for up to ${info.free_users} users. No card needed.` : null;
  const cta = open
    ? <Link to="/signup" className={solid}>Start free <ArrowRight className="h-4 w-4" /></Link>
    : <Link to="/login" className={solid}>Log in <ArrowRight className="h-4 w-4" /></Link>;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <a href="#top" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-brand-600 text-white"><Zap className="h-4 w-4" /></span>
            <span className="text-lg font-bold">{BRAND}</span>
          </a>
          <div className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hidden hover:text-slate-900 sm:block">Features</a>
            <a href="#how" className="hidden hover:text-slate-900 sm:block">How it works</a>
            <a href="#ai" className="hidden hover:text-slate-900 sm:block">AI</a>
            <a href="#pricing" className="hidden hover:text-slate-900 sm:block">Pricing</a>
            <Link to="/login" className="font-bold text-slate-900 hover:text-brand-600">Log in</Link>
            {open && <Link to="/signup" className="rounded-[8px] bg-brand-600 px-4 py-2 font-bold text-white hover:bg-brand-700">Start free</Link>}
          </div>
        </nav>
      </header>

      <main id="top">
        <section className="bg-gradient-to-b from-brand-50 via-brand-50/40 to-white px-5 pb-16 pt-16 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-[750] leading-[1.1] tracking-tight sm:text-6xl">
              Plan the work, track it, and <span className="text-brand-600">talk about it</span> in one place
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
              {BRAND} brings sprint boards, tickets, bug tracking, team chat and reports together for software teams.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              {cta}
              <a href="#how" className={outline}>See how it works</a>
            </div>
            {trial && <p className="mt-4 text-sm text-slate-500">{trial}</p>}
          </div>
          <div className="mx-auto mt-14 max-w-5xl">
            <DemoVideo name="board" label="Moving cards on a sprint board" />
          </div>
        </section>

        <section id="features" className="scroll-mt-20 px-5 pb-8 pt-4">
          <h2 className="text-center text-3xl font-[750] sm:text-4xl">Everything your team gets</h2>
          <div className="mx-auto mt-8 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
            {FEATURES.map(({ icon: Icon, title, text, plan }) => (
              <div key={title} className="rounded-[12px] border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-brand-600" />
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">{plan || 'Free'}</span>
                </div>
                <h3 className="mt-2 text-sm font-bold">{title}</h3>
                <p className="mt-1 text-xs text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
          <h2 className="text-center text-3xl font-[750] sm:text-4xl">How it works</h2>
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-3">
            {[['Create your space', 'Add your company and invite your team.'],
              ['Plan a sprint', 'Write down the work and pick what to do next.'],
              ['Deliver', 'Move cards, discuss, test and ship.']].map(([title, text], index) => (
              <li key={title} className="rounded-[12px] border border-slate-200 p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{index + 1}</span>
                <p className="mt-3 font-bold">{title}</p>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-20 space-y-24">
            {TOUR.map(({ video, icon: Icon, title, text, points }, index) => (
              <div key={video} className="grid items-center gap-8 lg:grid-cols-5">
                <div className={`lg:col-span-2 ${index % 2 ? 'lg:order-2' : ''}`}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-2xl font-[750]">{title}</h3>
                  <p className="mt-3 text-slate-600">{text}</p>
                  <ul className="mt-4 space-y-2">
                    {points.map((point) => (
                      <li key={point} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{point}</li>
                    ))}
                  </ul>
                </div>
                <div className="lg:col-span-3"><DemoVideo name={video} label={title} /></div>
              </div>
            ))}
          </div>
        </section>

        <section id="ai" className="scroll-mt-16 bg-slate-900 px-5 py-20 text-white">
          <div className="mx-auto max-w-6xl">
            <p className="flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-widest text-brand-300"><Sparkles className="h-4 w-4" /> AI built in</p>
            <h2 className="mt-3 text-center text-3xl font-[750] sm:text-4xl">From ticket to pull request</h2>
            <div className="mx-auto mt-12 max-w-4xl space-y-14">
              {AI.map(({ video, title, text }, index) => (
                <div key={video}>
                  <DemoVideo name={video} label={title} />
                  <h3 className="mt-6 text-xl font-[750]">{index + 1}. {title}</h3>
                  <p className="mt-2 text-slate-300">{text}</p>
                </div>
              ))}
            </div>
            <p className="mt-10 text-center text-sm text-slate-400">
              Part of the Premium plan. AI needs a model connected (your own or a cloud one). The coding agent also needs your GitHub repository.
              It does not run or test code, and it never merges.
            </p>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 px-5 py-16 text-center">
          <h2 className="text-3xl font-[750] sm:text-4xl">Start free, upgrade when you need more</h2>
          {open && info.trial_days > 0 && <p className="mt-3 text-slate-600">Every new team gets {info.trial_days} days of Premium to try.</p>}
          <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
            {planList(info || undefined).map((plan) => (
              <div key={plan.id} className={`flex flex-col rounded-[16px] border p-7 text-left ${plan.id === 'premium' ? 'border-brand-600 shadow-[0_24px_60px_-30px_rgba(9,30,66,0.45)]' : 'border-slate-200'}`}>
                <h3 className="text-lg font-bold">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{plan.line}</p>
                <p className="mt-4">
                  <span className="text-4xl font-[750]">{priceText(plan.price)}</span>
                  {plan.price ? <span className="text-sm text-slate-500"> per user a month</span> : null}
                </p>
                <ul className="mb-6 mt-5 space-y-2 text-sm text-slate-700">
                  {plan.features.map((item) => (
                    <li key={item} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{item}</li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-col gap-2">
                  {plan.id === 'free' ? cta : <EnquiryButton topic={plan.id} className={solid}>Get {plan.name}</EnquiryButton>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-brand-700 px-5 py-16 text-center text-white">
          <h2 className="text-3xl font-[750]">Ready to plan your next sprint?</h2>
          {trial && <p className="mt-3 text-brand-100">{trial}</p>}
          <div className="mt-6">
            <Link to={open ? '/signup' : '/login'} className={outline}>{open ? 'Start free' : 'Log in'} <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>

      <footer className="px-5 py-8 text-center text-sm text-slate-500">© {new Date().getFullYear()} {BRAND}</footer>
      <HelpFloat />
    </div>
  );
};

/** The address without a path: visitors see the home page, signed-in people go to their dashboard. */
const Home = () => {
  const { user } = useAuth();
  if (!user) return <Landing />;
  const owner = user.is_super_admin || user.role === 'SUPER_ADMIN';
  return <Navigate to={owner ? '/super-admin' : user.role === 'client' ? '/client-dashboard' : '/dashboard'} replace />;
};

export default Home;
