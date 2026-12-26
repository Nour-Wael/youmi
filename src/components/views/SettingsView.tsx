import {Bell, Moon, RefreshCw, Sun, Trash2} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import type {AuthUser} from '../../lib/auth-client.ts';
import {LanguageSwitcher, useLanguage} from '../../lib/i18n.tsx';
import type {SyncStateRecord} from '../../lib/localDb.ts';
import type {PublicLocalProfile} from '../../lib/localRepository.ts';
import {SCENE_MODE_LABELS} from '../../lib/translations.ts';
import type {Preferences, ThemeMode, TimeOfDay} from '../../types/planner.ts';
import {PWAInstallButton, PWAUpdateCheckButton} from '../PWAWidgets.tsx';
import {CloudAccountSection} from '../settings/CloudAccountSection.tsx';
import {LocalPersonalizationCard} from '../settings/LocalPersonalizationCard.tsx';
import {ProfilesSection} from '../settings/ProfilesSection.tsx';
import {Modal} from '../ui/Modal.tsx';

interface SettingsViewProps {
  profiles: PublicLocalProfile[];
  activeProfile: PublicLocalProfile;
  cloudUser: AuthUser | null;
  syncState: SyncStateRecord | null;
  preferences: Preferences;
  onUpdatePreferences: (patch: Partial<Preferences>) => Promise<void>;
  onSwitchProfile: (profileId: string) => Promise<void>;
  onCreateProfile: (options: {
    displayName: string;
    avatarColor: string;
    seedStarter: boolean;
    pin?: string;
  }) => Promise<void>;
  onRenameProfile: (profileId: string, displayName: string, avatarColor: string) => Promise<void>;
  onSetProfilePin: (profileId: string, pin: string) => Promise<void>;
  onRemoveProfilePin: (profileId: string, currentPin: string) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onOpenAuthModal: () => void;
  onSyncNow: () => Promise<void>;
  onRestoreFromCloud: () => Promise<void>;
  onCloudSignOut: () => Promise<void>;
  onClearAllData: () => Promise<void>;
  onRestoreSampleData: () => Promise<void>;
  onOpenCompanion?: () => void;
}

export function SettingsView({
  profiles,
  activeProfile,
  cloudUser,
  syncState,
  preferences,
  onUpdatePreferences,
  onSwitchProfile,
  onCreateProfile,
  onRenameProfile,
  onSetProfilePin,
  onRemoveProfilePin,
  onDeleteProfile,
  onOpenAuthModal,
  onSyncNow,
  onRestoreFromCloud,
  onCloudSignOut,
  onClearAllData,
  onRestoreSampleData,
  onOpenCompanion,
}: SettingsViewProps) {
  const {t, bi} = useLanguage();
  const [greetingName, setGreetingName] = useState(preferences.greetingName);
  const [atmosphereLabel, setAtmosphereLabel] = useState(preferences.atmosphereLabel);
  const [waterGoalMl, setWaterGoalMl] = useState(preferences.waterGoalMl);
  const [glassSizeMl, setGlassSizeMl] = useState(preferences.glassSizeMl);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdatePreferences({
        greetingName: greetingName.trim() || 'Friend',
        atmosphereLabel: atmosphereLabel.trim(),
        waterGoalMl: Number(waterGoalMl) || 2000,
        glassSizeMl: Number(glassSizeMl) || 250,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-rise mx-auto max-w-3xl space-y-6 pb-8">
      <div>
        <h1 className="text-[26px] leading-[1.35] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
          {t('Settings', 'الإعدادات')}
        </h1>
        <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
          {t(
            'Tailor YOUMI’s look, language, local profiles, and optional cloud backup.',
            'خصّص مظهر يومي واللغة والملفات المحلية والنسخ الاحتياطي الاختياري.',
          )}
        </p>
      </div>

      {/* Language Mode */}
      <section className="youmi-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
            {t('Language Experience', 'لغة التطبيق')}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {t(
              'Choose Arabic (RTL) or English (LTR). Saved separately for each profile.',
              'اختاري العربية أو الإنجليزية. تُحفظ اللغة بشكل مستقل لكل ملف.',
            )}
          </p>
        </div>
        <LanguageSwitcher
          mode={preferences.languageMode === 'ar' ? 'ar' : 'en'}
          onChange={(languageMode) => void onUpdatePreferences({languageMode})}
        />
      </section>

      {onOpenCompanion && (
        <section className="youmi-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]">
              <Bell className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
                {t('Rouh Youmi · Notifications & Reminders', 'روح يومي · الإشعارات والتذكيرات')}
              </h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                {t(
                  'Configure prayers, Morning & Evening Adhkar, habit schedules, quiet hours, and motivational notes.',
                  'خصّصي مواقيت الصلاة وأذكار الصباح والمساء وتذكير العادات وساعات الهدوء والرسائل التحفيزية.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCompanion}
            className="cursor-pointer rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-92"
          >
            {t('Open Spiritual Companion', 'فتح روح يومي')}
          </button>
        </section>
      )}

      {/* Local-Only Optional Name & Single-Language Notification Personalization */}
      <LocalPersonalizationCard
        profileId={activeProfile.id}
        profileDisplayName={activeProfile.displayName}
      />

      {/* Local Profiles (Guest-First & Isolated) */}
      <ProfilesSection
        profiles={profiles}
        activeProfile={activeProfile}
        onSwitchProfile={onSwitchProfile}
        onCreateProfile={onCreateProfile}
        onRenameProfile={onRenameProfile}
        onSetPin={onSetProfilePin}
        onRemovePin={onRemoveProfilePin}
        onDeleteProfile={onDeleteProfile}
      />

      {/* Optional Cloud Account & Safe Sync */}
      <CloudAccountSection
        activeProfile={activeProfile}
        cloudUser={cloudUser}
        syncState={syncState}
        onOpenAuthModal={onOpenAuthModal}
        onSyncNow={onSyncNow}
        onRestoreFromCloud={onRestoreFromCloud}
        onCloudSignOut={onCloudSignOut}
      />

      {/* Theme & Hero Atmosphere */}
      <section className="youmi-surface space-y-5 rounded-3xl p-5 sm:p-6">
        <div>
          <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
            {t('Theme mode', 'مظهر التطبيق')}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {t(
              'Switch between warm daylight and calm twilight plum.',
              'بدّلي بين إشراقة الصباح الدافئة وهدوء المساء.',
            )}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {([
              {id: 'morning', label: t('Morning', 'صباحي'), icon: Sun},
              {id: 'night', label: t('Night', 'ليلي'), icon: Moon},
              {id: 'auto', label: t('Auto time', 'تلقائي'), icon: RefreshCw},
            ] as Array<{id: ThemeMode; label: string; icon: typeof Sun}>).map((opt) => {
              const Icon = opt.icon;
              const active = preferences.themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onUpdatePreferences({themeMode: opt.id})}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/60 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/60 text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-5">
          <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
            {t('Hero nature scene', 'مشهد الطبيعة الرئيسي')}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {t(
              'Follow local time automatically or keep a favorite sky.',
              'اتركيه يتغير حسب الوقت تلقائيًا أو ثبّتي مشهداً تحبينه.',
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(['auto', 'dawn', 'morning', 'afternoon', 'sunset', 'night'] as Array<'auto' | TimeOfDay>).map((scene) => (
              <button
                key={scene}
                type="button"
                onClick={() => void onUpdatePreferences({timeOverride: scene})}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  preferences.timeOverride === scene
                    ? 'border-[var(--accent-lavender)] bg-[var(--accent-lavender)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {bi(SCENE_MODE_LABELS[scene])}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Personalization Form */}
      <form onSubmit={(e) => void handleSave(e)} className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
        <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
          {t('Daily personalization', 'التخصيص اليومي')}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Greeting name', 'الاسم في التحية')}
            </label>
            <input
              type="text"
              dir="auto"
              value={greetingName}
              onChange={(e) => setGreetingName(e.target.value)}
              maxLength={40}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Atmosphere note', 'عبارة الأجواء')}
            </label>
            <input
              type="text"
              dir="auto"
              value={atmosphereLabel}
              onChange={(e) => setAtmosphereLabel(e.target.value)}
              maxLength={80}
              placeholder={t('e.g., Soft breeze · Clear sky', 'مثال: نسيم هادئ · سماء صافية')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Daily water goal (ml)', 'هدف الماء اليومي (مل)')}
            </label>
            <input
              type="number"
              min={500}
              max={6000}
              step={250}
              value={waterGoalMl}
              onChange={(e) => setWaterGoalMl(Number(e.target.value))}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Glass size (ml)', 'حجم الكوب (مل)')}
            </label>
            <input
              type="number"
              min={100}
              max={1000}
              step={50}
              value={glassSizeMl}
              onChange={(e) => setGlassSizeMl(Number(e.target.value))}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm tabular-nums"
            />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? t('Saving...', 'جارٍ الحفظ...') : t('Save changes', 'حفظ التغييرات')}
          </button>
        </div>
      </form>

      {/* Install & Fonts */}
      <section className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
        <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
          {t('App & Typography', 'التطبيق والخطوط')}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {t(
            'Install YOUMI on your home screen for quick daily opening. Marhey, Quicksand, and Caveat load automatically from Google Fonts.',
            'ثبّتي يومي على شاشتك الرئيسية لفتحه يوميًا بسهولة. يُحمّل خط مرحي للعربية مع Quicksand و Caveat تلقائيًا.',
          )}
        </p>
        <div className="flex flex-col gap-3">
          <div className="max-w-xs">
            <PWAInstallButton showDesktopGuideLink />
          </div>
          <PWAUpdateCheckButton />
        </div>
      </section>

      {/* Starter Data Controls */}
      <section className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
        <h2 className="text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
          {t('Starter & planner data', 'البيانات والأمثلة')}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {t(
            "Start with a completely clean slate or reload YOUMI's gentle example entries whenever you like.",
            'ابدئي بصفحة نظيفة تمامًا أو أعيدي تحميل أمثلة يومي اللطيفة متى شئتِ.',
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-2 rounded-2xl border border-[#DC94A7]/50 bg-[#FAE7EC]/60 px-4 py-2.5 text-sm font-semibold text-[#8E3C54] dark:bg-[#443140] dark:text-[#F5C5D2]"
          >
            <Trash2 className="h-4 w-4" /> {t('Clear all planner data', 'مسح جميع البيانات')}
          </button>
          <button
            type="button"
            onClick={() => void onRestoreSampleData()}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)]"
          >
            <RefreshCw className="h-4 w-4" /> {t('Load example entries', 'تحميل أمثلة تجريبية')}
          </button>
        </div>
      </section>

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t('Clear all planner data?', 'مسح جميع بيانات المخطط؟')}
        subtitle={t(
          'This removes your tasks, events, habits, journal pages, goals, and logs from your account.',
          'سيتم حذف مهامك ومواعيدك وعاداتك وصفحات مذكراتك وأهدافك وسجلاتك من حسابك.',
        )}
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setConfirmClear(false)}
            className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="button"
            disabled={clearing}
            onClick={async () => {
              setClearing(true);
              try {
                await onClearAllData();
                setConfirmClear(false);
              } finally {
                setClearing(false);
              }
            }}
            className="rounded-2xl bg-[#B35D72] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {clearing ? t('Clearing...', 'جارٍ المسح...') : t('Yes, start fresh', 'نعم، ابدأي من جديد')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
