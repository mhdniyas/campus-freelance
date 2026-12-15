import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  MessageSquare,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  apiRequest,
  fetchProtectedBlobUrl,
  formatDate,
  formatDateTime,
  formatInr,
  todayIsoDate,
  uploadFile,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  ConfirmDialog,
  EmptyState,
  LoadingRows,
  Modal,
  SafeImage,
  StatusText,
} from '../components/UI';

const PRESET_COVERS = [
  { label: 'Web Dev Studio', url: '/src/assets/images/service_web_dev_1796034803514.jpg' },
  { label: 'Graphic Design', url: '/src/assets/images/service_graphic_design_1796034804862.jpg' },
  { label: 'Video Editing', url: '/src/assets/images/service_video_editing_1796034803732.jpg' },
  { label: 'UI/UX Wireframes', url: '/src/assets/images/service_ui_ux_1796034803588.jpg' },
  { label: 'Photography', url: '/src/assets/images/service_photography_1796034803952.jpg' },
];

// ==================== FREELANCER DASHBOARD ====================
export const FreelancerDashboardPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { user, verification } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/dashboard/freelancer')
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingRows count={5} />;

  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      {/* Verification Banner */}
      {user?.verificationStatus !== 'Verified' && (
        <div className="bg-white border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-display font-semibold text-slate-900">
                Student Verification Status: {user?.verificationStatus}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {user?.verificationStatus === 'Rejected' && verification?.rejectionReason
                  ? `Rejection note: ${verification.rejectionReason}. Please upload updated details.`
                  : 'Only verified students can publish services, apply to jobs, or accept project requests.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/freelancer/verification')}
            className="min-h-[42px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
          >
            Manage Verification
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Total Earnings', value: formatInr(s.totalEarningsInr), sub: 'Confirmed INR payments' },
          { label: 'Active Projects', value: s.activeProjects ?? 0, sub: 'In delivery pipeline' },
          { label: 'Completed Projects', value: s.completedProjects ?? 0, sub: 'Approved & settled' },
          { label: 'Pending Requests', value: s.pendingRequests ?? 0, sub: 'Awaiting your response' },
          { label: 'Published Services', value: s.publishedServices ?? 0, sub: 'Live in marketplace' },
          {
            label: 'Average Rating',
            value: s.reviewCount > 0 ? `${Number(s.avgRating).toFixed(1)} / 5` : 'New',
            sub: `${s.reviewCount || 0} client reviews`,
          },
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

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/freelancer/services')}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg"
        >
          Manage Services
        </button>
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Browse Open Jobs
        </button>
        <button
          type="button"
          onClick={() => navigate('/freelancer/requests')}
          className="min-h-[44px] px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          Incoming Requests ({s.pendingRequests ?? 0})
        </button>
      </div>

      {/* Two Column Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold text-slate-900">Recent Projects</h2>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentProjects || []).length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No projects yet. Apply to jobs or accept service requests.</p>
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
                      {p.clientName} · Due {formatDate(p.deadline)}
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

        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold text-slate-900">Recent Messages</h2>
              <button
                type="button"
                onClick={() => navigate('/messages')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Open inbox
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {(data?.recentMessages || []).length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No messages yet.</p>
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

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-display font-semibold text-slate-900">Recent Activity</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {(data?.recentActivity || []).length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No recent activity.</p>
              ) : (
                data.recentActivity.map((a: any) => (
                  <div key={a.id} className="px-5 py-3">
                    <p className="text-sm font-medium text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{a.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(a.createdAt)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== STUDENT VERIFICATION PAGE (FR-03) ====================
export const FreelancerVerificationPage: React.FC = () => {
  const { user, verification, freelancerProfile, refreshSession, toast } = useAuth();
  const [collegeName, setCollegeName] = useState(verification?.collegeName || freelancerProfile?.collegeName || '');
  const [department, setDepartment] = useState(verification?.department || freelancerProfile?.department || '');
  const [academicYear, setAcademicYear] = useState(verification?.academicYear || freelancerProfile?.academicYear || '3rd Year');
  const [studentIdNumber, setStudentIdNumber] = useState(verification?.studentIdNumber || freelancerProfile?.studentIdNumber || '');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleViewOwnId = async () => {
    if (!verification?.id) return;
    try {
      const url = await fetchProtectedBlobUrl(`/verifications/${verification.id}/id-card`);
      setPreviewUrl(url);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('collegeName', collegeName);
      fd.append('department', department);
      fd.append('academicYear', academicYear);
      fd.append('studentIdNumber', studentIdNumber);
      if (file) fd.append('studentIdCard', file);
      await apiRequest('/auth/verification', { method: 'POST', body: fd, isFormData: true });
      await refreshSession();
      toast('Verification request submitted for administrator review.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Current Verification Status</p>
            <div className="mt-1.5">
              <StatusText status={user?.verificationStatus || 'Not Submitted'} />
            </div>
          </div>
          <ShieldCheck className="w-6 h-6 text-blue-700 shrink-0" />
        </div>

        {verification?.rejectionReason && (
          <div className="mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            <strong>Rejection Reason:</strong> {verification.rejectionReason}
          </div>
        )}

        {verification?.idCardPath && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 truncate">
              Uploaded Document: <strong className="text-slate-900">{verification.idCardOriginalName}</strong>
            </div>
            <button
              type="button"
              onClick={handleViewOwnId}
              className="min-h-[38px] px-3 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
            >
              View Private ID
            </button>
          </div>
        )}
      </div>

      {user?.verificationStatus !== 'Verified' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-display font-semibold text-slate-900 mb-1">
            {verification ? 'Update & Resubmit Verification' : 'Submit Student Verification'}
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Your student ID card is kept strictly private and is never visible on your public profile.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">College Name</label>
                <input
                  type="text"
                  required
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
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
                  className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Upload Student ID Card</label>
              <label className="flex items-center justify-center gap-2 min-h-[52px] px-4 border border-dashed border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-4 h-4 text-slate-400" />
                <span>{file ? file.name : 'Choose PNG, JPG, or PDF (max 5MB)'}</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </form>
        </div>
      )}

      <Modal open={!!previewUrl} title="Private Student ID Document" onClose={() => setPreviewUrl(null)}>
        {previewUrl && (
          <img src={previewUrl} alt="Student ID preview" className="w-full rounded-lg border border-slate-200" />
        )}
      </Modal>
    </div>
  );
};

// ==================== MY SERVICES (FR-06 & FR-07) ====================
export const FreelancerServicesPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { user, toast } = useAuth();
  const [services, setServices] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [previewSvc, setPreviewSvc] = useState<any>(null);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState(PRESET_COVERS[0].url);
  const [priceInr, setPriceInr] = useState('3500');
  const [deliveryDays, setDeliveryDays] = useState('4');
  const [revisionsIncluded, setRevisionsIncluded] = useState('2');
  const [deliverables, setDeliverables] = useState('');
  const [clientRequirements, setClientRequirements] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([apiRequest('/my/services'), apiRequest('/categories')])
      .then(([sData, cData]) => {
        setServices(sData.services || []);
        setCategories(cData.categories || []);
        if (!categoryId && cData.categories?.length) {
          setCategoryId(String(cData.categories[0].id));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    if (user?.verificationStatus !== 'Verified') {
      toast('Complete student verification before creating and publishing services.', 'error');
      navigate('/freelancer/verification');
      return;
    }
    setEditing(null);
    setTitle('');
    setDescription('');
    setCoverImage(PRESET_COVERS[0].url);
    setPriceInr('3500');
    setDeliveryDays('4');
    setRevisionsIncluded('2');
    setDeliverables('Source files\nResponsive layouts');
    setClientRequirements('');
    setModalOpen(true);
  };

  const openEdit = (svc: any) => {
    setEditing(svc);
    setTitle(svc.title);
    setCategoryId(String(svc.categoryId));
    setDescription(svc.description);
    setCoverImage(svc.coverImage || PRESET_COVERS[0].url);
    setPriceInr(String(svc.priceInr));
    setDeliveryDays(String(svc.deliveryDays));
    setRevisionsIncluded(String(svc.revisionsIncluded));
    setDeliverables((svc.deliverables || []).join('\n'));
    setClientRequirements(svc.clientRequirements || '');
    setModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setCoverImage(up.url);
      toast('Cover image uploaded.', 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        categoryId: Number(categoryId),
        description,
        coverImage,
        priceInr: Number(priceInr),
        deliveryDays: Number(deliveryDays),
        revisionsIncluded: Number(revisionsIncluded),
        deliverables,
        clientRequirements,
      };
      if (editing) {
        await apiRequest(`/services/${editing.id}`, { method: 'PATCH', body: payload });
        toast('Service updated.', 'success');
      } else {
        await apiRequest('/services', { method: 'POST', body: payload });
        toast('Service published to the marketplace.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (svcId: number, status: string) => {
    try {
      await apiRequest(`/services/${svcId}`, { method: 'PATCH', body: { status } });
      toast(`Service status updated to ${status}.`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-600">
            Create, edit, preview, publish, unpublish, or archive your freelance offerings.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Service</span>
        </button>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : services.length === 0 ? (
        <EmptyState
          title="No services published yet"
          description="Publish your first service package with clear INR pricing and deliverables."
          actionLabel="Create First Service"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {services.map((svc) => (
            <div key={svc.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-slate-100">
                <SafeImage src={svc.coverImage} alt={svc.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs text-slate-500">{svc.categoryName}</span>
                  <StatusText status={svc.status} />
                </div>
                <h3 className="text-base font-display font-semibold text-slate-900">{svc.title}</h3>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{svc.description}</p>
                <div className="mt-3 text-xs font-mono-num text-slate-700">
                  <strong>{formatInr(svc.priceInr)}</strong> · {svc.deliveryDays}d delivery · {svc.revisionsIncluded} revisions
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(svc)}
                    className="min-h-[38px] px-3 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSvc(svc)}
                    className="min-h-[38px] px-3 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-800 inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                  {svc.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(svc.id, 'unpublished')}
                      className="min-h-[38px] px-3 text-xs font-medium border border-amber-200 text-amber-800 hover:bg-amber-50 rounded-lg"
                    >
                      Unpublish
                    </button>
                  )}
                  {['unpublished', 'archived'].includes(svc.status) && (
                    <button
                      type="button"
                      onClick={() => updateStatus(svc.id, 'published')}
                      className="min-h-[38px] px-3 text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-800 rounded-lg"
                    >
                      Publish
                    </button>
                  )}
                  {svc.status !== 'archived' && svc.status !== 'hidden_by_admin' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(svc.id, 'archived')}
                      className="min-h-[38px] px-3 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg"
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Service' : 'Create New Service'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Service Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Modern React Landing Page for Startups"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Price (INR ₹)</label>
              <input
                type="number"
                required
                min="100"
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Duration (Days)</label>
              <input
                type="number"
                required
                min="1"
                max="90"
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Included Revisions</label>
              <input
                type="number"
                required
                min="0"
                max="20"
                value={revisionsIncluded}
                onChange={(e) => setRevisionsIncluded(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Deliverables (one per line)</label>
            <textarea
              rows={3}
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Requirements from Client</label>
            <input
              type="text"
              value={clientRequirements}
              onChange={(e) => setClientRequirements(e.target.value)}
              placeholder="What do you need from the client before starting?"
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Cover Image</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESET_COVERS.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setCoverImage(p.url)}
                  className={`px-2.5 py-1.5 text-xs rounded-md border ${
                    coverImage === p.url ? 'border-blue-700 bg-blue-50 text-blue-800 font-medium' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <label className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Image</span>
                <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleCoverUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Service'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal open={!!previewSvc} title="Service Preview" onClose={() => setPreviewSvc(null)}>
        {previewSvc && (
          <div className="space-y-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100">
              <SafeImage src={previewSvc.coverImage} alt={previewSvc.title} className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-xs text-slate-500">
                {previewSvc.categoryName} · {previewSvc.deliveryDays}d delivery · {previewSvc.revisionsIncluded} revisions
              </p>
              <h3 className="text-lg font-display font-bold text-slate-900 mt-1">{previewSvc.title}</h3>
              <p className="text-xl font-mono-num font-bold text-blue-700 mt-1">{formatInr(previewSvc.priceInr)}</p>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{previewSvc.description}</p>
            {previewSvc.deliverables?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-900 mb-1">Deliverables</p>
                <ul className="text-xs text-slate-600 list-disc pl-4 space-y-1">
                  {previewSvc.deliverables.map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

// ==================== PORTFOLIO MANAGEMENT ====================
export const FreelancerPortfolioPage: React.FC = () => {
  const { toast } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(PRESET_COVERS[0].url);
  const [projectUrl, setProjectUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest('/my/portfolios')
      .then((d) => setItems(d.portfolios || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadFile(file);
      setImageUrl(up.url);
      toast('Sample image uploaded.', 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/portfolios', {
        method: 'POST',
        body: { title, category, description, imageUrl, projectUrl },
      });
      toast('Portfolio sample added.', 'success');
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setProjectUrl('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/portfolios/${id}`, { method: 'DELETE' });
      toast('Portfolio item removed.', 'info');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-slate-600">Showcase work samples on your public profile and service pages.</p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Work Sample</span>
        </button>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No portfolio samples yet"
          description="Add screenshots, links, or case studies so clients can evaluate your craft."
          actionLabel="Add First Sample"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((p) => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-slate-100">
                <SafeImage src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <span className="text-xs text-slate-500">{p.category}</span>
                <h3 className="text-sm font-display font-semibold text-slate-900 mt-0.5">{p.title}</h3>
                <p className="text-xs text-slate-600 mt-1 flex-1">{p.description}</p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  {p.projectUrl ? (
                    <a
                      href={p.projectUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                    >
                      <span>View Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">No external URL</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
                    aria-label="Delete sample"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Add Portfolio Sample" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Short Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Live Project / Repo URL</label>
            <input
              type="url"
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Preview Image</label>
            <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload Work Screenshot</span>
              <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-medium"
            >
              {saving ? 'Adding...' : 'Add Sample'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ==================== MY PROPOSALS (FR-12) ====================
export const FreelancerProposalsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [withdrawId, setWithdrawId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    apiRequest('/my/proposals')
      .then((d) => setList(d.proposals || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const confirmWithdraw = async () => {
    if (!withdrawId) return;
    try {
      await apiRequest(`/proposals/${withdrawId}/withdraw`, { method: 'PATCH' });
      toast('Proposal withdrawn.', 'info');
      setWithdrawId(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={3} />;
  if (list.length === 0) {
    return (
      <EmptyState
        title="No proposals submitted yet"
        description="Browse open client job postings and pitch your expertise."
        actionLabel="Browse Open Jobs"
        onAction={() => navigate('/jobs')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {list.map((p) => (
        <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                <span>Client: {p.clientName}</span>
                <span>·</span>
                <StatusText status={p.status} />
              </div>
              <h3 className="text-base font-display font-semibold text-slate-900">{p.jobTitle}</h3>
              <p className="text-sm text-slate-600 mt-1.5">{p.description}</p>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-lg font-display font-bold font-mono-num text-slate-900">
                {formatInr(p.quotedAmountInr)}
              </p>
              <p className="text-xs text-slate-500">{p.deliveryDays} days delivery</p>
              {p.status === 'Pending' && (
                <button
                  type="button"
                  onClick={() => setWithdrawId(p.id)}
                  className="mt-2 min-h-[38px] px-3 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                >
                  Withdraw
                </button>
              )}
            </div>
          </div>
        </div>
      ))}

      <ConfirmDialog
        open={!!withdrawId}
        title="Withdraw Proposal"
        message="Are you sure you want to withdraw this proposal? The client will no longer be able to accept it."
        confirmLabel="Withdraw Proposal"
        destructive
        onConfirm={confirmWithdraw}
        onCancel={() => setWithdrawId(null)}
      />
    </div>
  );
};

// ==================== INCOMING PROJECT REQUESTS (FR-15) ====================
export const FreelancerRequestsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { toast } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [counterReq, setCounterReq] = useState<any>(null);
  const [revBudget, setRevBudget] = useState('');
  const [revDeadline, setRevDeadline] = useState('');
  const [revNote, setRevNote] = useState('');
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

  const handleRespond = async (id: number, action: 'accept' | 'reject') => {
    setBusy(true);
    try {
      const res = await apiRequest(`/requests/${id}/respond`, {
        method: 'PATCH',
        body: { action },
      });
      if (action === 'accept' && res.project) {
        toast('Request accepted! Project workspace created.', 'success');
        navigate(`/projects/${res.project.id}`);
      } else {
        toast('Request declined.', 'info');
        load();
      }
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const openCounter = (r: any) => {
    setCounterReq(r);
    setRevBudget(String(r.revisedBudgetInr || r.proposedBudgetInr));
    setRevDeadline(r.revisedDeadline || r.expectedDeadline || todayIsoDate(7));
    setRevNote(r.freelancerNote || '');
  };

  const submitCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterReq) return;
    setBusy(true);
    try {
      await apiRequest(`/requests/${counterReq.id}/respond`, {
        method: 'PATCH',
        body: {
          action: 'counter',
          revisedBudgetInr: Number(revBudget),
          revisedDeadline: revDeadline,
          freelancerNote: revNote,
        },
      });
      toast('Revised price & deadline sent to client.', 'success');
      setCounterReq(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const messageClient = async (clientId: number) => {
    try {
      await apiRequest('/conversations/start', { method: 'POST', body: { targetUserId: clientId } });
      navigate('/messages');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <LoadingRows count={3} />;
  if (requests.length === 0) {
    return (
      <EmptyState
        title="No incoming project requests"
        description="When clients request one of your published services directly, it will appear here."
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
                <span>Client: {r.clientName}</span>
                <span>·</span>
                <StatusText status={r.status} />
              </div>
              <h3 className="text-base font-display font-semibold text-slate-900">{r.title}</h3>
              <p className="text-sm text-slate-600 mt-1">{r.requirements}</p>
              {r.additionalInstructions && (
                <p className="text-xs text-slate-500 mt-1">Notes: {r.additionalInstructions}</p>
              )}
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-lg font-display font-bold font-mono-num text-slate-900">
                {formatInr(r.proposedBudgetInr)}
              </p>
              <p className="text-xs text-slate-500">Expected by {formatDate(r.expectedDeadline)}</p>
              {r.revisedBudgetInr && (
                <p className="text-xs font-medium text-blue-700 mt-1 font-mono-num">
                  Your counter: {formatInr(r.revisedBudgetInr)} · {formatDate(r.revisedDeadline)}
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            {r.status === 'Pending' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond(r.id, 'accept')}
                  className="min-h-[40px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
                >
                  Accept & Start Project
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openCounter(r)}
                  className="min-h-[40px] px-4 border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg"
                >
                  Propose Revised Terms
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond(r.id, 'reject')}
                  className="min-h-[40px] px-4 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg"
                >
                  Decline
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => messageClient(r.clientId)}
              className="min-h-[40px] px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuss with Client</span>
            </button>
          </div>
        </div>
      ))}

      <Modal open={!!counterReq} title="Propose Revised Price or Deadline" onClose={() => setCounterReq(null)}>
        <form onSubmit={submitCounter} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Revised Price (INR ₹)</label>
              <input
                type="number"
                required
                min="100"
                value={revBudget}
                onChange={(e) => setRevBudget(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Revised Deadline</label>
              <input
                type="date"
                required
                min={todayIsoDate(0)}
                value={revDeadline}
                onChange={(e) => setRevDeadline(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Note to Client</label>
            <textarea
              required
              rows={3}
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
              placeholder="Explain why the revised scope, price, or delivery date is needed..."
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCounterReq(null)} className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 bg-blue-700 text-white rounded-lg text-sm font-medium">
              {busy ? 'Sending...' : 'Send Counter-Offer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
