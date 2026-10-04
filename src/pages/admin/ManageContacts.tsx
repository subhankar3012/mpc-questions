import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Filter,
  Inbox,
  Mail,
  MailCheck,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  deleteContactSubmission,
  getContactSubmissions,
  recordContactReply,
  updateContactStatus,
  type ContactStatus,
  type ContactSubmission,
} from "@/services/contactService";

const REASON_METADATA: Record<
  string,
  { label: string; badgeClass: string; icon: any; urgency: "high" | "medium" | "low" }
> = {
  takedown: {
    label: "Copyright / Takedown Request",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    icon: ShieldAlert,
    urgency: "high",
  },
  incorrect: {
    label: "Broken / Blurry Paper Report",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    icon: AlertTriangle,
    urgency: "high",
  },
  missing: {
    label: "Missing Paper Request",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    icon: Inbox,
    urgency: "medium",
  },
  upload: {
    label: "Upload Issue",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    icon: RefreshCw,
    urgency: "medium",
  },
  feedback: {
    label: "General Feedback / Suggestion",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: MessageSquare,
    urgency: "low",
  },
  privacy: {
    label: "Privacy / Data Request",
    badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
    icon: User,
    urgency: "medium",
  },
};

export default function ManageContacts() {
  const toast = useToast();
  const { settings } = useSiteSettings();

  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ContactStatus>("all");
  const [reasonFilter, setReasonFilter] = useState<string>("all");

  // Active item for Detail & Reply Modal
  const [selectedItem, setSelectedItem] = useState<ContactSubmission | null>(null);

  // Auto-Reply Form state
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // Delete modal state
  const [deletingItem, setDeletingItem] = useState<ContactSubmission | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getContactSubmissions({
        status: statusFilter,
        reason: reasonFilter,
        search: searchQuery,
      });
      setSubmissions(data);
    } catch {
      toast("Failed to load contact inquiries", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, reasonFilter, searchQuery]);

  // Handle opening detail & reply modal
  const openDetailModal = (item: ContactSubmission) => {
    setSelectedItem(item);
    setAdminNotes(item.admin_notes || "");

    const supportEmail = settings?.contactEmail || "contact@mpcquestions.com";
    const reasonInfo = REASON_METADATA[item.reason] || { label: item.reason };

    // Set default standardized subject line
    setReplySubject(`[MPC Questions] Re: ${reasonInfo.label}: Inquiry #${item.id.slice(0, 8)}`);

    // Set default template body based on reason
    applyTemplate("resolved", item);
  };

  // Pre-formatted institutional templates
  const applyTemplate = (
    templateType: "resolved" | "review" | "clarify" | "takedown",
    targetItem?: ContactSubmission
  ) => {
    const item = targetItem || selectedItem;
    if (!item) return;

    const supportEmail = settings?.contactEmail || "contact@mpcquestions.com";
    const institutionShort = settings?.institutionShort || "MPC Autonomous College";

    let text = "";
    if (templateType === "resolved") {
      text = `Hello ${item.name},\n\nThank you for reaching out to the student maintainers at MPC Questions.\n\nWe have reviewed your report regarding "${REASON_METADATA[item.reason]?.label || item.reason}" and this matter has been resolved on the live archive portal.\n\nIf you have any further questions or notice another paper that needs updating, feel free to reply directly to this email.\n\nBest regards,\nStudent Moderation Team\nMPC Questions (${institutionShort})\n${supportEmail}`;
    } else if (templateType === "review") {
      text = `Hello ${item.name},\n\nThank you for your note to MPC Questions.\n\nOur volunteer moderators are currently investigating your submission regarding "${REASON_METADATA[item.reason]?.label || item.reason}". We will inspect the physical examination booklets and update the catalog accordingly.\n\nThank you for helping us maintain an authentic academic archive for all students.\n\nBest regards,\nStudent Moderation Team\nMPC Questions (${institutionShort})\n${supportEmail}`;
    } else if (templateType === "clarify") {
      text = `Hello ${item.name},\n\nThank you for contacting MPC Questions.\n\nTo help us address your inquiry regarding "${REASON_METADATA[item.reason]?.label || item.reason}", could you please provide a few additional details?\n\n- Specific Examination Year:\n- Degree Programme & Semester:\n- Subject Name or Paper Code:\n- Relevant Page Number (if blurry/missing):\n\nOnce received, we will promptly update the record.\n\nBest regards,\nMPC Questions Support Desk\n${supportEmail}`;
    } else if (templateType === "takedown") {
      text = `Dear ${item.name},\n\nWe have received your communication regarding copyright / takedown for archived material on MPC Questions.\n\nMPC Questions operates strictly as a non-profit, student-run academic archive dedicated to exam preparation. We take institutional copyright and student privacy matters seriously. The specified document has been unlisted from public discovery pending formal verification.\n\nPlease let us know if you require any additional documentation.\n\nSincerely,\nMPC Questions Administration\n${supportEmail}`;
    }

    setReplyBody(text);
  };

  // Launch native mail client with mailto:
  const handleLaunchMailClient = () => {
    if (!selectedItem) return;
    const supportEmail = settings?.contactEmail || "contact@mpcquestions.com";
    const mailtoUrl = `mailto:${encodeURIComponent(selectedItem.email)}?subject=${encodeURIComponent(
      replySubject
    )}&body=${encodeURIComponent(replyBody)}`;
    window.open(mailtoUrl, "_blank");
    toast(`Mail client opened with pre-filled reply from ${supportEmail}`, "info");
  };

  // Copy email body to clipboard
  const handleCopyReplyText = async () => {
    try {
      const fullText = `To: ${selectedItem?.email}\nSubject: ${replySubject}\n\n${replyBody}`;
      await navigator.clipboard.writeText(fullText);
      toast("Reply draft copied to clipboard", "success");
    } catch {
      toast("Failed to copy to clipboard", "error");
    }
  };

  // Save admin notes & record reply
  const handleSaveAndMarkReplied = async () => {
    if (!selectedItem) return;
    setActionBusy(true);
    try {
      await recordContactReply(selectedItem.id, replyBody, adminNotes);
      toast("Inquiry marked as Replied & Resolved", "success");
      setSelectedItem(null);
      await loadData();
    } catch {
      toast("Failed to update inquiry", "error");
    } finally {
      setActionBusy(false);
    }
  };

  // Quick status update
  const handleQuickStatusChange = async (id: string, newStatus: ContactStatus) => {
    try {
      await updateContactStatus(id, newStatus);
      setSubmissions((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      toast(`Status updated to ${newStatus}`);
    } catch {
      toast("Failed to update status", "error");
    }
  };

  // Delete submission
  const handleDeleteSubmission = async () => {
    if (!deletingItem) return;
    setActionBusy(true);
    try {
      await deleteContactSubmission(deletingItem.id);
      toast("Inquiry deleted", "success");
      setDeletingItem(null);
      await loadData();
    } catch {
      toast("Failed to delete inquiry", "error");
    } finally {
      setActionBusy(false);
    }
  };

  // Metric aggregates
  const unreadCount = submissions.filter((s) => s.status === "unread").length;
  const takedownCount = submissions.filter(
    (s) => s.reason === "takedown" && s.status !== "resolved"
  ).length;
  const blurryCount = submissions.filter(
    (s) => s.reason === "incorrect" && s.status !== "resolved"
  ).length;
  const resolvedCount = submissions.filter((s) => s.status === "resolved").length;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#D9DEE5] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#081C2C]">
              Contact & Feedback Inquiries
            </h1>
            {unreadCount > 0 && (
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-mono font-bold text-blue-900 animate-pulse">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#667085]">
            Manage student reports, blurry paper alerts, copyright takedowns, and suggestions submitted via the Contact portal.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span className="font-semibold">Total Inquiries</span>
            <Inbox className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{submissions.length}</div>
          <div className="mt-0.5 text-[11px] text-[#9CA3AF]">All time submissions</div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-blue-800">
            <span className="font-semibold">Unread / Pending</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-950">{unreadCount}</div>
          <div className="mt-0.5 text-[11px] text-blue-700">Requires review</div>
        </div>

        <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-red-800">
            <span className="font-semibold">Copyright / Takedowns</span>
            <ShieldAlert className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-950">{takedownCount}</div>
          <div className="mt-0.5 text-[11px] text-red-700">High priority compliance</div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-emerald-800">
            <span className="font-semibold">Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-950">{resolvedCount}</div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Addressed & replied</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3 rounded-2xl border border-[#D9DEE5] shadow-2xs">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs font-mono font-bold">
          {(["all", "unread", "in_progress", "resolved", "archived"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg uppercase tracking-wider transition-colors shrink-0 cursor-pointer ${
                statusFilter === tab
                  ? "bg-[#081C2C] text-white"
                  : "bg-[#F9FAFB] text-[#667085] hover:bg-[#F3F4F6] hover:text-[#081C2C]"
              }`}
            >
              {tab.replace("_", " ")}
            </button>
          ))}
        </div>

        {/* Search & Reason Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Reason Filter Dropdown */}
          <div className="relative">
            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="w-full sm:w-auto rounded-xl border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] focus:border-[#2563EB] focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              <option value="takedown">Copyright / Takedowns</option>
              <option value="incorrect">Broken / Blurry Scans</option>
              <option value="missing">Missing Paper Requests</option>
              <option value="upload">Upload Issues</option>
              <option value="feedback">General Feedback</option>
              <option value="privacy">Privacy Requests</option>
            </select>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sender, email, text..."
              className="w-full rounded-xl border border-[#D9DEE5] bg-white pl-8 pr-3 py-1.5 text-xs text-[#081C2C] placeholder-[#9CA3AF] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Submissions List */}
      {loading ? (
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-2xs">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto" />
          <p className="mt-3 font-mono text-xs text-[#6B7280]">Loading contact inquiries...</p>
        </div>
      ) : submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D9DEE5] bg-white p-12 text-center shadow-2xs">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-[#2563EB]">
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-[#081C2C]">No Inquiries Found</h3>
          <p className="mt-1 text-xs text-[#667085] max-w-sm mx-auto">
            {searchQuery || statusFilter !== "all" || reasonFilter !== "all"
              ? "No contact submissions match your search or filter criteria."
              : "No contact or feedback notes have been submitted yet. New submissions will appear here automatically."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#D9DEE5] bg-white shadow-2xs divide-y divide-[#E5E7EB]">
          {submissions.map((item) => {
            const meta = REASON_METADATA[item.reason] || {
              label: item.reason,
              badgeClass: "bg-gray-50 text-gray-700 border-gray-200",
              icon: MessageSquare,
              urgency: "low",
            };
            const Icon = meta.icon;

            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 transition-colors hover:bg-[#F9FAFB] flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  item.status === "unread" ? "bg-blue-50/20" : ""
                }`}
              >
                {/* Left Column: Details */}
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Urgency / Category Badge */}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <Icon className="h-3 w-3 shrink-0" />
                      <span>{meta.label}</span>
                    </span>

                    {/* Status Badge */}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider ${
                        item.status === "unread"
                          ? "bg-blue-100 text-blue-900"
                          : item.status === "in_progress"
                          ? "bg-amber-100 text-amber-900"
                          : item.status === "resolved"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {item.status.replace("_", " ")}
                    </span>

                    {/* Replied Badge */}
                    {item.replied_at && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-1.5 py-0.5">
                        <MailCheck className="h-3 w-3" />
                        <span>Replied</span>
                      </span>
                    )}

                    <span className="text-[11px] font-mono text-[#9CA3AF]">
                      {new Date(item.created_at).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {/* Sender & Email */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#081C2C]">{item.name}</span>
                    <span className="text-[#9CA3AF]">•</span>
                    <a
                      href={`mailto:${item.email}`}
                      className="text-[#2563EB] hover:underline font-mono text-[11px]"
                    >
                      {item.email}
                    </a>
                  </div>

                  {/* Message Preview */}
                  <p className="text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
                    "{item.message}"
                  </p>

                  {/* Admin Notes Preview */}
                  {item.admin_notes && (
                    <div className="inline-block rounded-md bg-[#F1F3F5] px-2 py-0.5 text-[11px] text-[#4B5563] font-mono">
                      Note: {item.admin_notes}
                    </div>
                  )}
                </div>

                {/* Right Column: Actions */}
                <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#E5E7EB]">
                  {/* View & Reply Button */}
                  <button
                    type="button"
                    onClick={() => openDetailModal(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>View & Reply</span>
                  </button>

                  {/* Quick Status Select */}
                  <select
                    value={item.status}
                    onChange={(e) =>
                      handleQuickStatusChange(item.id, e.target.value as ContactStatus)
                    }
                    className="rounded-xl border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs font-semibold text-[#081C2C] cursor-pointer focus:border-[#2563EB] focus:outline-none"
                    title="Change Status"
                  >
                    <option value="unread">Unread</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="archived">Archived</option>
                  </select>

                  {/* Delete Button */}
                  <button
                    type="button"
                    onClick={() => setDeletingItem(item)}
                    className="rounded-xl border border-[#E5E7EB] p-2 text-[#9CA3AF] hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition-colors cursor-pointer"
                    title="Delete Inquiry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* DETAIL & INSTITUTIONAL AUTO-REPLY MODAL                 */}
      {/* ======================================================== */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-[#D9DEE5] my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4 bg-[#F9FAFB]">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-100 text-[#2563EB]">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#081C2C]">
                    Inquiry Details & Official Reply Console
                  </h3>
                  <p className="text-[11px] font-mono text-[#6B7280]">
                    Inquiry ID: {selectedItem.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#E5E7EB] hover:text-[#081C2C] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Submitter Metadata Card */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#6B7280]">Submitted By</div>
                    <div className="text-sm font-bold text-[#081C2C]">{selectedItem.name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6B7280]">Contact Email</div>
                    <div className="text-xs font-mono font-bold text-[#2563EB] flex items-center gap-1.5">
                      <span>{selectedItem.email}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedItem.email);
                          toast("Email copied", "success");
                        }}
                        className="p-0.5 text-[#9CA3AF] hover:text-[#2563EB] cursor-pointer"
                        title="Copy Email"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6B7280]">Received At</div>
                    <div className="text-xs font-mono text-[#081C2C]">
                      {new Date(selectedItem.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-2">
                  <span className="text-xs text-[#6B7280]">Category:</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${
                      REASON_METADATA[selectedItem.reason]?.badgeClass || "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {REASON_METADATA[selectedItem.reason]?.label || selectedItem.reason}
                  </span>
                </div>
              </div>

              {/* Original Message */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Original Student Message:
                </label>
                <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 text-xs text-[#1F2937] leading-relaxed whitespace-pre-wrap select-text">
                  {selectedItem.message}
                </div>
              </div>

              {/* Internal Admin Notes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Internal Moderator Notes:
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Verified with Exam Section; rescan scheduled for tomorrow"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Official Email Reply Composer */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Send className="h-4 w-4 text-[#2563EB]" />
                    <span className="text-xs font-bold text-[#081C2C]">
                      Official Institutional Email Reply
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-mono text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">
                    <span>Sender: {settings?.contactEmail || "contact@mpcquestions.com"}</span>
                  </div>
                </div>

                {/* Template Fast Selector */}
                <div>
                  <span className="text-[11px] font-semibold text-[#6B7280] block mb-1">
                    Apply Response Template:
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => applyTemplate("resolved")}
                      className="rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      ✓ Acknowledge & Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTemplate("review")}
                      className="rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      ⏳ Under Moderation
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTemplate("clarify")}
                      className="rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      ❓ Request Details
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTemplate("takedown")}
                      className="rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:border-red-400 transition-colors cursor-pointer"
                    >
                      🛡️ Takedown Notice
                    </button>
                  </div>
                </div>

                {/* Subject Line */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Subject Line:
                  </label>
                  <input
                    type="text"
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                    className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] font-mono focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {/* Reply Body */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Email Body Content:
                  </label>
                  <textarea
                    rows={6}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    className="w-full rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs text-[#081C2C] leading-relaxed font-mono focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {/* Dispatch Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-200">
                  <div className="flex items-center gap-2">
                    {/* Launch Mail Client */}
                    <button
                      type="button"
                      onClick={handleLaunchMailClient}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#2563EB] text-[#2563EB] px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 transition-colors shadow-2xs cursor-pointer"
                      title="Opens your desktop/browser email client pre-addressed to the student"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Launch Mail Client (mailto:)</span>
                    </button>

                    {/* Copy Text */}
                    <button
                      type="button"
                      onClick={handleCopyReplyText}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#D9DEE5] text-[#081C2C] px-3 py-1.5 text-xs font-semibold hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                      title="Copy full email text for Webmail (Gmail/Proton)"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Email Draft</span>
                    </button>
                  </div>

                  {/* Mark as Replied & Save */}
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleSaveAndMarkReplied}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] text-white px-4 py-2 text-xs font-bold hover:bg-[#1D4ED8] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{actionBusy ? "Saving..." : "Mark as Replied & Resolve"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#E5E7EB] px-6 py-3 bg-[#F9FAFB]">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6B7280]">Update Status:</span>
                <select
                  value={selectedItem.status}
                  onChange={(e) =>
                    handleQuickStatusChange(selectedItem.id, e.target.value as ContactStatus)
                  }
                  className="rounded-lg border border-[#D9DEE5] bg-white px-2 py-1 text-xs font-semibold text-[#081C2C] cursor-pointer"
                >
                  <option value="unread">Unread</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-xl border border-[#D9DEE5] bg-white px-4 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DANGEROUS ACTION MODAL FOR DELETION                      */}
      {/* ======================================================== */}
      <DangerousActionModal
        isOpen={Boolean(deletingItem)}
        title="Delete Contact Inquiry"
        description={`Are you sure you want to permanently delete the inquiry from ${deletingItem?.name} (${deletingItem?.email})? This action cannot be undone.`}
        confirmButtonText="DELETE INQUIRY"
        onConfirm={handleDeleteSubmission}
        onClose={() => setDeletingItem(null)}
        loading={actionBusy}
      />
    </div>
  );
}
