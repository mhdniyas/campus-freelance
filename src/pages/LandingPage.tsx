import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Search,
  Star,
} from 'lucide-react';
import { apiRequest, formatInr } from '../lib/api';
import { Avatar, SafeImage, VerifiedStudentMark } from '../components/UI';

const HERO_IMG = '/src/assets/images/hero_campus_studio_1796034803901.jpg';

export const LandingPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const [data, setData] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/public/landing')
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  };

  return (
    <div className="pb-20 md:pb-0">
      {/* Hero Section: Balanced 2-column split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 md:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-blue-700 mb-3">
                Verified College Talent Marketplace · India
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-display font-bold tracking-tight text-slate-900 leading-[1.12] text-balance mb-4">
                Hire verified student talent for crisp, affordable digital work.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-7">
                Campus Freelance connects startups, small businesses, and campus organizations with
                ID-verified college designers, developers, editors, and writers—all in one transparent
                project workspace.
              </p>

              {/* Hero Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl mb-5"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search React, brand identity, video editing, Figma..."
                    className="w-full min-h-[48px] pl-10 pr-4 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] px-6 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Search Services
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                <span>Popular:</span>
                {['Web Development', 'Graphic Design', 'UI/UX Design', 'Video Editing'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => navigate(`/services?q=${encodeURIComponent(term)}`)}
                    className="text-slate-700 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-slate-200 h-64 sm:h-80 lg:h-full bg-slate-100">
                <SafeImage
                  src={HERO_IMG}
                  alt="Indian university students collaborating on digital design and web engineering projects in a sunlit campus studio"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Live KPI Strip below the hero split */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-10 pt-8 border-t border-slate-200">
            {[
              {
                label: 'Verified Student Talent',
                value: loading ? '—' : data?.stats?.verifiedStudents ?? 6,
                sub: 'ID-checked campus profiles',
              },
              {
                label: 'Published Services',
                value: loading ? '—' : data?.stats?.publishedServices ?? 20,
                sub: 'Fixed-scope INR packages',
              },
              {
                label: 'Open Client Briefs',
                value: loading ? '—' : data?.stats?.openJobs ?? 6,
                sub: 'Accepting student proposals',
              },
              {
                label: 'Completed Projects',
                value: loading ? '—' : data?.stats?.completedProjects ?? 2,
                sub: 'Approved & settled in INR',
              },
            ].map((stat) => (
              <div key={stat.label} className="py-1">
                <p className="text-2xl sm:text-3xl font-display font-bold font-mono-num text-slate-900">
                  {stat.value}
                </p>
                <p className="text-sm font-medium text-slate-800 mt-0.5">{stat.label}</p>
                <p className="text-xs text-slate-500">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              Browse by Category
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ten core student specialties across design, engineering, media, and growth.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="text-sm font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>All services</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {(data?.categories || []).map((cat: any) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/services?categoryId=${cat.id}`)}
              className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors min-h-[88px] flex flex-col justify-between"
            >
              <span className="text-sm font-display font-semibold text-slate-900 leading-snug">
                {cat.name}
              </span>
              <span className="text-xs text-slate-500 font-mono-num mt-2">
                {cat.serviceCount} {cat.serviceCount === 1 ? 'service' : 'services'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Popular Services */}
      <section className="bg-white border-y border-slate-200 py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
                Popular Student Services
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Transparent deliverables, clear INR pricing, and fast turnaround times.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/services')}
              className="text-sm font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Explore marketplace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {(data?.popularServices || []).slice(0, 8).map((svc: any) => (
              <article
                key={svc.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <SafeImage
                    src={svc.coverImage}
                    alt={svc.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={svc.categoryName}
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 truncate">
                    <span>{svc.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{svc.deliveryDays}d delivery</span>
                  </div>
                  <h3 className="text-sm font-display font-semibold text-slate-900 leading-snug line-clamp-2 mb-3">
                    {svc.title}
                  </h3>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 mb-4 mt-auto">
                    <span className="truncate font-medium text-slate-800">{svc.freelancerName}</span>
                    <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {svc.reviewCount > 0 ? Number(svc.avgRating).toFixed(1) : 'New'}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-slate-500 block">Starting at</span>
                      <span className="text-base font-display font-bold font-mono-num text-slate-900">
                        {formatInr(svc.priceInr)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/services/${svc.id}`)}
                      className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Verified Freelancers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              Featured Verified Freelancers
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Every featured student has verified their college identity with our admin team.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/freelancers')}
            className="text-sm font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>All freelancers</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(data?.featuredFreelancers || []).map((f: any) => (
            <div
              key={f.userId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-3.5 mb-3">
                  <Avatar name={f.fullName} src={f.avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-display font-semibold text-slate-900 truncate">
                        {f.fullName}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-700 shrink-0">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {f.reviewCount > 0 ? Number(f.avgRating).toFixed(1) : 'New'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 truncate">{f.professionalTitle}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
                      <span>{f.collegeName}</span>
                      <span aria-hidden="true">·</span>
                      <VerifiedStudentMark verified={f.verified} />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mb-4 line-clamp-1">
                  {(f.skills || []).join(' · ')}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-600">
                  From <span className="font-mono-num font-semibold text-slate-900">{formatInr(f.startingPriceInr)}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{f.completedProjectsCount} done</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/freelancers/${f.userId}`)}
                  className="min-h-[40px] px-3.5 text-xs font-medium text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works & Benefits + Real Client Testimonials */}
      <section id="how-it-works" className="bg-white border-y border-slate-200 py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              How Campus Freelance Works
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Structured end-to-end delivery from brief to approved submission and INR confirmation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12 border-b border-slate-200">
            {[
              {
                num: '01. Discover or Post a Brief',
                body: 'Browse fixed-price services from ID-verified college students or publish a custom job requirement to receive competitive student proposals.',
              },
              {
                num: '02. Agree & Collaborate',
                body: 'Finalize the INR budget and delivery date before kickoff. Track every revision, uploaded file, and message inside a private project workspace.',
              },
              {
                num: '03. Approve & Settle in INR',
                body: 'Review delivered files, request revisions if needed, approve the final submission, and record simulated online or direct payment confirmation.',
              },
            ].map((step) => (
              <div key={step.num}>
                <h3 className="text-base font-display font-semibold text-slate-900 mb-2">{step.num}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>

          {/* Benefits for Students & Clients */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 pt-12">
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 mb-4">
                Built for College Students
              </h3>
              <ul className="space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <BadgeCheck className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                  <span>Earn trusted Verified Student status with private college ID review.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <span>Publish structured services, manage portfolios, and apply to open briefs.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Briefcase className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                  <span>Track deliverables, revision history, ratings, and INR earnings in one portal.</span>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 mb-4">
                Trusted by Startups & Clients
              </h3>
              <ul className="space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <span>Access motivated university specialists at startup-friendly INR rates.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <span>Compare side-by-side proposals and agree on scope before work begins.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <span>Complete work approval, payment records, and verified client reviews.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Client Reviews / Social Proof adjacent to claims */}
          {data?.testimonials?.length > 0 && (
            <div className="mt-12 pt-10 border-t border-slate-200">
              <h3 className="text-base font-display font-semibold text-slate-900 mb-5">
                Recent Completed Project Reviews
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {data.testimonials.map((t: any) => (
                  <div key={t.id} className="bg-[#FAFAFA] border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center gap-1 text-amber-500 mb-2">
                      {Array.from({ length: t.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-500" />
                      ))}
                      <span className="text-xs text-slate-500 ml-2">for {t.freelancerName}</span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed mb-3">“{t.comment}”</p>
                    <p className="text-xs font-medium text-slate-900">
                      {t.clientName} <span className="text-slate-500 font-normal">· {t.clientOrg}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-balance mb-2">
              Ready to launch your next campus project?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Sign up as a verified student freelancer to showcase your skills, or register as a client
              to hire vetted campus specialists today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="min-h-[48px] px-6 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              Get Started Free
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="min-h-[48px] px-6 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              Try Demo Accounts
            </button>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="text-base font-display font-bold text-slate-900">Campus Freelance</p>
            <p className="text-xs text-slate-500 mt-1">
              Verified Student Freelance Marketplace · All project transactions recorded in INR (₹).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
            <button type="button" onClick={() => navigate('/services')} className="hover:text-slate-900">
              Browse Services
            </button>
            <button type="button" onClick={() => navigate('/freelancers')} className="hover:text-slate-900">
              Freelancers
            </button>
            <button type="button" onClick={() => navigate('/jobs')} className="hover:text-slate-900">
              Job Listings
            </button>
            <button type="button" onClick={() => navigate('/register')} className="hover:text-slate-900">
              Register
            </button>
            <button type="button" onClick={() => navigate('/admin/login')} className="hover:text-slate-900">
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
