import React, { useEffect, useState } from 'react';
import { Eye, Plus, Search, Star } from 'lucide-react';
import {
  apiRequest,
  fetchProtectedBlobUrl,
  formatDate,
  formatDateTime,
  formatInr,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, EmptyState, LoadingRows, Modal, StatusText } from '../components/UI';

// ==================== ADMIN DASHBOARD ====================
export const AdminDashboardPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/dashboard/admin')
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingRows count={5} />;
  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Registered Users', value: s.totalUsers ?? 0, sub: `${s.totalFreelancers ?? 0} students · ${s.totalClients ?? 0} clients` },
          { label: 'Pending Verifications', value: s.pendingVerifications ?? 0, sub: 'Awaiting student ID review' },
          { label: 'Active Projects', value: s.activeProjects ?? 0, sub: `${s.completedProjects ?? 0} completed` },
          { label: 'Recorded Transaction Value', value: formatInr(s.totalTransactionValueInr), sub: `${s.openComplaints ?? 0} open complaints` },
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
          onClick={() => navigate('/admin/verifications')}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg"
        >
          Review Verifications ({s.pendingVerifications ?? 0})
        </button>
        <button
          type="button"
          onClick={() => navigate('/admin/complaints')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Manage Complaints ({s.openComplaints ?? 0})
        </button>
        <button
          type="button"
          onClick={() => navigate('/admin/users')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Manage Users
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-display font-semibold text-slate-900">Recent Platform Project Activity</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {(data?.recentActivity || []).length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No recent activity.</p>
          ) : (
            data.recentActivity.map((a: any) => (
              <div key={a.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {a.projectTitle} <span className="text-slate-400 font-normal">→ {a.toStatus}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{a.note}</p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {a.actorName} · {formatDateTime(a.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== ADMIN STUDENT VERIFICATIONS (FR-27) ====================
export const AdminVerificationsPage: React.FC = () => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'Pending' | 'All'>('Pending');
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/verifications')
      .then((d) => setList(d.verifications || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const viewIdCard = async (verId: number) => {
    try {
      const url = await fetchProtectedBlobUrl(`/verifications/${verId}/id-card`);
      setIdPreviewUrl(url);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const approve = async (verId: number) => {
    setBusy(true);
    try {
      await apiRequest(`/admin/verifications/${verId}`, {
        method: 'PATCH',
        body: { decision: 'approve' },
      });
      toast('Student account verified and notified.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/verifications/${rejectTarget.id}`, {
        method: 'PATCH',
        body: { decision: 'reject', rejectionReason: reason },
      });
      toast('Verification rejected with feedback sent to student.', 'info');
      setRejectTarget(null);
      setReason('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const shown = filter === 'Pending' ? list.filter((v) => v.status === 'Pending') : list;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(['Pending', 'All'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[38px] px-3.5 text-xs font-medium rounded-md ${
              filter === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {tab === 'Pending'
              ? `Pending (${list.filter((v) => v.status === 'Pending').length})`
              : `All Requests (${list.length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : shown.length === 0 ? (
        <EmptyState
          title="No pending verification requests"
          description="All student ID submissions have been reviewed."
        />
      ) : (
        <div className="space-y-4">
          {shown.map((v) => (
            <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <StatusText status={v.status} />
                    <span>·</span>
                    <span>Submitted {formatDate(v.createdAt)}</span>
                  </div>
                  <h3 className="text-base font-display font-semibold text-slate-900">
                    {v.studentName} <span className="text-xs font-normal text-slate-500">({v.studentEmail})</span>
                  </h3>
                  <p className="text-sm text-slate-700 mt-1">
                    {v.collegeName} · {v.department} · {v.academicYear}
                  </p>
                  <p className="text-xs font-mono-num text-slate-600 mt-0.5">Student ID: {v.studentIdNumber}</p>
                  {v.rejectionReason && (
                    <p className="text-xs text-red-700 mt-1.5">Rejection note: {v.rejectionReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {v.idCardPath && (
                    <button
                      type="button"
                      onClick={() => viewIdCard(v.id)}
                      className="min-h-[40px] px-3.5 border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect ID Card</span>
                    </button>
                  )}
                  {v.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => approve(v.id)}
                        className="min-h-[40px] px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(v);
                          setReason('');
                        }}
                        className="min-h-[40px] px-4 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!idPreviewUrl} title="Private Student ID Inspection" onClose={() => setIdPreviewUrl(null)} maxWidth="max-w-2xl">
        {idPreviewUrl && (
          <img src={idPreviewUrl} alt="Uploaded student ID card" className="w-full rounded-lg border border-slate-200" />
        )}
      </Modal>

      <Modal open={!!rejectTarget} title="Reject Student Verification" onClose={() => setRejectTarget(null)}>
        <form onSubmit={submitReject} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rejection Reason (shown to student)</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Uploaded ID image is blurry or missing academic year."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setRejectTarget(null)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 bg-red-700 text-white rounded-lg text-sm font-medium">
              Confirm Rejection
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ==================== ADMIN USERS MANAGEMENT (FR-26) ====================
export const AdminUsersPage: React.FC = () => {
  const { toast } = useAuth();
  const [usersList, setUsersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [targetUser, setTargetUser] = useState<any>(null);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/users')
      .then((d) => setUsersList(d.users || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleStatus = async () => {
    if (!targetUser) return;
    const next = targetUser.status === 'suspended' ? 'active' : 'suspended';
    try {
      await apiRequest(`/admin/users/${targetUser.id}/status`, {
        method: 'PATCH',
        body: { status: next },
      });
      toast(`Account ${next === 'suspended' ? 'suspended' : 'reactivated'}.`, 'success');
      setTargetUser(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filtered = usersList.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      return u.fullName.toLowerCase().includes(s) || u.email.toLowerCase().includes(s);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full min-h-[44px] pl-10 pr-4 border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-h-[44px] px-3 border border-slate-200 rounded-lg text-sm bg-white"
        >
          <option value="">All Roles</option>
          <option value="freelancer">Freelancers</option>
          <option value="client">Clients</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Verification</th>
                <th className="py-3 px-4 font-medium">Account Status</th>
                <th className="py-3 px-4 font-medium">Joined</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-700">{u.role}</td>
                  <td className="py-3 px-4">
                    {u.role === 'freelancer' ? <StatusText status={u.verificationStatus} /> : <span className="text-xs text-slate-400">—</span>}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={u.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                  <td className="py-3 px-4 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => setTargetUser(u)}
                        className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border ${
                          u.status === 'suspended'
                            ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            : 'border-red-200 text-red-700 hover:bg-red-50'
                        }`}
                      >
                        {u.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!targetUser}
        title={targetUser?.status === 'suspended' ? 'Reactivate User Account' : 'Suspend User Account'}
        message={
          targetUser?.status === 'suspended'
            ? `Restore full platform access for ${targetUser?.fullName}?`
            : `Suspend ${targetUser?.fullName}? Suspended users are immediately blocked from all protected features.`
        }
        confirmLabel={targetUser?.status === 'suspended' ? 'Reactivate' : 'Suspend Account'}
        destructive={targetUser?.status !== 'suspended'}
        onConfirm={toggleStatus}
        onCancel={() => setTargetUser(null)}
      />
    </div>
  );
};

// ==================== ADMIN SERVICES MODERATION (FR-28) ====================
export const AdminServicesPage: React.FC = () => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/services')
      .then((d) => setList(d.services || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleHide = async (svc: any) => {
    const next = svc.status === 'hidden_by_admin' ? 'published' : 'hidden_by_admin';
    try {
      await apiRequest(`/admin/services/${svc.id}/moderate`, { method: 'PATCH', body: { status: next } });
      toast(`Service ${next === 'hidden_by_admin' ? 'hidden from marketplace' : 'restored'}.`, 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={4} />;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[680px]">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/70">
            <th className="py-3 px-4 font-medium">Service</th>
            <th className="py-3 px-4 font-medium">Freelancer</th>
            <th className="py-3 px-4 font-medium">Category</th>
            <th className="py-3 px-4 font-medium text-right">Price</th>
            <th className="py-3 px-4 font-medium">Status</th>
            <th className="py-3 px-4 font-medium text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {list.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="py-3 px-4 font-medium text-slate-900 max-w-xs truncate">{s.title}</td>
              <td className="py-3 px-4 text-slate-700">{s.freelancerName}</td>
              <td className="py-3 px-4 text-xs text-slate-600">{s.categoryName}</td>
              <td className="py-3 px-4 text-right font-mono-num">{formatInr(s.priceInr)}</td>
              <td className="py-3 px-4">
                <StatusText status={s.status} />
              </td>
              <td className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => toggleHide(s)}
                  className="min-h-[36px] px-3 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-700"
                >
                  {s.status === 'hidden_by_admin' ? 'Restore' : 'Hide Service'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ==================== ADMIN CATEGORIES MANAGEMENT (FR-28) ====================
export const AdminCategoriesPage: React.FC = () => {
  const { toast } = useAuth();
  const [cats, setCats] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/categories')
      .then((d) => setCats(d.categories || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories', { method: 'POST', body: { name, description } });
      toast('Category created.', 'success');
      setName('');
      setDescription('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleActive = async (c: any) => {
    try {
      await apiRequest(`/admin/categories/${c.id}`, {
        method: 'PATCH',
        body: { isActive: !c.isActive },
      });
      toast('Category updated.', 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          className="min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm flex-1"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm flex-1"
        />
        <button
          type="submit"
          className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </form>

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {cats.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">{c.description}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusText status={c.isActive ? 'Active' : 'Hidden'} />
                <button
                  type="button"
                  onClick={() => toggleActive(c)}
                  className="min-h-[36px] px-3 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  {c.isActive ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== ADMIN JOBS MODERATION ====================
export const AdminJobsPage: React.FC = () => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/jobs')
      .then((d) => setList(d.jobs || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const setJobStatus = async (id: number, status: string) => {
    try {
      await apiRequest(`/admin/jobs/${id}/moderate`, { method: 'PATCH', body: { status } });
      toast(`Job status set to ${status}.`, 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={4} />;

  return (
    <div className="space-y-3">
      {list.map((j) => (
        <div key={j.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <span>{j.categoryName}</span>
              <span>·</span>
              <span>Client: {j.clientName}</span>
              <span>·</span>
              <StatusText status={j.status} />
            </div>
            <h3 className="text-sm font-display font-semibold text-slate-900">{j.title}</h3>
            <p className="text-xs font-mono-num text-slate-600 mt-0.5">
              Budget {formatInr(j.budgetInr)} · Deadline {formatDate(j.deadline)}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            {j.status !== 'Hidden' && (
              <button
                type="button"
                onClick={() => setJobStatus(j.id, 'Hidden')}
                className="min-h-[38px] px-3 text-xs font-medium border border-red-200 text-red-700 hover:bg-red-50 rounded-lg"
              >
                Hide
              </button>
            )}
            {j.status === 'Hidden' && (
              <button
                type="button"
                onClick={() => setJobStatus(j.id, 'Open')}
                className="min-h-[38px] px-3 text-xs font-medium border border-emerald-200 text-emerald-700 hover:bg-emerald-50 rounded-lg"
              >
                Restore Open
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

// ==================== ADMIN PROJECTS MONITORING ====================
export const AdminProjectsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [overrideProj, setOverrideProj] = useState<any>(null);
  const [nextStatus, setNextStatus] = useState('In Progress');
  const [note, setNote] = useState('');

  const load = () => {
    setLoading(true);
    apiRequest('/projects')
      .then((d) => setList(d.projects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const submitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideProj) return;
    try {
      await apiRequest(`/projects/${overrideProj.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, note: note || `Admin status override to ${nextStatus}.` },
      });
      toast('Project status updated by administrator.', 'success');
      setOverrideProj(null);
      setNote('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={4} />;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[740px]">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/70">
              <th className="py-3 px-4 font-medium">Code</th>
              <th className="py-3 px-4 font-medium">Project</th>
              <th className="py-3 px-4 font-medium">Client / Student</th>
              <th className="py-3 px-4 font-medium text-right">Amount</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-mono-num text-xs text-slate-700">{p.projectCode}</td>
                <td className="py-3 px-4 font-medium text-slate-900">{p.title}</td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  {p.clientName} → {p.freelancerName}
                </td>
                <td className="py-3 px-4 text-right font-mono-num font-semibold">{formatInr(p.agreedAmountInr)}</td>
                <td className="py-3 px-4">
                  <StatusText status={p.status} />
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => navigate(`/projects/${p.id}`)}
                    className="min-h-[34px] px-2.5 text-xs font-medium text-blue-700 hover:underline"
                  >
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverrideProj(p);
                      setNextStatus(p.status);
                    }}
                    className="min-h-[34px] px-2.5 text-xs font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50"
                  >
                    Override
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!overrideProj} title={`Admin Status Override: ${overrideProj?.projectCode || ''}`} onClose={() => setOverrideProj(null)}>
        <form onSubmit={submitOverride} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Status</label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {['Accepted', 'In Progress', 'Submitted', 'Revision Requested', 'Approved', 'Completed', 'Cancelled'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Admin Intervention Note</label>
            <textarea
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document reason for admin status change..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setOverrideProj(null)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" className="min-h-[44px] px-5 bg-blue-700 text-white rounded-lg text-sm font-medium">
              Apply Override
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ==================== ADMIN REVIEWS MODERATION (FR-28) ====================
export const AdminReviewsPage: React.FC = () => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/admin/reviews')
      .then((d) => setList(d.reviews || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleHide = async (r: any) => {
    try {
      await apiRequest(`/admin/reviews/${r.id}/moderate`, {
        method: 'PATCH',
        body: { isHidden: !r.isHidden },
      });
      toast(`Review ${!r.isHidden ? 'hidden' : 'restored'} and freelancer average rating recalculated.`, 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={3} />;
  if (list.length === 0) return <EmptyState title="No reviews yet" description="Client reviews will appear here for moderation." />;

  return (
    <div className="space-y-3">
      {list.map((r) => (
        <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="inline-flex items-center gap-1 font-mono-num text-amber-600">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {r.rating}.0
              </span>
              <span>·</span>
              <span>
                {r.clientName} → {r.freelancerName}
              </span>
              <span>·</span>
              <StatusText status={r.isHidden ? 'Hidden' : 'Published'} />
            </div>
            <p className="text-xs font-medium text-slate-700">{r.projectTitle}</p>
            <p className="text-sm text-slate-800 mt-1">{r.comment}</p>
          </div>
          <button
            type="button"
            onClick={() => toggleHide(r)}
            className="min-h-[38px] px-3.5 border border-slate-200 hover:bg-slate-50 text-xs font-medium rounded-lg shrink-0"
          >
            {r.isHidden ? 'Unhide Review' : 'Hide Review'}
          </button>
        </div>
      ))}
    </div>
  );
};

// ==================== ADMIN COMPLAINTS MANAGEMENT (FR-29) ====================
export const AdminComplaintsPage: React.FC = () => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [status, setStatus] = useState('Under Review');
  const [notes, setNotes] = useState('');

  const load = () => {
    setLoading(true);
    apiRequest('/admin/complaints')
      .then((d) => setList(d.complaints || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiRequest(`/admin/complaints/${editing.id}`, {
        method: 'PATCH',
        body: { status, resolutionNotes: notes },
      });
      toast('Complaint updated and reporter notified.', 'success');
      setEditing(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={3} />;
  if (list.length === 0) return <EmptyState title="No complaints" description="All user reports and disputes appear here." />;

  return (
    <div className="space-y-4">
      {list.map((c) => (
        <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                <span>{c.category}</span>
                <span>·</span>
                <span>Reporter: {c.reporterName}</span>
                <span>·</span>
                <StatusText status={c.status} />
              </div>
              <h3 className="text-base font-display font-semibold text-slate-900">{c.subject}</h3>
              <p className="text-sm text-slate-700 mt-1">{c.description}</p>
              {c.projectTitle && <p className="text-xs text-slate-500 mt-1">Project: {c.projectTitle}</p>}
              {c.resolutionNotes && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 mt-2">
                  <strong>Resolution Note:</strong> {c.resolutionNotes}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setEditing(c);
                setStatus(c.status);
                setNotes(c.resolutionNotes || '');
              }}
              className="min-h-[40px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg shrink-0"
            >
              Update Status
            </button>
          </div>
        </div>
      ))}

      <Modal open={!!editing} title="Update Complaint Resolution" onClose={() => setEditing(null)}>
        <form onSubmit={saveUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Complaint Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="Open">Open</option>
              <option value="Under Review">Under Review</option>
              <option value="Resolved">Resolved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Resolution Notes</label>
            <textarea
              required
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document investigation outcome and action taken..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setEditing(null)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" className="min-h-[44px] px-5 bg-blue-700 text-white rounded-lg text-sm font-medium">
              Save Resolution
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
