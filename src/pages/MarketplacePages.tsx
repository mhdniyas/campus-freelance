import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  MessageSquare,
  Paperclip,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { apiRequest, formatDate, formatInr, todayIsoDate, uploadFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Avatar,
  EmptyState,
  LoadingRows,
  Modal,
  SafeImage,
  StatusText,
  VerifiedStudentMark,
} from '../components/UI';

// ==================== BROWSE SERVICES (FR-08 & FR-09) ====================
export const BrowseServicesPage: React.FC<{
  initialQuery?: string;
  initialCategoryId?: string;
  navigate: (path: string) => void;
}> = ({ initialQuery = '', initialCategoryId = '', navigate }) => {
  const [services, setServices] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [q, setQ] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [maxDeliveryDays, setMaxDeliveryDays] = useState('');
  const [sort, setSort] = useState('recent');

  useEffect(() => {
    apiRequest('/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (categoryId) params.set('categoryId', categoryId);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (maxDeliveryDays) params.set('maxDeliveryDays', maxDeliveryDays);
    if (sort) params.set('sort', sort);

    apiRequest(`/services?${params.toString()}`)
      .then((d) => setServices(d.services || []))
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  }, [q, categoryId, minPrice, maxPrice, minRating, maxDeliveryDays, sort]);

  const clearFilters = () => {
    setQ('');
    setCategoryId('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setMaxDeliveryDays('');
    setSort('recent');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
          Browse Student Services
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          All listed services are published by verified college students with upfront INR pricing.
        </p>
      </div>

      {/* Search & Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by service title, skill, keyword, or freelancer name..."
              className="w-full min-h-[44px] pl-10 pr-4 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort services"
              className="min-h-[44px] px-3 border border-slate-200 rounded-lg text-sm bg-white text-slate-800 flex-1 md:flex-none"
            >
              <option value="recent">Recently Added</option>
              <option value="rating">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className="md:hidden min-h-[44px] px-3.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 inline-flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        <div className={`${showMobileFilters ? 'grid' : 'hidden md:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100`}>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[42px] px-3 border border-slate-200 rounded-lg text-sm bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min Price (₹)"
            className="min-h-[42px] px-3 border border-slate-200 rounded-lg text-sm font-mono-num"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max Price (₹)"
            className="min-h-[42px] px-3 border border-slate-200 rounded-lg text-sm font-mono-num"
          />
          <select
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            aria-label="Filter by minimum rating"
            className="min-h-[42px] px-3 border border-slate-200 rounded-lg text-sm bg-white"
          >
            <option value="">Any Rating</option>
            <option value="4">4.0+ Stars</option>
            <option value="4.5">4.5+ Stars</option>
          </select>
          <div className="flex items-center gap-2">
            <select
              value={maxDeliveryDays}
              onChange={(e) => setMaxDeliveryDays(e.target.value)}
              aria-label="Filter by delivery duration"
              className="min-h-[42px] px-3 border border-slate-200 rounded-lg text-sm bg-white flex-1"
            >
              <option value="">Any Delivery Time</option>
              <option value="3">Up to 3 days</option>
              <option value="5">Up to 5 days</option>
              <option value="7">Up to 7 days</option>
            </select>
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[42px] px-3 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <p className="text-xs text-slate-500 mb-4 font-mono-num">
        Showing {services.length} {services.length === 1 ? 'service' : 'services'}
      </p>

      {loading ? (
        <LoadingRows count={4} />
      ) : services.length === 0 ? (
        <EmptyState
          title="No services match your filters"
          description="Try broadening your search terms, price range, or category selection."
          actionLabel="Reset Filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {services.map((svc) => (
            <article
              key={svc.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
            >
              <div className="aspect-[4/3] bg-slate-100">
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
                <h2 className="text-sm font-display font-semibold text-slate-900 line-clamp-2 mb-2">
                  {svc.title}
                </h2>
                <div className="flex items-center justify-between gap-2 text-xs mb-3 mt-auto">
                  <button
                    type="button"
                    onClick={() => navigate(`/freelancers/${svc.freelancerId}`)}
                    className="text-slate-700 hover:text-blue-700 font-medium truncate text-left"
                  >
                    {svc.freelancerName}
                  </button>
                  <span className="inline-flex items-center gap-1 font-mono-num shrink-0 text-slate-700">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {svc.reviewCount > 0 ? Number(svc.avgRating).toFixed(1) : 'New'}
                  </span>
                </div>
                <div className="mb-3">
                  <VerifiedStudentMark verified={svc.verified} />
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-slate-500 block">Starting price</span>
                    <span className="text-base font-display font-bold font-mono-num text-slate-900">
                      {formatInr(svc.priceInr)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/services/${svc.id}`)}
                    className="min-h-[40px] px-3.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== SERVICE DETAILS & REQUEST MODAL (FR-10 & FR-14) ====================
export const ServiceDetailPage: React.FC<{
  serviceId: number;
  navigate: (path: string) => void;
}> = ({ serviceId, navigate }) => {
  const { user, toast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reqOpen, setReqOpen] = useState(false);

  const [reqTitle, setReqTitle] = useState('');
  const [reqBody, setReqBody] = useState('');
  const [reqBudget, setReqBudget] = useState('');
  const [reqDeadline, setReqDeadline] = useState(todayIsoDate(7));
  const [reqNotes, setReqNotes] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/services/${serviceId}`)
      .then((d) => {
        setData(d);
        setReqTitle(`Project: ${d.service.title}`);
        setReqBudget(String(d.service.priceInr));
        setReqDeadline(todayIsoDate(Math.max(3, d.service.deliveryDays + 2)));
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [serviceId, toast]);

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadFile(file);
      setAttachments((prev) => [...prev, uploaded]);
      toast(`Attached ${uploaded.name}`, 'info');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/requests', {
        method: 'POST',
        body: {
          serviceId,
          title: reqTitle,
          requirements: reqBody,
          proposedBudgetInr: Number(reqBudget),
          expectedDeadline: reqDeadline,
          additionalInstructions: reqNotes,
          attachments,
        },
      });
      toast('Service request sent to freelancer! Track it in Service Requests.', 'success');
      setReqOpen(false);
      navigate('/client/requests');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMessageFreelancer = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await apiRequest('/conversations/start', {
        method: 'POST',
        body: { targetUserId: data.freelancer.userId },
      });
      navigate('/messages');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <LoadingRows count={4} />
      </div>
    );
  }
  if (!data?.service) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <EmptyState
          title="Service not found"
          description="This service may have been removed or unpublished."
          actionLabel="Back to Services"
          onAction={() => navigate('/services')}
        />
      </div>
    );
  }

  const { service, freelancer, portfolios, reviews } = data;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <button
        type="button"
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-5 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Services</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Main Content */}
        <div className="lg:col-span-8 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
              <span>{service.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{service.deliveryDays} days estimated delivery</span>
              <span aria-hidden="true">·</span>
              <span>{service.revisionsIncluded} included revisions</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 text-balance">
              {service.title}
            </h1>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[16/10] bg-slate-100">
            <SafeImage
              src={service.coverImage}
              alt={service.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 mb-2">
                Service Overview
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {service.description}
              </p>
            </div>

            {service.deliverables?.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-display font-semibold text-slate-900 mb-3">
                  Included Deliverables
                </h3>
                <ul className="space-y-2">
                  {service.deliverables.map((d: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {service.clientRequirements && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-display font-semibold text-slate-900 mb-1.5">
                  Requirements from Client
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{service.clientRequirements}</p>
              </div>
            )}
          </div>

          {/* Freelancer Portfolio Samples */}
          {portfolios.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-display font-semibold text-slate-900 mb-4">
                Freelancer Portfolio Samples
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {portfolios.map((p: any) => (
                  <div key={p.id} className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="aspect-[4/3] bg-slate-100">
                      <SafeImage src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3.5">
                      <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{p.description}</p>
                      {p.projectUrl && (
                        <a
                          href={p.projectUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 mt-2 hover:underline"
                        >
                          <span>View sample</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Client Reviews */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-display font-semibold text-slate-900 mb-4">
              Client Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No client reviews yet for this freelancer.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reviews.map((r: any) => (
                  <div key={r.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {r.clientName}{' '}
                        {r.clientOrg && <span className="text-xs font-normal text-slate-500">· {r.clientOrg}</span>}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {r.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{r.comment}</p>
                    <p className="text-xs text-slate-400 mt-1">{formatDate(r.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Booking & Freelancer Card */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:sticky lg:top-20 space-y-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-500">Starting Price</span>
              <span className="text-2xl font-display font-bold font-mono-num text-slate-900">
                {formatInr(service.priceInr)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{service.deliveryDays} days delivery</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{service.revisionsIncluded} revisions</span>
              </div>
            </div>

            {user?.role === 'client' ? (
              <button
                type="button"
                onClick={() => setReqOpen(true)}
                className="w-full min-h-[48px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Request Service
              </button>
            ) : !user ? (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full min-h-[48px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Sign In as Client to Request
              </button>
            ) : (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Signed in as {user.role}. Switch to a client account to request services.
              </p>
            )}

            {user && user.id !== freelancer.userId && (
              <button
                type="button"
                onClick={handleMessageFreelancer}
                className="w-full min-h-[44px] border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Message Freelancer</span>
              </button>
            )}

            {/* Freelancer Summary */}
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-3 mb-3">
                <Avatar name={freelancer.fullName} src={freelancer.avatarUrl} size="md" />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/freelancers/${freelancer.userId}`)}
                    className="text-sm font-display font-semibold text-slate-900 hover:text-blue-700 truncate block"
                  >
                    {freelancer.fullName}
                  </button>
                  <p className="text-xs text-slate-600 truncate">{freelancer.professionalTitle}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600">
                <VerifiedStudentMark verified={freelancer.verified} />
                <p>
                  {freelancer.collegeName} · {freelancer.department}
                </p>
                <p className="font-mono-num">
                  Rating: {freelancer.reviewCount > 0 ? `${Number(freelancer.avgRating).toFixed(1)} (${freelancer.reviewCount})` : 'New'} ·{' '}
                  {freelancer.completedProjectsCount} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/freelancers/${freelancer.userId}`)}
                className="mt-3 text-xs font-medium text-blue-700 hover:underline"
              >
                View full student profile →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Request Service Modal (FR-14) */}
      <Modal open={reqOpen} title="Request This Service" onClose={() => setReqOpen(false)} maxWidth="max-w-xl">
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Title</label>
            <input
              type="text"
              required
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Detailed Requirements</label>
            <textarea
              required
              rows={4}
              value={reqBody}
              onChange={(e) => setReqBody(e.target.value)}
              placeholder="Describe your goals, deliverables, brand guidelines, and any references..."
              className="w-full p-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Proposed Budget (INR ₹)</label>
              <input
                type="number"
                required
                min="100"
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expected Delivery Date</label>
              <input
                type="date"
                required
                min={todayIsoDate(0)}
                value={reqDeadline}
                onChange={(e) => setReqDeadline(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Additional Instructions (optional)
            </label>
            <input
              type="text"
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="Preferred communication hours, file formats, etc."
              className="w-full min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reference Attachment (optional)</label>
            <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Paperclip className="w-4 h-4" />
              <span>Attach Brief or Image</span>
              <input type="file" onChange={handleUploadAttachment} className="hidden" />
            </label>
            {attachments.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {attachments.map((a, idx) => (
                  <li key={idx}>• {a.name}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setReqOpen(false)}
              className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ==================== BROWSE FREELANCERS ====================
export const BrowseFreelancersPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [availability, setAvailability] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (availability) params.set('availability', availability);
    if (verifiedOnly) params.set('verifiedOnly', 'true');
    apiRequest(`/freelancers?${params.toString()}`)
      .then((d) => setList(d.freelancers || []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [q, availability, verifiedOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
          Student Freelancer Directory
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Discover talented college students across India by skill, campus, and availability.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by student name, college, role, or skill..."
            className="w-full min-h-[44px] pl-10 pr-4 border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="min-h-[44px] px-3 border border-slate-200 rounded-lg text-sm bg-white"
        >
          <option value="">Any Availability</option>
          <option value="Available">Available</option>
          <option value="Part-Time">Part-Time</option>
          <option value="Busy">Busy</option>
        </select>
        <label className="min-h-[44px] px-3.5 border border-slate-200 rounded-lg text-sm text-slate-700 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="rounded border-slate-300 text-blue-700"
          />
          <span>Verified only</span>
        </label>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No freelancers matched"
          description="Try clearing your search or toggling off the verified-only filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((f) => (
            <div key={f.userId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start gap-3.5 mb-3">
                  <Avatar name={f.fullName} src={f.avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-display font-semibold text-slate-900 truncate">
                        {f.fullName}
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num shrink-0">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {f.reviewCount > 0 ? Number(f.avgRating).toFixed(1) : 'New'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 truncate">{f.professionalTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {f.collegeName} · {f.academicYear}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs mb-2.5">
                  <VerifiedStudentMark verified={f.verified} />
                  <StatusText status={f.availability} />
                </div>
                <p className="text-sm text-slate-600 line-clamp-2 mb-3">{f.bio}</p>
                <p className="text-xs text-slate-500 line-clamp-1 mb-4">
                  {(f.skills || []).join(' · ')}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-600">
                  From <strong className="font-mono-num text-slate-900">{formatInr(f.startingPriceInr)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/freelancers/${f.userId}`)}
                  className="min-h-[40px] px-4 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== PUBLIC FREELANCER PROFILE (FR-05) ====================
export const FreelancerPublicProfilePage: React.FC<{
  userId: number;
  navigate: (path: string) => void;
}> = ({ userId, navigate }) => {
  const { user, toast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/freelancers/${userId}`)
      .then((d) => setData(d))
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [userId, toast]);

  const handleMessage = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await apiRequest('/conversations/start', {
        method: 'POST',
        body: { targetUserId: userId },
      });
      navigate('/messages');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <LoadingRows count={4} />
      </div>
    );
  }
  if (!data?.freelancer) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <EmptyState
          title="Freelancer not found"
          description="This profile is unavailable."
          actionLabel="Browse Freelancers"
          onAction={() => navigate('/freelancers')}
        />
      </div>
    );
  }

  const { freelancer, services, portfolios, reviews } = data;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/freelancers')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Directory</span>
      </button>

      {/* Profile Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row items-start justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <Avatar name={freelancer.fullName} src={freelancer.avatarUrl} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-display font-bold text-slate-900">{freelancer.fullName}</h1>
              <VerifiedStudentMark verified={freelancer.verified} />
            </div>
            <p className="text-base text-slate-700 mt-0.5">{freelancer.professionalTitle}</p>
            <p className="text-xs text-slate-500 mt-1">
              {freelancer.collegeName} · {freelancer.department} · {freelancer.academicYear}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mt-3 font-mono-num">
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {freelancer.reviewCount > 0 ? `${Number(freelancer.avgRating).toFixed(1)} (${freelancer.reviewCount} reviews)` : 'No reviews yet'}
              </span>
              <span>{freelancer.completedProjectsCount} completed projects</span>
              <span>Starting {formatInr(freelancer.startingPriceInr)}</span>
              <StatusText status={freelancer.availability} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2.5 w-full md:w-auto shrink-0">
          {services.length > 0 && (
            <button
              type="button"
              onClick={() => navigate(`/services/${services[0].id}`)}
              className="flex-1 md:flex-none min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              Hire Now
            </button>
          )}
          {user?.id !== userId && (
            <button
              type="button"
              onClick={handleMessage}
              className="flex-1 md:flex-none min-h-[44px] px-4 border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Message</span>
            </button>
          )}
        </div>
      </div>

      {/* Bio & Skills */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-display font-semibold text-slate-900">About</h2>
        <p className="text-sm text-slate-700 leading-relaxed">{freelancer.bio || 'No bio provided yet.'}</p>
        {freelancer.skills?.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <h3 className="text-xs font-medium text-slate-500 mb-1.5">Skills</h3>
            <p className="text-sm font-medium text-slate-800">{freelancer.skills.join(' · ')}</p>
          </div>
        )}
        {freelancer.portfolioLinks?.length > 0 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-4">
            {freelancer.portfolioLinks.map((url: string, idx: number) => (
              <a
                key={idx}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <span>{url}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Published Services */}
      <div>
        <h2 className="text-lg font-display font-bold text-slate-900 mb-4">
          Published Services ({services.length})
        </h2>
        {services.length === 0 ? (
          <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-6">
            No published services at the moment.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((s: any) => (
              <div key={s.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-slate-100">
                  <SafeImage src={s.coverImage} alt={s.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-slate-500 mb-1">
                    {s.categoryName} · {s.deliveryDays}d delivery
                  </p>
                  <h3 className="text-sm font-display font-semibold text-slate-900 mb-3">{s.title}</h3>
                  <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-mono-num font-bold text-slate-900">{formatInr(s.priceInr)}</span>
                    <button
                      type="button"
                      onClick={() => navigate(`/services/${s.id}`)}
                      className="min-h-[38px] px-3.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                    >
                      Hire / Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Portfolio & Reviews */}
      {portfolios.length > 0 && (
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Portfolio Work Samples</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {portfolios.map((p: any) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="aspect-[4/3] bg-slate-100">
                  <SafeImage src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">{p.category}</p>
                  <h3 className="text-sm font-display font-semibold text-slate-900 mt-0.5">{p.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{p.description}</p>
                  {p.projectUrl && (
                    <a
                      href={p.projectUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 mt-2 hover:underline"
                    >
                      <span>Open link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-display font-semibold text-slate-900 mb-4">
          Client Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">No client reviews yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((r: any) => (
              <div key={r.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold text-slate-900">
                    {r.clientName}{' '}
                    {r.clientOrg && <span className="text-xs font-normal text-slate-500">· {r.clientOrg}</span>}
                  </span>
                  <span className="text-xs font-mono-num text-amber-600 inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {r.rating}.0
                  </span>
                </div>
                <p className="text-sm text-slate-700">{r.comment}</p>
                <p className="text-xs text-slate-400 mt-1">{formatDate(r.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== BROWSE JOBS & SUBMIT PROPOSAL (FR-11 & FR-12) ====================
export const BrowseJobsPage: React.FC<{
  navigate: (path: string) => void;
}> = ({ navigate }) => {
  const { user, toast } = useAuth();
  const [jobsList, setJobsList] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('Open');

  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [propDesc, setPropDesc] = useState('');
  const [propAmount, setPropAmount] = useState('');
  const [propDays, setPropDays] = useState('5');
  const [propLink, setPropLink] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadJobs = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (categoryId) params.set('categoryId', categoryId);
    params.set('status', status);
    apiRequest(`/jobs?${params.toString()}`)
      .then((d) => setJobsList(d.jobs || []))
      .catch(() => setJobsList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    apiRequest('/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadJobs();
  }, [q, categoryId, status]);

  const openProposalModal = (job: any) => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'freelancer') {
      toast('Only verified student freelancers can submit proposals.', 'info');
      return;
    }
    if (user.verificationStatus !== 'Verified') {
      toast('Your student account must be verified before submitting proposals.', 'error');
      navigate('/freelancer/verification');
      return;
    }
    setSelectedJob(job);
    setPropAmount(String(job.budgetInr));
    setPropDays('5');
    setPropDesc('');
    setPropLink('');
  };

  const submitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    setSubmitting(true);
    try {
      await apiRequest(`/jobs/${selectedJob.id}/proposals`, {
        method: 'POST',
        body: {
          description: propDesc,
          quotedAmountInr: Number(propAmount),
          deliveryDays: Number(propDays),
          portfolioLink: propLink,
        },
      });
      toast('Proposal submitted! The client has been notified.', 'success');
      setSelectedJob(null);
      loadJobs();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
            Client Job Postings
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verified student freelancers can submit tailored INR quotes and timelines to open briefs.
          </p>
        </div>
        {user?.role === 'client' && (
          <button
            type="button"
            onClick={() => navigate('/client/post-job')}
            className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
          >
            Post a Job
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search job title, description, or required skills..."
            className="w-full min-h-[44px] pl-10 pr-4 border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="min-h-[44px] px-3 border border-slate-200 rounded-lg text-sm bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {['Open', 'All'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              className={`min-h-[36px] px-3.5 text-xs font-medium rounded-md transition-colors ${
                status === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {st === 'Open' ? 'Open Jobs' : 'All Statuses'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : jobsList.length === 0 ? (
        <EmptyState
          title="No jobs found"
          description="Try clearing your search filter or check back soon for new client briefs."
        />
      ) : (
        <div className="space-y-4">
          {jobsList.map((job) => (
            <article key={job.id} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span>{job.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Posted by {job.clientName}
                      {job.clientOrg ? ` (${job.clientOrg})` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StatusText status={job.status} />
                  </div>
                  <h2 className="text-lg font-display font-semibold text-slate-900 mb-2">
                    {job.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-3">{job.description}</p>
                  {job.requiredSkills?.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Skills: <span className="text-slate-800 font-medium">{job.requiredSkills.join(' · ')}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 shrink-0">
                  <div className="md:text-right">
                    <p className="text-xl font-display font-bold font-mono-num text-slate-900">
                      {formatInr(job.budgetInr)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Deadline {formatDate(job.deadline)} · {job.proposalCount} proposals
                    </p>
                  </div>
                  {job.status === 'Open' && (
                    job.myProposalStatus ? (
                      <span className="text-xs font-medium text-blue-700">
                        Applied ({job.myProposalStatus})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openProposalModal(job)}
                        className="min-h-[42px] px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap"
                      >
                        Submit Proposal
                      </button>
                    )
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Submit Proposal Modal */}
      <Modal
        open={!!selectedJob}
        title={selectedJob ? `Apply: ${selectedJob.title}` : 'Submit Proposal'}
        onClose={() => setSelectedJob(null)}
      >
        <form onSubmit={submitProposal} className="space-y-4">
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
            Client Budget: <strong className="font-mono-num text-slate-900">{formatInr(selectedJob?.budgetInr)}</strong> · Deadline: {formatDate(selectedJob?.deadline)}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Proposal Pitch & Approach</label>
            <textarea
              required
              rows={4}
              value={propDesc}
              onChange={(e) => setPropDesc(e.target.value)}
              placeholder="Explain why you're a great fit, your milestones, and relevant campus or freelance work..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quoted Amount (INR ₹)</label>
              <input
                type="number"
                required
                min="100"
                value={propAmount}
                onChange={(e) => setPropAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estimated Delivery (Days)</label>
              <input
                type="number"
                required
                min="1"
                max="90"
                value={propDays}
                onChange={(e) => setPropDays(e.target.value)}
                className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Relevant Portfolio URL (optional)</label>
            <input
              type="url"
              value={propLink}
              onChange={(e) => setPropLink(e.target.value)}
              placeholder="https://github.com/... or https://behance.net/..."
              className="w-full min-h-[44px] px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              className="min-h-[44px] px-4 border border-slate-200 rounded-lg text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Proposal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
