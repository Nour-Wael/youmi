import {
  Check,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import type {PublicLocalProfile} from '../../lib/localRepository.ts';
import {
  PROFILE_AVATAR_COLORS,
  shortProfileTag,
  validatePinFormat,
} from '../../lib/profileCrypto.ts';
import {Modal} from '../ui/Modal.tsx';

interface ProfilesSectionProps {
  profiles: PublicLocalProfile[];
  activeProfile: PublicLocalProfile;
  onSwitchProfile: (profileId: string) => Promise<void>;
  onCreateProfile: (options: {
    displayName: string;
    avatarColor: string;
    seedStarter: boolean;
    pin?: string;
  }) => Promise<void>;
  onRenameProfile: (profileId: string, displayName: string, avatarColor: string) => Promise<void>;
  onSetPin: (profileId: string, pin: string) => Promise<void>;
  onRemovePin: (profileId: string, currentPin: string) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
}

export function ProfilesSection({
  profiles,
  activeProfile,
  onSwitchProfile,
  onCreateProfile,
  onRenameProfile,
  onSetPin,
  onRemovePin,
  onDeleteProfile,
}: ProfilesSectionProps) {
  const {t} = useLanguage();

  // Create profile modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(PROFILE_AVATAR_COLORS[1]);
  const [newSeed, setNewSeed] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Rename modal
  const [editing, setEditing] = useState<PublicLocalProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(PROFILE_AVATAR_COLORS[0]);

  // PIN modal
  const [pinTarget, setPinTarget] = useState<PublicLocalProfile | null>(null);
  const [pinMode, setPinMode] = useState<'set' | 'remove'>('set');
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<PublicLocalProfile | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newName.trim()) {
      setCreateError(t('Please enter a name for this profile.', 'يرجى كتابة اسم للملف.'));
      return;
    }
    if (newPin.trim()) {
      const err = validatePinFormat(newPin);
      if (err) {
        setCreateError(t('PIN must be 4 to 8 digits.', 'يجب أن يتكون رمز PIN من 4 إلى 8 أرقام.'));
        return;
      }
    }
    setBusy(true);
    try {
      await onCreateProfile({
        displayName: newName.trim(),
        avatarColor: newColor,
        seedStarter: newSeed,
        pin: newPin.trim() || undefined,
      });
      setCreateOpen(false);
      setNewName('');
      setNewPin('');
      setNewSeed(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : t('Could not create profile.', 'تعذر إنشاء الملف.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editName.trim()) return;
    setBusy(true);
    try {
      await onRenameProfile(editing.id, editName.trim(), editColor);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    setPinError(null);
    if (pinMode === 'set') {
      const err = validatePinFormat(pinInput);
      if (err) {
        setPinError(t('PIN must be 4 to 8 digits.', 'يجب أن يتكون رمز PIN من 4 إلى 8 أرقام.'));
        return;
      }
      if (pinInput !== pinConfirm) {
        setPinError(t('PIN entries do not match.', 'رمزا PIN غير متطابقين.'));
        return;
      }
      setBusy(true);
      try {
        await onSetPin(pinTarget.id, pinInput);
        setPinTarget(null);
        setPinInput('');
        setPinConfirm('');
      } catch (err) {
        setPinError(err instanceof Error ? err.message : t('Could not update PIN.', 'تعذر تحديث الرمز.'));
      } finally {
        setBusy(false);
      }
    } else {
      setBusy(true);
      try {
        await onRemovePin(pinTarget.id, pinInput);
        setPinTarget(null);
        setPinInput('');
      } catch (err) {
        setPinError(err instanceof Error ? err.message : t('Incorrect PIN.', 'رمز PIN غير صحيح.'));
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <section className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
            <Users className="h-4.5 w-4.5 text-[var(--accent-lavender)]" />
            {t('Local Profiles', 'الملفات المحلية')}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {t(
              'Every profile keeps its own private tasks, journals, photos, habits, and settings saved directly on this device.',
              'يحتفظ كل ملف بمهامه ومذكراته وصوره وعاداته وإعداداته بشكل منفصل تمامًا على هذا الجهاز.',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setNewColor(PROFILE_AVATAR_COLORS[profiles.length % PROFILE_AVATAR_COLORS.length]);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white hover:opacity-92"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('New profile', 'ملف جديد')}
        </button>
      </div>

      <div className="space-y-2.5">
        {profiles.map((profile) => {
          const isActive = profile.id === activeProfile.id;
          return (
            <div
              key={profile.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                isActive
                  ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/35'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/60'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-sm"
                  style={{backgroundColor: profile.avatarColor}}
                >
                  {(profile.displayName[0] ?? 'Y').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {profile.displayName}
                    </p>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-lavender)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-lavender)]">
                        <Check className="h-3 w-3" />
                        {t('Active', 'نشط')}
                      </span>
                    )}
                    {profile.pinEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                        <Lock className="h-2.5 w-2.5" />
                        {t('PIN locked', 'محمي برمز')}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {t('Device ID', 'معرّف الجهاز')}: {shortProfileTag(profile.id)}
                    {profile.cloudAccountEmail ? ` · ${t('Backed up', 'مرتبط بنسخة سحابية')}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!isActive && (
                  <button
                    type="button"
                    onClick={() => void onSwitchProfile(profile.id)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-lavender)]"
                  >
                    {t('Switch', 'تبديل')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditing(profile);
                    setEditName(profile.displayName);
                    setEditColor(profile.avatarColor);
                  }}
                  title={t('Rename profile', 'إعادة تسمية الملف')}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinTarget(profile);
                    setPinMode(profile.pinEnabled ? 'remove' : 'set');
                    setPinInput('');
                    setPinConfirm('');
                    setPinError(null);
                  }}
                  title={profile.pinEnabled ? t('Remove PIN lock', 'إزالة قفل الرمز') : t('Protect with PIN', 'حماية برمز PIN')}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-lavender)]"
                >
                  {profile.pinEnabled ? <Unlock className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                </button>
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(profile)}
                    title={t('Delete profile', 'حذف الملف')}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DC94A7]/40 bg-[#FAE7EC]/50 text-[#8E3C54] hover:bg-[#FAE7EC] dark:bg-[#443140] dark:text-[#F5C5D2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Profile Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('Create a new local profile', 'إنشاء ملف محلي جديد')}
        subtitle={t(
          'Starts completely separate on this device with its own unique ID.',
          'يبدأ بمساحة منفصلة تمامًا على هذا الجهاز بمعرّف خاص.',
        )}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Profile name', 'اسم الملف')}
            </label>
            <input
              type="text"
              dir="auto"
              maxLength={40}
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('e.g., Personal, Study, Travel', 'مثال: شخصي، دراسة، سفر')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Badge color', 'لون الشارة')}
            </label>
            <div className="flex flex-wrap gap-2">
              {PROFILE_AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewColor(color)}
                  className={`h-8 w-8 rounded-xl transition-transform ${
                    newColor === color ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2' : ''
                  }`}
                  style={{backgroundColor: color}}
                  aria-label={color}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Optional PIN lock (4–8 digits)', 'رمز PIN اختياري (4–8 أرقام)')}
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder={t('Leave empty for no PIN', 'اتركه فارغًا بدون قفل')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm tracking-widest"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={newSeed}
              onChange={(e) => setNewSeed(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent-lavender)]"
            />
            {t('Include gentle starter examples', 'إضافة أمثلة البداية اللطيفة')}
          </label>

          {createError && (
            <p className="rounded-xl bg-[#FAE7EC] px-3 py-2 text-xs font-medium text-[#8E3C54]">
              {createError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]"
            >
              {t('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? t('Creating...', 'جارٍ الإنشاء...') : t('Create profile', 'إنشاء الملف')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={t('Edit profile', 'تعديل الملف')}
      >
        <form onSubmit={(e) => void handleRename(e)} className="space-y-4">
          <input
            type="text"
            dir="auto"
            maxLength={40}
            required
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            {PROFILE_AVATAR_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setEditColor(color)}
                className={`h-8 w-8 rounded-xl ${
                  editColor === color ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2' : ''
                }`}
                style={{backgroundColor: color}}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]"
            >
              {t('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t('Save', 'حفظ')}
            </button>
          </div>
        </form>
      </Modal>

      {/* PIN Setup / Remove Modal */}
      <Modal
        open={Boolean(pinTarget)}
        onClose={() => setPinTarget(null)}
        title={
          pinMode === 'set'
            ? t('Protect profile with a PIN', 'حماية الملف برمز PIN')
            : t('Remove profile PIN', 'إزالة رمز PIN')
        }
        subtitle={
          pinMode === 'set'
            ? t(
                'Your PIN is hashed securely on this device with a unique salt (PBKDF2).',
                'يُشفّر الرمز محليًا على هذا الجهاز باستخدام تجزئة آمنة مع salt عشوائي.',
              )
            : t('Enter the current PIN to unlock this profile permanently.', 'أدخل رمز PIN الحالي لإزالة القفل.')
        }
      >
        <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-3.5">
          {pinTarget?.pinEnabled && (
            <div className="flex justify-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => { setPinMode('remove'); setPinError(null); setPinInput(''); setPinConfirm(''); }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  pinMode === 'remove'
                    ? 'bg-[#FAE7EC] text-[#8E3C54]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('Remove PIN', 'إزالة الرمز')}
              </button>
              <button
                type="button"
                onClick={() => { setPinMode('set'); setPinError(null); setPinInput(''); setPinConfirm(''); }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  pinMode === 'set'
                    ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('Change PIN', 'تغيير الرمز')}
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {pinMode === 'set' ? t('New PIN (4–8 digits)', 'رمز PIN جديد (4–8 أرقام)') : t('Current PIN', 'الرمز الحالي')}
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-center text-base tracking-[0.3em]"
            />
          </div>

          {pinMode === 'set' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Confirm PIN', 'تأكيد الرمز')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                required
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 8))}
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-center text-base tracking-[0.3em]"
              />
            </div>
          )}

          {pinError && (
            <p className="rounded-xl bg-[#FAE7EC] px-3 py-2 text-xs font-medium text-[#8E3C54]">
              {pinError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPinTarget(null)}
              className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]"
            >
              {t('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`rounded-2xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                pinMode === 'remove' ? 'bg-[#B35D72]' : 'bg-[var(--accent-lavender)]'
              }`}
            >
              {pinMode === 'remove' ? t('Remove PIN', 'إزالة الرمز') : t('Save PIN', 'حفظ الرمز')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Profile Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t('Delete this local profile?', 'حذف هذا الملف المحلي؟')}
        subtitle={t(
          'This removes only this profile’s tasks, habits, journal pages, and settings from this device. Other profiles stay untouched.',
          'سيتم حذف مهام وعادات ومذكرات وإعدادات هذا الملف فقط من الجهاز، ولن تتأثر الملفات الأخرى.',
        )}
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!deleteTarget) return;
              setBusy(true);
              try {
                await onDeleteProfile(deleteTarget.id);
                setDeleteTarget(null);
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-2xl bg-[#B35D72] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {t('Delete profile', 'حذف الملف')}
          </button>
        </div>
      </Modal>
    </section>
  );
}
