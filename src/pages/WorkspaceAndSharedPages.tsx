import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  MessageSquare,
  Paperclip,
  Send,
  Star,
  Upload,
} from 'lucide-react';
import {
  apiRequest,
  formatDate,
  formatDateTime,
  formatInr,
  uploadFile,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  LoadingRows,
  Modal,
  StatusText,
} from '../components/UI';

// ==================== MY PROJECTS LIST ====================
export const ProjectsListPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  useEffect(() => {
    apiRequest('/projects')
      .then((d) => setProjects(d.projects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeSet = new Set(['Pending', 'Accepted', 'In Progress', 'Submitted', 'Revision Requested', 'Approved']);
  const filtered = projects.filter((p) => {
    if (filter === 'active') return activeSet.has(p.status);
    if (filter === 'completed') return p.status === 'Completed';
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'all', label: `All (${projects.length})` },
            { id: 'active', label: `Active (${projects.filter((p) => activeSet.has(p.status)).length})` },
            { id: 'completed', label: `Completed (${projects.filter((p) => p.status === 'Completed').length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as any)}
              className={`min-h-[38px] px-3.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No projects in this view"
          description="Accepted job proposals and direct service requests appear here with their dedicated workspaces."
          actionLabel={user?.role === 'client' ? 'Browse Services' : 'Browse Open Jobs'}
          onAction={() => navigate(user?.role === 'client' ? '/services' : '/jobs')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-mono-num text-slate-700 font-medium">{p.projectCode}</span>
                  <span>·</span>
                  <StatusText status={p.status} />
                  <span>·</span>
                  <span>Payment: {p.paymentStatus}</span>
                </div>
                <h2 className="text-base font-display font-semibold text-slate-900 truncate">{p.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {user?.role === 'freelancer' ? `Client: ${p.clientName}` : `Freelancer: ${p.freelancerName}`} · Deadline {formatDate(p.deadline)}
                </p>
              </div>
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                <span className="text-lg font-display font-bold font-mono-num text-slate-900">
                  {formatInr(p.agreedAmountInr)}
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${p.id}`)}
                  className="min-h-[40px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap"
                >
                  Open Workspace
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== PROJECT WORKSPACE (FR-16..FR-19, FR-21..FR-24) ====================
export const ProjectWorkspacePage: React.FC<{
  projectId: number;
  navigate: (path: string) => void;
}> = ({ projectId, navigate }) => {
  const { user, toast, refreshSession } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Submit work form (Freelancer)
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [projectLinks, setProjectLinks] = useState('');
  const [subFiles, setSubFiles] = useState<Array<{ name: string; url: string }>>([]);

  // Revision modal (Client)
  const [revSub, setRevSub] = useState<any>(null);
  const [revisionNotes, setRevisionNotes] = useState('');

  // Payment modal (Client)
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'Simulated Online' | 'Direct Payment'>('Simulated Online');
  const [payNote, setPayNote] = useState('');

  // Review form (Client)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Cancel confirm
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest(`/projects/${projectId}`)
      .then((d) => setData(d))
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [projectId]);

  if (loading) return <LoadingRows count={5} />;
  if (!data?.project) {
    return (
      <EmptyState
        title="Workspace unavailable"
        description="You may not have permission to view this project or it does not exist."
        actionLabel="Back to Projects"
        onAction={() => navigate('/projects')}
      />
    );
  }

  const { project, client, freelancer, activities, submissions, payments, review } = data;
  const isFreelancer = user?.id === project.freelancerId;
  const isClient = user?.id === project.clientId;
  const latestPayment = payments[0] || null;

  const handleStartWork = async () => {
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/status`, {
        method: 'PATCH',
        body: { status: 'In Progress', note: 'Started work on deliverables.' },
      });
      toast('Project marked In Progress.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelProject = async () => {
    setBusy(true);
    try {
      const res = await apiRequest(`/projects/${project.id}/status`, {
        method: 'PATCH',
        body: { status: 'Cancelled' },
      });
      toast(
        res.mutualCancellationPending
          ? 'Mutual cancellation requested. Waiting for the other party to confirm.'
          : 'Project cancelled.',
        'info'
      );
      setCancelOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDeliveryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setSubFiles((prev) => [...prev, up]);
      toast(`Uploaded ${up.name}`, 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/submissions`, {
        method: 'POST',
        body: { deliveryNotes, projectLinks, files: subFiles },
      });
      toast('Work submitted for client review.', 'success');
      setSubModalOpen(false);
      setDeliveryNotes('');
      setProjectLinks('');
      setSubFiles([]);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveSubmission = async (subId: number) => {
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/submissions/${subId}/review`, {
        method: 'POST',
        body: { decision: 'approve' },
      });
      toast('Work approved! Proceed to payment confirmation to complete the project.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revSub) return;
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/submissions/${revSub.id}/review`, {
        method: 'POST',
        body: { decision: 'request_revision', revisionNotes },
      });
      toast('Revision request sent to freelancer.', 'info');
      setRevSub(null);
      setRevisionNotes('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/payments`, {
        method: 'POST',
        body: { method: payMethod, referenceNote: payNote },
      });
      toast(
        payMethod === 'Simulated Online'
          ? 'Demo online payment settled! Project marked Completed.'
          : 'Direct payment marked sent. Waiting for freelancer receipt confirmation.',
        'success'
      );
      setPayModalOpen(false);
      setPayNote('');
      load();
      refreshSession();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDirectReceipt = async (paymentId: number) => {
    setBusy(true);
    try {
      await apiRequest(`/payments/${paymentId}/confirm`, { method: 'POST' });
      toast('Payment receipt confirmed! Project is now Completed.', 'success');
      load();
      refreshSession();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/projects/${project.id}/review`, {
        method: 'POST',
        body: { rating: reviewRating, comment: reviewComment },
      });
      toast('Thank you! Your review has been published.', 'success');
      setReviewComment('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(user?.role === 'admin' ? '/admin/projects' : '/projects')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/messages')}
            className="min-h-[40px] px-3.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Open Messages</span>
          </button>
          {user?.role !== 'admin' && (
            <button
              type="button"
              onClick={() => navigate(`/complaints?projectId=${project.id}`)}
              className="min-h-[40px] px-3.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Report Issue</span>
            </button>
          )}
        </div>
      </div>

      {/* Header Overview Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 mb-1.5">
              <span className="font-mono-num font-semibold text-slate-800">{project.projectCode}</span>
              <span>·</span>
              <StatusText status={project.status} />
              <span>·</span>
              <span>Payment: {latestPayment ? latestPayment.status : 'Pending'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">{project.title}</h2>
          </div>

          <div className="md:text-right shrink-0">
            <p className="text-2xl font-display font-bold font-mono-num text-slate-900">
              {formatInr(project.agreedAmountInr)}
            </p>
            <p className="text-xs text-slate-500">Agreed Deadline: {formatDate(project.deadline)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div>
            <p className="text-xs text-slate-500">Client</p>
            <p className="font-medium text-slate-900">
              {client?.fullName} {client?.organization ? `· ${client.organization}` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Assigned Student Freelancer</p>
            <button
              type="button"
              onClick={() => navigate(`/freelancers/${project.freelancerId}`)}
              className="font-medium text-blue-700 hover:underline"
            >
              {freelancer?.fullName}
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-1">Agreed Requirements</p>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{project.requirements}</p>
        </div>

        {/* Role Action Strip */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5">
          {isFreelancer && ['Accepted', 'Revision Requested'].includes(project.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartWork}
              className="min-h-[42px] px-4 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg"
            >
              Mark In Progress
            </button>
          )}

          {isFreelancer && ['Accepted', 'In Progress', 'Revision Requested'].includes(project.status) && (
            <button
              type="button"
              onClick={() => setSubModalOpen(true)}
              className="min-h-[42px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>{submissions.length > 0 ? 'Submit Revised Work' : 'Submit Completed Work'}</span>
            </button>
          )}

          {isClient && project.status === 'Approved' && (!latestPayment || !['Paid', 'Awaiting Confirmation'].includes(latestPayment.status)) && (
            <button
              type="button"
              onClick={() => setPayModalOpen(true)}
              className="min-h-[42px] px-5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <CreditCard className="w-4 h-4" />
              <span>Record / Pay {formatInr(project.agreedAmountInr)}</span>
            </button>
          )}

          {isFreelancer && latestPayment?.status === 'Awaiting Confirmation' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleConfirmDirectReceipt(latestPayment.id)}
              className="min-h-[42px] px-5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Receipt of {formatInr(latestPayment.amountInr)}</span>
            </button>
          )}

          {!['Completed', 'Cancelled', 'Rejected'].includes(project.status) && (isClient || isFreelancer) && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="min-h-[42px] px-4 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg"
            >
              {project.cancelRequestedBy && project.cancelRequestedBy !== user?.id
                ? 'Confirm Mutual Cancellation'
                : 'Request Cancellation'}
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Submissions + Payment/Review vs Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Work Submissions History (FR-18 & FR-19) */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-display font-semibold text-slate-900 mb-4">
              Work Submissions ({submissions.length})
            </h3>
            {submissions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No deliverables submitted yet. The assigned freelancer can upload files and links once ready.
              </p>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub: any) => (
                  <div key={sub.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-display font-semibold text-slate-900">
                        Submission v{sub.versionNumber}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <StatusText status={sub.reviewStatus} />
                        <span>·</span>
                        <span>{formatDateTime(sub.createdAt)}</span>
                      </div>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-line">{sub.deliveryNotes}</p>

                    {sub.projectLinks?.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {sub.projectLinks.map((l: string, i: number) => (
                          <a
                            key={i}
                            href={l}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                          >
                            <span>{l}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}

                    {sub.files?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {sub.files.map((f: any, i: number) => (
                          <a
                            key={i}
                            href={f.url}
                            download={f.name}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-medium text-slate-800 hover:bg-slate-100"
                          >
                            <Download className="w-3.5 h-3.5 text-slate-500" />
                            <span>{f.name}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {sub.revisionNotes && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                        <strong>Client Revision Instructions:</strong> {sub.revisionNotes}
                      </div>
                    )}

                    {isClient && sub.reviewStatus === 'Pending Review' && project.status === 'Submitted' && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApproveSubmission(sub.id)}
                          className="min-h-[40px] px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg"
                        >
                          Approve Work
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRevSub(sub);
                            setRevisionNotes('');
                          }}
                          className="min-h-[40px] px-4 border border-amber-300 text-amber-900 hover:bg-amber-50 text-xs font-medium rounded-lg"
                        >
                          Request Revisions
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Records for this Project */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-display font-semibold text-slate-900 mb-3">Payment Records</h3>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-500">
                Payment can be initiated by the client once submitted work is approved.
              </p>
            ) : (
              <div className="space-y-3">
                {payments.map((pay: any) => (
                  <div key={pay.id} className="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono-num font-semibold text-slate-900">{pay.transactionId}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {pay.method} · {pay.referenceNote || 'Recorded transaction'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{formatDateTime(pay.paidAt || pay.createdAt)}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-base font-mono-num font-bold text-slate-900">{formatInr(pay.amountInr)}</p>
                      <StatusText status={pay.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rating & Review Section (FR-24) */}
          {project.status === 'Completed' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-display font-semibold text-slate-900 mb-3">Client Rating & Review</h3>
              {review ? (
                <div>
                  <div className="flex items-center gap-1 text-amber-500 mb-2">
                    {Array.from({ length: review.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-500" />
                    ))}
                    <span className="text-xs font-mono-num text-slate-600 ml-1">{review.rating}.0 / 5</span>
                  </div>
                  <p className="text-sm text-slate-700">{review.comment}</p>
                  <p className="text-xs text-slate-400 mt-1">Submitted {formatDate(review.createdAt)}</p>
                </div>
              ) : isClient ? (
                <form onSubmit={handleSubmitReview} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Star Rating</label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= reviewRating ? 'text-amber-500 fill-amber-500' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Written Review</label>
                    <textarea
                      required
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share your feedback on communication, quality, and timeliness..."
                      className="w-full p-3 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg"
                  >
                    Publish Review
                  </button>
                </form>
              ) : (
                <p className="text-sm text-slate-500">Waiting for client review.</p>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Activity History */}
        <div className="lg:col-span-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-display font-semibold text-slate-900 mb-4">Activity History</h3>
            <div className="space-y-4">
              {activities.map((a: any) => (
                <div key={a.id} className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{a.toStatus}</span>
                    <span className="text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.note}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">by {a.actorName}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Submit Work Modal */}
      <Modal open={subModalOpen} title="Submit Completed Work" onClose={() => setSubModalOpen(false)}>
        <form onSubmit={handleSubmitWork} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Notes</label>
            <textarea
              required
              rows={4}
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              placeholder="Summarize completed deliverables, instructions, or changes made for this version..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project / Preview Links (one per line)</label>
            <textarea
              rows={2}
              value={projectLinks}
              onChange={(e) => setProjectLinks(e.target.value)}
              placeholder="https://figma.com/... or https://github.com/..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Attach Deliverable Files</label>
            <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Paperclip className="w-4 h-4" />
              <span>Upload Completed File</span>
              <input type="file" onChange={handleUploadDeliveryFile} className="hidden" />
            </label>
            {subFiles.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {subFiles.map((f, i) => (
                  <li key={i}>• {f.name}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setSubModalOpen(false)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 bg-blue-700 text-white rounded-lg text-sm font-medium">
              {busy ? 'Submitting...' : 'Submit Work'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Request Revision Modal */}
      <Modal open={!!revSub} title="Request Revisions" onClose={() => setRevSub(null)}>
        <form onSubmit={handleRequestRevision} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Revision Instructions</label>
            <textarea
              required
              rows={4}
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              placeholder="Detail the exact changes needed before final approval..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setRevSub(null)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 bg-amber-700 text-white rounded-lg text-sm font-medium">
              Send Revision Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Demo Payment Confirmation Modal (FR-21..FR-23) */}
      <Modal open={payModalOpen} title="Confirm Project Payment (INR)" onClose={() => setPayModalOpen(false)}>
        <form onSubmit={handlePay} className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <span className="text-xs text-slate-600">Agreed Project Amount</span>
            <span className="text-xl font-display font-bold font-mono-num text-slate-900">
              {formatInr(project.agreedAmountInr)}
            </span>
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">Payment Method (Demo)</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['Simulated Online', 'Direct Payment'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`p-3.5 text-left rounded-lg border text-xs transition-colors ${
                    payMethod === m ? 'border-blue-700 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <p className="font-semibold">{m}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    {m === 'Simulated Online'
                      ? 'Instantly marks Paid & completes project'
                      : 'Marks sent; freelancer confirms receipt'}
                  </p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reference / UPI Note (optional)</label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={payMethod === 'Direct Payment' ? 'e.g. UPI Ref #9928140' : 'Optional demo transaction note'}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setPayModalOpen(false)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium">
              {busy ? 'Processing...' : payMethod === 'Simulated Online' ? 'Pay Now (Demo)' : 'Mark Payment Sent'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        title="Project Cancellation"
        message="Active projects require mutual agreement or administrator intervention to cancel. Confirm to submit or finalize cancellation?"
        confirmLabel="Confirm Cancellation"
        destructive
        loading={busy}
        onConfirm={handleCancelProject}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
};

// ==================== INTERNAL MESSAGING (FR-20) ====================
export const MessagesPage: React.FC = () => {
  const { user, toast, refreshSession } = useAuth();
  const [convs, setConvs] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadConvs = () => {
    apiRequest('/conversations')
      .then((d) => {
        const list = d.conversations || [];
        setConvs(list);
        if (!selectedId && list.length > 0 && window.innerWidth >= 768) {
          setSelectedId(list[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadMsgs = (convId: number) => {
    apiRequest(`/conversations/${convId}/messages`)
      .then((d) => {
        setMsgs(d.messages || []);
        refreshSession();
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConvs();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    loadMsgs(selectedId);
    const interval = setInterval(() => {
      loadMsgs(selectedId);
      loadConvs();
    }, 8000);
    return () => clearInterval(interval);
  }, [selectedId]);

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setAttachment(up);
      toast(`Attached ${up.name}`, 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || (!text.trim() && !attachment)) return;
    setSending(true);
    try {
      await apiRequest(`/conversations/${selectedId}/messages`, {
        method: 'POST',
        body: {
          body: text,
          attachmentName: attachment?.name || '',
          attachmentUrl: attachment?.url || '',
        },
      });
      setText('');
      setAttachment(null);
      loadMsgs(selectedId);
      loadConvs();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const activeConv = convs.find((c) => c.id === selectedId);

  if (loading) return <LoadingRows count={4} />;
  if (convs.length === 0) {
    return (
      <EmptyState
        title="No conversations yet"
        description="Start a conversation from any freelancer profile, service request, or project workspace."
      />
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
      {/* Conversation List */}
      <div className={`md:col-span-4 border-r border-slate-200 divide-y divide-slate-100 ${selectedId ? 'hidden md:block' : 'block'}`}>
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <p className="text-xs font-semibold text-slate-700">Conversations ({convs.length})</p>
        </div>
        {convs.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
              selectedId === c.id ? 'bg-blue-50/60' : ''
            }`}
          >
            <Avatar name={c.otherUser?.fullName || 'User'} src={c.otherUser?.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 truncate">{c.otherUser?.fullName}</span>
                {c.unreadCount > 0 && (
                  <span className="font-mono-num text-[11px] font-semibold text-blue-700">{c.unreadCount}</span>
                )}
              </div>
              {c.projectCode && <p className="text-[11px] font-mono-num text-slate-500">{c.projectCode}</p>}
              <p className="text-xs text-slate-600 truncate mt-0.5">{c.lastMessage || 'No messages yet'}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Active Chat Pane */}
      <div className={`md:col-span-8 flex flex-col ${selectedId ? 'flex' : 'hidden md:flex'}`}>
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
            Select a conversation to view messages.
          </div>
        ) : (
          <>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="md:hidden min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-lg text-slate-600"
                aria-label="Back to list"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <Avatar name={activeConv.otherUser?.fullName} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-display font-semibold text-slate-900 truncate">
                  {activeConv.otherUser?.fullName}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {activeConv.projectTitle ? `${activeConv.projectCode} · ${activeConv.projectTitle}` : activeConv.otherUser?.role}
                </p>
              </div>
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px] bg-[#FAFAFA]">
              {msgs.map((m) => {
                const mine = m.senderId === user?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
                        mine ? 'bg-blue-700 text-white' : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      {m.attachmentUrl && (
                        <a
                          href={m.attachmentUrl}
                          download={m.attachmentName}
                          className={`mt-2 inline-flex items-center gap-1.5 text-xs underline ${
                            mine ? 'text-blue-100' : 'text-blue-700'
                          }`}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{m.attachmentName || 'Download attachment'}</span>
                        </a>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 px-1">
                      {formatDateTime(m.createdAt)} {mine && m.isRead ? '· Read' : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSend} className="p-3 border-t border-slate-200 bg-white space-y-2">
              {attachment && (
                <div className="text-xs text-blue-700 flex items-center justify-between bg-blue-50 px-3 py-1.5 rounded-md">
                  <span className="truncate">Attached: {attachment.name}</span>
                  <button type="button" onClick={() => setAttachment(null)} className="text-slate-500 hover:text-slate-900 ml-2">
                    Remove
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
                  aria-label="Attach file"
                >
                  <Paperclip className="w-4 h-4" />
                  <input type="file" onChange={handleAttach} className="hidden" />
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 min-h-[44px] px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

// ==================== PAYMENTS / EARNINGS LEDGER (FR-22) ====================
export const PaymentsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/payments')
      .then((d) => setList(d.payments || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const paidTotal = list.filter((p) => p.status === 'Paid').reduce((s, p) => s + p.amountInr, 0);
  const awaitingTotal = list.filter((p) => p.status === 'Awaiting Confirmation').reduce((s, p) => s + p.amountInr, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {user?.role === 'freelancer' ? 'Total Confirmed Earnings' : 'Total Confirmed Payments'}
          </p>
          <p className="text-2xl font-display font-bold font-mono-num text-slate-900 mt-1">
            {formatInr(paidTotal)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Awaiting Confirmation</p>
          <p className="text-2xl font-display font-bold font-mono-num text-amber-700 mt-1">
            {formatInr(awaitingTotal)}
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No payment transactions recorded yet"
          description="Completed or approved projects settled via Simulated Online or Direct Payment will appear here."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4 font-medium">Transaction ID</th>
                <th className="py-3 px-4 font-medium">Project</th>
                <th className="py-3 px-4 font-medium">{user?.role === 'freelancer' ? 'Client' : 'Freelancer'}</th>
                <th className="py-3 px-4 font-medium">Method</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-700">{p.transactionId}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${p.projectId}`)}
                      className="font-medium text-blue-700 hover:underline text-left"
                    >
                      {p.projectTitle}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {user?.role === 'freelancer' ? p.clientName : p.freelancerName}
                  </td>
                  <td className="py-3 px-4 text-slate-600 text-xs">{p.method}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                    {formatInr(p.amountInr)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={p.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500">{formatDate(p.paidAt || p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ==================== NOTIFICATIONS PAGE (FR-25) ====================
export const NotificationsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { refreshSession, toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/notifications')
      .then((d) => setList(d.notifications || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {});
    toast('All notifications marked as read.', 'info');
    load();
    refreshSession();
  };

  const openNotif = async (n: any) => {
    await apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
    refreshSession();
    navigate(n.linkPath || '/');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={markAllRead}
          className="min-h-[40px] px-4 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700"
        >
          Mark All as Read
        </button>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : list.length === 0 ? (
        <EmptyState title="No notifications" description="Platform updates and project alerts will appear here." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => openNotif(n)}
              className={`w-full text-left p-4 hover:bg-slate-50 flex items-start justify-between gap-4 ${
                !n.isRead ? 'bg-blue-50/40' : ''
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">{formatDateTime(n.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== PROFILE MANAGEMENT (FR-04) ====================
export const ProfileSettingsPage: React.FC = () => {
  const { user, freelancerProfile, refreshSession, toast } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [bio, setBio] = useState(freelancerProfile?.bio || user?.bio || '');

  // Freelancer fields
  const [professionalTitle, setProfessionalTitle] = useState(freelancerProfile?.professionalTitle || '');
  const [collegeName, setCollegeName] = useState(freelancerProfile?.collegeName || '');
  const [department, setDepartment] = useState(freelancerProfile?.department || '');
  const [academicYear, setAcademicYear] = useState(freelancerProfile?.academicYear || '3rd Year');
  const [experienceLevel, setExperienceLevel] = useState(freelancerProfile?.experienceLevel || 'Intermediate');
  const [availability, setAvailability] = useState(freelancerProfile?.availability || 'Available');
  const [startingPriceInr, setStartingPriceInr] = useState(String(freelancerProfile?.startingPriceInr || 1500));
  const [skillsCsv, setSkillsCsv] = useState((freelancerProfile?.skills || []).join(', '));
  const [linksText, setLinksText] = useState((freelancerProfile?.portfolioLinks || []).join('\n'));
  const [saving, setSaving] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setAvatarUrl(up.url);
      toast('Profile photo uploaded. Click Save Profile to apply.', 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: {
          fullName,
          phone,
          avatarUrl,
          organization,
          bio,
          professionalTitle,
          collegeName,
          department,
          academicYear,
          experienceLevel,
          availability,
          startingPriceInr: Number(startingPriceInr),
          skillNames: String(skillsCsv)
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean),
          portfolioLinks: String(linksText)
            .split('\n')
            .map((u: string) => u.trim())
            .filter(Boolean),
        },
      });
      await refreshSession();
      toast('Profile saved successfully.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar name={fullName || user?.fullName || 'U'} src={avatarUrl} size="lg" />
          <label className="min-h-[42px] px-4 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>Upload Profile Picture</span>
            <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleAvatarUpload} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {user?.role === 'client' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Organization / Company</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        {user?.role === 'freelancer' && (
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-sm font-display font-semibold text-slate-900">Freelancer Details</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Professional Title</label>
              <input
                type="text"
                value={professionalTitle}
                onChange={(e) => setProfessionalTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">College Name</label>
                <input
                  type="text"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Experience Level</label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Availability</label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="Available">Available</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Busy">Busy</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Starting Price (INR ₹)</label>
                <input
                  type="number"
                  min="0"
                  value={startingPriceInr}
                  onChange={(e) => setStartingPriceInr(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Skills (comma-separated)</label>
              <input
                type="text"
                value={skillsCsv}
                onChange={(e) => setSkillsCsv(e.target.value)}
                placeholder="React, TypeScript, Figma, Python"
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Portfolio Links (one per line)</label>
              <textarea
                rows={2}
                value={linksText}
                onChange={(e) => setLinksText(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-6 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
};

// ==================== USER COMPLAINTS / REPORT ISSUE (FR-29) ====================
export const ComplaintsPage: React.FC<{ initialProjectId?: string }> = ({ initialProjectId = '' }) => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [category, setCategory] = useState('Project dispute');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(initialProjectId);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    apiRequest('/my/complaints')
      .then((d) => setList(d.complaints || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/complaints', {
        method: 'POST',
        body: {
          category,
          subject,
          description,
          projectId: projectId ? Number(projectId) : null,
        },
      });
      toast('Complaint submitted to platform administrators.', 'success');
      setSubject('');
      setDescription('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-display font-semibold text-slate-900 mb-1">Report an Issue</h2>
        <p className="text-xs text-slate-500 mb-4">
          Administrators review all complaints and update resolution notes directly here.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="Fraudulent profile">Fraudulent profile</option>
              <option value="Inappropriate behaviour">Inappropriate behaviour</option>
              <option value="Project dispute">Project dispute</option>
              <option value="Payment issue">Payment issue</option>
              <option value="Unsatisfactory work">Unsatisfactory work</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the issue"
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Related Project ID (optional)</label>
            <input
              type="number"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="Numeric project ID if applicable"
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Detailed Description</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg"
          >
            {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3">
        <h2 className="text-base font-display font-semibold text-slate-900">Your Submitted Reports ({list.length})</h2>
        {list.length === 0 ? (
          <EmptyState title="No reports filed" description="Any issues you report to administrators will appear here." />
        ) : (
          list.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>{c.category}</span>
                <StatusText status={c.status} />
              </div>
              <h3 className="text-sm font-display font-semibold text-slate-900">{c.subject}</h3>
              <p className="text-sm text-slate-600">{c.description}</p>
              {c.resolutionNotes && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <strong>Admin Resolution Note:</strong> {c.resolutionNotes}
                </div>
              )}
              <p className="text-[11px] text-slate-400">Submitted {formatDateTime(c.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
