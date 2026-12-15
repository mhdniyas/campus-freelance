import React, { useEffect, useState } from 'react';
import { ExternalLink, MessageSquare, Paperclip, PlusCircle, Star } from 'lucide-react';
import { apiRequest, formatDate, formatDateTime, formatInr, todayIsoDate, uploadFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, EmptyState, LoadingRows, StatusText } from '../components/UI';

// ==================== CLIENT DASHBOARD ====================
export const ClientDashboardPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/dashboard/client')
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingRows count={5} />;
  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Active Projects', value: s.activeProjects ?? 0, sub: 'In progress or review' },
          { label: 'Completed Projects', value: s.completedProjects ?? 0, sub: 'Approved & settled' },
          { label: 'Total Spending', value: formatInr(s.totalSpendingInr), sub: 'Confirmed INR payments' },
          { label: 'Pending Requests', value: s.pendingRequests ?? 0, sub: 'Direct service requests' },
          { label: 'Posted Jobs', value: s.postedJobs ?? 0, sub: 'Total project briefs' },
          { label: 'Pending Proposals', value: s.receivedProposals ?? 0, sub: 'Awaiting your decision' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className="text-xl sm:text-2xl font-display font-bold font-mono-num text-slate-900 mt-1">
              {k.value}
            </p>
            <p className="text-xs text-slate-500 mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/client/post-job')}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Post a New Job</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/services')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Browse Services
        </button>
        <button
          type="button"
          onClick={() => navigate('/client/jobs')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Review Proposals ({s.receivedProposals ?? 0})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold text-slate-900">Your Projects</h2>
            <button type="button" onClick={() => navigate('/projects')} className="text-xs font-medium text-blue-700 hover:underline">
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentProjects || []).length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No projects started yet.</p>
            ) : (
              data.recentProjects.map((p: any) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/projects/${p.id}`)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{p.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.freelancerName} · Due {formatDate(p.deadline)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono-num font-semibold text-slate-900">{formatInr(p.agreedAmountInr)}</p>
                    <StatusText status={p.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold text-slate-900">Recent Messages</h2>
            <button type="button" onClick={() => navigate('/messages')} className="text-xs font-medium text-blue-700 hover:underline">
              Open inbox
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentMessages || []).length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No conversations yet.</p>
            ) : (
              data.recentMessages.map((m: any) => (
                <button
                  key={m.conversationId}
                  type="button"
                  onClick={() => navigate('/messages')}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">{m.otherName}</span>
                    <span className="text-[11px] text-slate-400">{formatDateTime(m.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{m.body}</p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== POST A JOB (FR-11) ====================
export const ClientPostJobPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [categories, setCategories] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [budgetInr, setBudgetInr] = useState('5000');
  const [deadline, setDeadline] = useState(todayIsoDate(10));
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/categories')
      .then((d) => {
        setCategories(d.categories || []);
        if (d.categories?.length) setCategoryId(String(d.categories[0].id));
      })
      .catch(() => {});
  }, []);

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setAttachments((prev) => [...prev, up]);
      toast(`Attached ${up.name}`, 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/jobs', {
        method: 'POST',
        body: {
          title,
          categoryId: Number(categoryId),
          description,
          requiredSkills,
          budgetInr: Number(budgetInr),
          deadline,
          attachments,
        },
      });
      toast('Job published! Verified students can now submit proposals.', 'success');
      navigate('/client/jobs');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
      <h2 className="text-lg font-display font-bold text-slate-900 mb-1">Post Project Requirements</h2>
      <p className="text-xs text-slate-500 mb-6">
        Publish a structured brief to receive tailored quotes from verified student freelancers.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Project Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Responsive Web Storefront for Campus Merchandise"
            className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Budget (INR ₹)</label>
            <input
              type="number"
              required
              min="100"
              value={budgetInr}
              onChange={(e) => setBudgetInr(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Required Skills (comma-separated)</label>
            <input
              type="text"
              value={requiredSkills}
              onChange={(e) => setRequiredSkills(e.target.value)}
              placeholder="React, Figma, Tailwind CSS"
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Expected Deadline</label>
            <input
              type="date"
              required
              min={todayIsoDate(0)}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Detailed Description</label>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Outline deliverables, target audience, references, and review expectations..."
            className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Reference Attachments (optional)</label>
          <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Paperclip className="w-4 h-4" />
            <span>Attach Reference File</span>
            <input type="file" onChange={handleAttach} className="hidden" />
          </label>
          {attachments.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              {attachments.map((a, i) => (
                <li key={i}>• {a.name}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="pt-2 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/client/jobs')}
            className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-6 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"
          >
            {submitting ? 'Publishing...' : 'Publish Job'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ==================== MY JOBS & RECEIVED PROPOSALS (FR-13) ====================
export const ClientJobsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [jobsList, setJobsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hireConfirm, setHireConfirm] = useState<{ proposal: any; job: any } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest('/my/jobs')
      .then((d) => setJobsList(d.jobs || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const acceptProposal = async () => {
    if (!hireConfirm) return;
    setBusy(true);
    try {
      const res = await apiRequest(`/proposals/${hireConfirm.proposal.id}/accept`, { method: 'POST' });
      toast('Freelancer hired! Project workspace created and remaining proposals closed.', 'success');
      setHireConfirm(null);
      if (res.project?.id) navigate(`/projects/${res.project.id}`);
      else load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const rejectProposal = async (proposalId: number) => {
    try {
      await apiRequest(`/proposals/${proposalId}/reject`, { method: 'POST' });
      toast('Proposal declined.', 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const closeJob = async (jobId: number) => {
    try {
      await apiRequest(`/jobs/${jobId}/close`, { method: 'PATCH' });
      toast('Job closed.', 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600">Compare incoming student proposals and hire the right candidate.</p>
        <button
          type="button"
          onClick={() => navigate('/client/post-job')}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg whitespace-nowrap"
        >
          Post New Job
        </button>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : jobsList.length === 0 ? (
        <EmptyState
          title="You haven't posted any jobs yet"
          description="Publish your project brief and let verified college freelancers send you quotes."
          actionLabel="Post First Job"
          onAction={() => navigate('/client/post-job')}
        />
      ) : (
        <div className="space-y-6">
          {jobsList.map((job) => (
            <div key={job.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span>{job.categoryName}</span>
                    <span>·</span>
                    <span>Deadline {formatDate(job.deadline)}</span>
                    <span>·</span>
                    <StatusText status={job.status} />
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900">{job.title}</h3>
                  <p className="text-sm text-slate-600 mt-1">{job.description}</p>
                </div>
                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <p className="text-lg font-display font-bold font-mono-num text-slate-900">
                    {formatInr(job.budgetInr)}
                  </p>
                  {job.status === 'Open' && (
                    <button
                      type="button"
                      onClick={() => closeJob(job.id)}
                      className="min-h-[36px] px-3 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg"
                    >
                      Close Job
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 bg-[#FAFAFA]">
                <h4 className="text-xs font-semibold text-slate-700 mb-3">
                  Received Proposals ({job.proposals.length})
                </h4>
                {job.proposals.length === 0 ? (
                  <p className="text-xs text-slate-500">No proposals submitted yet.</p>
                ) : (
                  <div className="space-y-3">
                    {job.proposals.map((prop: any) => (
                      <div key={prop.id} className="bg-white border border-slate-200 rounded-lg p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => navigate(`/freelancers/${prop.freelancerId}`)}
                                className="text-sm font-display font-semibold text-slate-900 hover:text-blue-700"
                              >
                                {prop.freelancerName}
                              </button>
                              <span className="text-xs text-slate-500">
                                {prop.collegeName}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-700">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                {prop.avgRating > 0 ? Number(prop.avgRating).toFixed(1) : 'New'}
                              </span>
                              <StatusText status={prop.status} />
                            </div>
                            <p className="text-sm text-slate-700 mt-1.5">{prop.description}</p>
                            {prop.portfolioLink && (
                              <a
                                href={prop.portfolioLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 mt-2 hover:underline"
                              >
                                <span>Portfolio link</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <div className="sm:text-right shrink-0">
                            <p className="text-base font-display font-bold font-mono-num text-slate-900">
                              {formatInr(prop.quotedAmountInr)}
                            </p>
                            <p className="text-xs text-slate-500 mb-2">{prop.deliveryDays} days delivery</p>
                            {job.status === 'Open' && prop.status === 'Pending' && (
                              <div className="flex sm:justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setHireConfirm({ proposal: prop, job })}
                                  className="min-h-[38px] px-3.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap"
                                >
                                  Accept & Hire
                                </button>
                                <button
                                  type="button"
                                  onClick={() => rejectProposal(prop.id)}
                                  className="min-h-[38px] px-3 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!hireConfirm}
        title="Accept Proposal & Hire Student"
        message={
          hireConfirm
            ? `Hire ${hireConfirm.proposal.freelancerName} for ${formatInr(
                hireConfirm.proposal.quotedAmountInr
              )}? This will automatically create the project workspace, mark "${
                hireConfirm.job.title
              }" as Assigned, and close other pending proposals.`
            : ''
        }
        confirmLabel="Confirm Hire"
        loading={busy}
        onConfirm={acceptProposal}
        onCancel={() => setHireConfirm(null)}
      />
    </div>
  );
};

// ==================== CLIENT SERVICE REQUESTS ====================
export const ClientRequestsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest('/requests')
      .then((d) => setRequests(d.requests || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const doClientAction = async (id: number, action: 'accept_counter' | 'cancel') => {
    setBusy(true);
    try {
      const res = await apiRequest(`/requests/${id}/client-action`, { method: 'PATCH', body: { action } });
      if (action === 'accept_counter' && res.project) {
        toast('Revised terms accepted! Project workspace ready.', 'success');
        navigate(`/projects/${res.project.id}`);
      } else {
        toast('Request cancelled.', 'info');
        load();
      }
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const messageFreelancer = async (freelancerId: number) => {
    try {
      await apiRequest('/conversations/start', { method: 'POST', body: { targetUserId: freelancerId } });
      navigate('/messages');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={3} />;
  if (requests.length === 0) {
    return (
      <EmptyState
        title="No service requests sent yet"
        description="Browse published student services and request a custom project directly."
        actionLabel="Browse Services"
        onAction={() => navigate('/services')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {requests.map((r) => (
        <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                <span>Service: {r.serviceTitle}</span>
                <span>·</span>
                <span>Freelancer: {r.freelancerName}</span>
                <span>·</span>
                <StatusText status={r.status} />
              </div>
              <h3 className="text-base font-display font-semibold text-slate-900">{r.title}</h3>
              <p className="text-sm text-slate-600 mt-1">{r.requirements}</p>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-lg font-display font-bold font-mono-num text-slate-900">
                {formatInr(r.proposedBudgetInr)}
              </p>
              <p className="text-xs text-slate-500">Target {formatDate(r.expectedDeadline)}</p>
            </div>
          </div>

          {r.status === 'CounterOffered' && (
            <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 text-sm">
              <p className="font-semibold text-slate-900">
                Freelancer Proposed Revised Terms:{' '}
                <span className="font-mono-num text-blue-800">{formatInr(r.revisedBudgetInr)}</span> by{' '}
                {formatDate(r.revisedDeadline)}
              </p>
              {r.freelancerNote && <p className="text-xs text-slate-700 mt-1">{r.freelancerNote}</p>}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            {r.status === 'CounterOffered' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => doClientAction(r.id, 'accept_counter')}
                className="min-h-[40px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
              >
                Agree to Revised Terms & Start
              </button>
            )}
            {['Pending', 'CounterOffered'].includes(r.status) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => doClientAction(r.id, 'cancel')}
                className="min-h-[40px] px-4 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg"
              >
                Cancel Request
              </button>
            )}
            <button
              type="button"
              onClick={() => messageFreelancer(r.freelancerId)}
              className="min-h-[40px] px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Message Freelancer</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
