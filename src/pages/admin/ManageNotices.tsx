import {
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  Megaphone,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NoticeModal } from "@/components/NoticeModal";
import { useToast } from "@/components/Toast";
import { NoticeButtonBuilder } from "@/components/admin/NoticeButtonBuilder";
import { NoticeImageUploader } from "@/components/admin/NoticeImageUploader";
import { NoticeRichEditor } from "@/components/admin/NoticeRichEditor";
import {
  NOTICE_TYPES,
  createNotice,
  deleteNotice,
  getAllAdminNotices,
  setNoticeStatus,
  updateNotice,
  type Notice,
  type NoticeButton,
  type NoticeStatus,
  type NoticeType,
} from "@/services/noticeService";
import { uploadNoticeImageToR2 } from "@/services/storageService";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { logAdminAction } from "@/services/auditService";

export default function ManageNotices() {
  const toast = useToast();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | NoticeStatus>("all");

  // Editor Dialog State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);

  // Editor Form Fields
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [noticeType, setNoticeType] = useState<NoticeType>("important");
  const [priority, setPriority] = useState<number>(100);
  const [status, setStatus] = useState<NoticeStatus>("published");
  const [startAt, setStartAt] = useState<string>("");
  const [endAt, setEndAt] = useState<string>("");
  const [buttons, setButtons] = useState<NoticeButton[]>([]);

  // Image Upload State
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [existingStorageKey, setExistingStorageKey] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  // Live Preview Modal State
  const [previewNotice, setPreviewNotice] = useState<Notice | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Dangerous Action Modal State
  const [deletingNotice, setDeletingNotice] = useState<Notice | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Load notices
  const loadNotices = async () => {
    try {
      setLoading(true);
      const data = await getAllAdminNotices();
      setNotices(data);
    } catch (err: any) {
      toast(err.message || "Failed to load notices", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  // Filter notices by tab
  const filteredNotices = notices.filter((n) => {
    if (activeTab === "all") return true;
    return n.status === activeTab;
  });

  const openCreateDialog = () => {
    setEditingNotice(null);
    setTitle("");
    setContent(
      `<p>Help us build the MPC Questions archive!</p><p>We need previous-year question papers from MPC students. If you have old question papers on your phone or laptop, upload them and help another MPC student prepare better.</p>`
    );
    setNoticeType("request");
    setPriority(100);
    setStatus("published");
    setStartAt("");
    setEndAt("");
    setButtons([
      {
        label: "Upload Question Paper",
        action_type: "internal",
        target: "/upload",
        sort_order: 0,
        style: "primary",
      },
      {
        label: "Browse Archive",
        action_type: "internal",
        target: "/questions",
        sort_order: 1,
        style: "secondary",
      },
    ]);
    setSelectedImageFile(null);
    setExistingImageUrl(null);
    setExistingStorageKey(null);
    setRemoveExistingImage(false);
    setIsEditorOpen(true);
  };

  const openEditDialog = (notice: Notice) => {
    setEditingNotice(notice);
    setTitle(notice.title);
    setContent(notice.content);
    setNoticeType(notice.notice_type);
    setPriority(notice.priority || 0);
    setStatus(notice.status);
    setStartAt(notice.start_at ? notice.start_at.slice(0, 16) : "");
    setEndAt(notice.end_at ? notice.end_at.slice(0, 16) : "");
    setButtons(notice.buttons ? [...notice.buttons] : []);
    setSelectedImageFile(null);
    setExistingImageUrl(notice.image_url || null);
    setExistingStorageKey(notice.image_storage_key || null);
    setRemoveExistingImage(false);
    setIsEditorOpen(true);
  };

  const handleOpenLivePreview = (noticeToPreview?: Notice) => {
    if (noticeToPreview) {
      setPreviewNotice(noticeToPreview);
      setIsPreviewOpen(true);
      return;
    }

    // Build preview from form state
    const previewData: Notice = {
      id: editingNotice?.id || "preview-id",
      title: title || "Untitled Notice",
      content: content || "<p>Notice content preview...</p>",
      notice_type: noticeType,
      status: status,
      priority: priority,
      image_url: selectedImageFile
        ? URL.createObjectURL(selectedImageFile)
        : removeExistingImage
        ? null
        : existingImageUrl,
      buttons: buttons,
    };
    setPreviewNotice(previewData);
    setIsPreviewOpen(true);
  };

  const handleSaveNotice = async (overrideStatus?: NoticeStatus) => {
    if (!title.trim()) {
      toast("Notice title is required.", "error");
      return;
    }
    if (!content.trim()) {
      toast("Notice content is required.", "error");
      return;
    }

    if (startAt && endAt && new Date(startAt) > new Date(endAt)) {
      toast("End date cannot be earlier than start date.", "error");
      return;
    }

    setSaving(true);
    try {
      const finalStatus = overrideStatus || status;

      if (editingNotice) {
        // UPDATE existing notice
        let imageUrl = removeExistingImage ? null : existingImageUrl;
        let storageKey = removeExistingImage ? null : existingStorageKey;

        // Upload replacement image if picked
        if (selectedImageFile) {
          const uploadRes = await uploadNoticeImageToR2(
            editingNotice.id,
            selectedImageFile
          );
          imageUrl = uploadRes.publicUrl;
          storageKey = uploadRes.storageKey;
        }

        await updateNotice(
          editingNotice.id,
          {
            title,
            content,
            notice_type: noticeType,
            status: finalStatus,
            priority,
            image_url: imageUrl,
            image_storage_key: storageKey,
            start_at: startAt ? new Date(startAt).toISOString() : null,
            end_at: endAt ? new Date(endAt).toISOString() : null,
          },
          buttons
        );
        await logAdminAction({
          action: "NOTICE_UPDATE",
          targetType: "notices",
          targetId: editingNotice.id,
          metadata: { title },
        });

        toast("Notice updated successfully", "success");
      } else {
        // CREATE new notice
        const tempId = crypto.randomUUID();
        let imageUrl: string | null = null;
        let storageKey: string | null = null;

        if (selectedImageFile) {
          const uploadRes = await uploadNoticeImageToR2(tempId, selectedImageFile);
          imageUrl = uploadRes.publicUrl;
          storageKey = uploadRes.storageKey;
        }

        await createNotice(
          {
            title,
            content,
            notice_type: noticeType,
            status: finalStatus,
            priority,
            image_url: imageUrl,
            image_storage_key: storageKey,
            start_at: startAt ? new Date(startAt).toISOString() : null,
            end_at: endAt ? new Date(endAt).toISOString() : null,
          },
          buttons
        );
        await logAdminAction({
          action: "NOTICE_CREATE",
          targetType: "notices",
          metadata: { title, noticeType },
        });

        toast(
          finalStatus === "published"
            ? "Notice published successfully!"
            : "Notice saved as draft",
          "success"
        );
      }

      setIsEditorOpen(false);
      await loadNotices();
    } catch (err: any) {
      toast(err.message || "Failed to save notice", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (notice: Notice, newStatus: NoticeStatus) => {
    try {
      await setNoticeStatus(notice.id, newStatus);
      await logAdminAction({
        action: "NOTICE_STATUS_CHANGE",
        targetType: "notices",
        targetId: notice.id,
        metadata: { title: notice.title, newStatus },
      });
      toast(`Notice marked as ${newStatus}`, "success");
      await loadNotices();
    } catch (err: any) {
      toast(err.message || "Failed to update notice status", "error");
    }
  };

  const handleDelete = (notice: Notice) => {
    setDeletingNotice(notice);
  };

  const handleConfirmDelete = async () => {
    if (!deletingNotice) return;
    setDeleteBusy(true);
    try {
      await deleteNotice(deletingNotice.id, deletingNotice.image_storage_key);
      await logAdminAction({
        action: "NOTICE_DELETE",
        targetType: "notices",
        targetId: deletingNotice.id,
        metadata: { title: deletingNotice.title },
      });
      toast("Notice deleted successfully", "info");
      setDeletingNotice(null);
      await loadNotices();
    } catch (err: any) {
      toast(err.message || "Failed to delete notice", "error");
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#D9DEE5] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C]">
            Important Notices & Announcements
          </h1>
          <p className="mt-1 text-xs text-[#667085]">
            Manage popup announcements and calls-to-action shown to visitors across MPC Questions.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateDialog}
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create Notice</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D9DEE5] pb-2">
        {(
          [
            { id: "all", label: "All Notices", count: notices.length },
            {
              id: "published",
              label: "Published",
              count: notices.filter((n) => n.status === "published").length,
            },
            {
              id: "scheduled",
              label: "Scheduled",
              count: notices.filter((n) => n.status === "scheduled").length,
            },
            {
              id: "draft",
              label: "Drafts",
              count: notices.filter((n) => n.status === "draft").length,
            },
            {
              id: "archived",
              label: "Archived",
              count: notices.filter((n) => n.status === "archived").length,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab.id
                ? "bg-[#081C2C] text-white shadow-2xs"
                : "text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                activeTab === tab.id
                  ? "bg-white/20 text-white"
                  : "bg-[#EAEFE9] text-[#4B5563]"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Notices List */}
      {loading ? (
        <div className="py-12 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto" />
          <p className="mt-3 font-mono text-xs text-[#667085]">Loading notices...</p>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D9DEE5] p-12 text-center bg-white shadow-2xs">
          <Megaphone className="h-10 w-10 text-[#98A2B3] mx-auto mb-3" />
          <h3 className="font-bold text-[#081C2C] text-sm">No notices found</h3>
          <p className="font-mono text-xs text-[#667085] mt-1">
            {activeTab === "all"
              ? "You haven't created any notices yet. Click 'Create Notice' to add one."
              : `No notices currently in ${activeTab} status.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNotices.map((notice) => {
            const typeConfig =
              NOTICE_TYPES.find((t) => t.id === notice.notice_type) || NOTICE_TYPES[0];
            const isPublished = notice.status === "published";
            const isDraft = notice.status === "draft";
            const isScheduled = notice.status === "scheduled";
            const isArchived = notice.status === "archived";

            return (
              <div
                key={notice.id}
                className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-paper flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#2563EB]/40 transition-colors"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                      {typeConfig.badge}
                    </span>

                    {/* Status Pill */}
                    {isPublished && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Published</span>
                      </span>
                    )}
                    {isScheduled && (
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                        <Clock className="h-3 w-3" />
                        <span>Scheduled</span>
                      </span>
                    )}
                    {isDraft && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700">
                        <FileEdit className="h-3 w-3" />
                        <span>Draft</span>
                      </span>
                    )}
                    {isArchived && (
                      <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 font-mono text-[10px] font-bold text-gray-600">
                        <Archive className="h-3 w-3" />
                        <span>Archived</span>
                      </span>
                    )}

                    <span className="font-mono text-[11px] text-[#667085]">
                      Priority: <strong className="text-[#081C2C]">{notice.priority}</strong>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#081C2C] truncate">
                    {notice.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#667085] font-mono">
                    {notice.image_url && <span>🖼️ Banner attached</span>}
                    {notice.buttons && notice.buttons.length > 0 && (
                      <span>🔘 {notice.buttons.length} Action Button(s)</span>
                    )}
                    {notice.start_at && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        From {new Date(notice.start_at).toLocaleDateString("en-IN")}
                      </span>
                    )}
                    {notice.end_at && (
                      <span>
                        Until {new Date(notice.end_at).toLocaleDateString("en-IN")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 border-t md:border-t-0 pt-3 md:pt-0 border-[#D9DEE5]/60">
                  <button
                    type="button"
                    onClick={() => handleOpenLivePreview(notice)}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs font-bold text-[#4B5563] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer"
                    title="Preview public modal"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditDialog(notice)}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
                    title="Edit notice"
                  >
                    <FileEdit className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>Edit</span>
                  </button>

                  {isPublished ? (
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(notice, "draft")}
                      className="flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 font-mono text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                      title="Unpublish to Draft"
                    >
                      <span>Unpublish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(notice, "published")}
                      className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 font-mono text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-2xs cursor-pointer"
                      title="Publish now"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </button>
                  )}

                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(notice, "archived")}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-[#D9DEE5] text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] cursor-pointer"
                      title="Archive notice"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(notice)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    title="Delete notice"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Modal / Drawer */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#081C2C]/50 transition-opacity"
            onClick={() => !saving && setIsEditorOpen(false)}
          />

          <div className="relative z-10 w-full max-w-3xl rounded-2xl border border-[#D9DEE5] bg-white shadow-2xl flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#D9DEE5] px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-[#081C2C]">
                  {editingNotice ? "Edit Notice" : "Create New Notice"}
                </h2>
                <p className="text-xs text-[#667085]">
                  Configure notice details, typography, banner image and action buttons.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setIsEditorOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Row 1: Notice Type & Priority */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    Notice Type / Label *
                  </label>
                  <select
                    value={noticeType}
                    onChange={(e) => setNoticeType(e.target.value as NoticeType)}
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  >
                    {NOTICE_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} ({t.badge})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    Priority (Higher wins)
                  </label>
                  <input
                    type="number"
                    value={priority}
                    onChange={(e) => setPriority(parseInt(e.target.value, 10) || 0)}
                    placeholder="100"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                  Notice Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Help Us Build the MPC Questions Archive"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2.5 text-sm font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Rich Content Editor */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Notice Content (Rich Text) *
                </label>
                <NoticeRichEditor
                  value={content}
                  onChange={(val) => setContent(val)}
                  placeholder="Write clear, welcoming copy for students..."
                />
              </div>

              {/* Image Uploader */}
              <NoticeImageUploader
                currentImageUrl={removeExistingImage ? null : existingImageUrl}
                onImageSelected={(file) => {
                  setSelectedImageFile(file);
                  setRemoveExistingImage(false);
                }}
                onImageRemoved={() => {
                  setSelectedImageFile(null);
                  setRemoveExistingImage(true);
                }}
              />

              {/* Button Builder */}
              <NoticeButtonBuilder buttons={buttons} onChange={setButtons} />

              {/* Schedule Timing (Optional) */}
              <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4]/50 p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#081C2C]">
                  <Clock className="h-4 w-4 text-[#2563EB]" />
                  <span>Display Schedule (Optional)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                      Start Showing At
                    </label>
                    <input
                      type="datetime-local"
                      value={startAt}
                      onChange={(e) => setStartAt(e.target.value)}
                      className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] text-[#667085]">
                      Leave empty to start immediately when published
                    </span>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                      Stop Showing At
                    </label>
                    <input
                      type="datetime-local"
                      value={endAt}
                      onChange={(e) => setEndAt(e.target.value)}
                      className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] text-[#667085]">
                      Leave empty to remain active indefinitely
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Selector */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Publishing Status
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {(
                    [
                      { id: "published", label: "Published Now" },
                      { id: "draft", label: "Draft (Hidden)" },
                      { id: "scheduled", label: "Scheduled" },
                      { id: "archived", label: "Archived" },
                    ] as const
                  ).map((s) => (
                    <label
                      key={s.id}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#081C2C] cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="status_radio"
                        value={s.id}
                        checked={status === s.id}
                        onChange={() => setStatus(s.id)}
                        className="text-[#2563EB]"
                      />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="border-t border-[#D9DEE5] bg-[#F7F7F4]/80 px-6 py-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleOpenLivePreview()}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
              >
                <Eye className="h-4 w-4 text-[#2563EB]" />
                <span>Live Preview</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsEditorOpen(false)}
                  className="flex-1 sm:flex-none h-10 items-center justify-center rounded-xl border border-[#D9DEE5] bg-white px-4 font-mono text-xs font-bold text-[#667085] hover:bg-[#F7F7F4] cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveNotice("draft")}
                  className="flex-1 sm:flex-none h-10 items-center justify-center rounded-xl border border-[#D9DEE5] bg-white px-4 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] shadow-2xs cursor-pointer"
                >
                  Save Draft
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveNotice()}
                  className="flex-1 sm:flex-none flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Save & Publish"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal instance */}
      <NoticeModal
        notice={previewNotice}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        isPreview={true}
      />

      {/* Dangerous Action Confirmation Modal */}
      <DangerousActionModal
        open={Boolean(deletingNotice)}
        onClose={() => setDeletingNotice(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Announcement Notice"
        description="This notice and all associated action buttons will be permanently deleted. This action cannot be undone."
        itemName={deletingNotice?.title}
        confirmationKeyword="DELETE"
        confirmButtonText="Delete Notice Permanently"
        busy={deleteBusy}
      />
    </div>
  );
}
