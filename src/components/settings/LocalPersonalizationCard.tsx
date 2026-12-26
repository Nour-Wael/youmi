import {Heart, Lock, Trash2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {getCompanionSettings, saveCompanionSettings} from '../../lib/localRepository.ts';
import {
  buildPersonalizedNotification,
  cleanPreferredName,
  resolveNotificationLanguage,
} from '../../lib/spiritualCompanion.ts';
import type {CompanionNotificationSettings, NotificationLanguage} from '../../types/planner.ts';

interface LocalPersonalizationCardProps {
  profileId: string;
  profileDisplayName?: string;
  externalSettings?: CompanionNotificationSettings;
  onSettingsChanged?: (next: CompanionNotificationSettings) => void;
  onNotify?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function LocalPersonalizationCard({
  profileId,
  profileDisplayName,
  externalSettings,
  onSettingsChanged,
  onNotify,
}: LocalPersonalizationCardProps) {
  const {t, mode} = useLanguage();
  const [settings, setSettings] = useState<CompanionNotificationSettings | null>(
    externalSettings ?? null,
  );
  const [nameDraft, setNameDraft] = useState(externalSettings?.preferredName ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (externalSettings) {
      setSettings(externalSettings);
      setNameDraft(externalSettings.preferredName ?? '');
      return;
    }
    let active = true;
    void (async () => {
      try {
        const loaded = await getCompanionSettings(profileId);
        if (!active) return;
        setSettings(loaded);
        setNameDraft(loaded.preferredName ?? '');
      } catch {
        // Keep null gracefully
      }
    })();
    return () => {
      active = false;
    };
  }, [profileId, externalSettings]);

  const savedName = cleanPreferredName(settings?.preferredName ?? '');
  const personalizeEnabled = settings?.personalizeNotifications ?? true;
  const effectiveLang: NotificationLanguage = resolveNotificationLanguage(
    settings?.notificationLanguage,
    mode,
  );

  const persist = async (patch: Partial<CompanionNotificationSettings>, message?: string) => {
    if (!settings) return;
    setSaving(true);
    try {
      const next: CompanionNotificationSettings = {
        ...settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const saved = await saveCompanionSettings(profileId, next);
      setSettings(saved);
      onSettingsChanged?.(saved);
      if (message) onNotify?.(message, 'success');
    } catch {
      onNotify?.(
        t('Could not save your local name.', 'تعذر حفظ الاسم محليًا.'),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveName = async () => {
    const cleaned = cleanPreferredName(nameDraft);
    setNameDraft(cleaned);
    await persist(
      {preferredName: cleaned},
      cleaned
        ? t('Name saved on this device only.', 'تم حفظ الاسم على هذا الجهاز فقط.')
        : t('Name cleared.', 'تم مسح الاسم.'),
    );
  };

  const handleDeleteName = async () => {
    setNameDraft('');
    await persist(
      {preferredName: ''},
      t('Your name was removed from this profile.', 'تم حذف الاسم من هذا الملف.'),
    );
  };

  const previewSample = buildPersonalizedNotification({
    category: 'morning_greeting',
    lang: effectiveLang,
    preferredName: savedName,
    personalizeEnabled,
    forceIncludeName: true,
  });

  const prayerPreview = buildPersonalizedNotification({
    category: 'prayer',
    lang: effectiveLang,
    preferredName: savedName,
    personalizeEnabled,
    forceIncludeName: true,
  });

  return (
    <section className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FAE7EC] text-[#B35D72] dark:bg-[#4B2D39] dark:text-[#F5C5D2]">
            <Heart className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('What should we call you?', 'بماذا تحبين أن نناديكِ؟')}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {t(
                'Optional first name or nickname for warm greetings and selected reminders.',
                'اسم أول أو لقب اختياري للتحيات الدافئة وبعض التذكيرات المختارة.',
              )}
              {profileDisplayName ? ` · ${profileDisplayName}` : ''}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
          <Lock className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
          {t('Stored on this device only', 'محفوظ على جهازكِ فقط')}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          dir="auto"
          maxLength={32}
          value={nameDraft}
          onChange={(e) => setNameDraft(e.target.value)}
          placeholder={t('Skip or enter your name (e.g. Nour)', 'اتركيه فارغًا أو اكتبي اسمكِ (مثال: نور)')}
          className="min-w-[200px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
        />
        <button
          type="button"
          disabled={saving || !settings}
          onClick={() => void handleSaveName()}
          className="cursor-pointer rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
        >
          {t('Save name', 'حفظ الاسم')}
        </button>
        {(savedName || nameDraft.trim()) && (
          <button
            type="button"
            disabled={saving || !settings}
            onClick={() => void handleDeleteName()}
            className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#DC94A7]/45 bg-[#FAE7EC]/60 px-3.5 py-2.5 text-xs font-semibold text-[#8E3C54] dark:bg-[#443140] dark:text-[#F5C5D2]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('Remove', 'حذف')}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface-soft)]/75 p-3.5">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {t('Personalize my notifications', 'تخصيص إشعاراتي باسمي')}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {t(
              'Uses your name occasionally and naturally. Never leaves this device or mixes between profiles.',
              'يستخدم اسمكِ بشكل طبيعي وغير متكرر. لا يُرسل للخادم ولا يُشارك مع أي ملف آخر.',
            )}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={personalizeEnabled}
          aria-label={t('Personalize my notifications', 'تخصيص إشعاراتي باسمي')}
          disabled={!settings || saving}
          onClick={() => void persist({personalizeNotifications: !personalizeEnabled})}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-45 ${
            personalizeEnabled ? 'bg-[var(--accent-lavender)]' : 'bg-[var(--border-subtle)]'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform ${
              personalizeEnabled
                ? 'translate-x-5.5 rtl:-translate-x-5.5'
                : 'translate-x-0.5 rtl:-translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {/* Strict Single-Language Notification Language Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[var(--text-secondary)]">
          {t('Notification message language', 'لغة نص الإشعارات')}
        </span>
        <div className="inline-flex rounded-xl bg-[var(--bg-surface-soft)] p-0.5 font-semibold">
          {(['ar', 'en'] as NotificationLanguage[]).map((lng) => (
            <button
              key={lng}
              type="button"
              onClick={() => void persist({notificationLanguage: lng})}
              className={`cursor-pointer rounded-lg px-3 py-1 transition-colors ${
                effectiveLang === lng
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-lavender)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {lng === 'ar' ? t('Arabic', 'العربية') : t('English', 'الإنجليزية')}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-2 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/50 p-3.5">
        <p className="text-[11px] font-bold text-[var(--text-muted)]">
          {t('Preview (single language only):', 'معاينة الإشعار (لغة واحدة فقط):')}
        </p>
        <p
          dir={previewSample.dir}
          className={`text-start text-xs font-semibold text-[var(--text-primary)] ${
            effectiveLang === 'ar' ? 'font-arabic leading-relaxed' : ''
          }`}
        >
          {previewSample.body}
        </p>
        <p
          dir={prayerPreview.dir}
          className={`text-start text-xs text-[var(--text-secondary)] ${
            effectiveLang === 'ar' ? 'font-arabic leading-relaxed' : ''
          }`}
        >
          {prayerPreview.body}
        </p>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {t(
          'Privacy: This name is saved strictly inside this local profile in IndexedDB. It is never uploaded to our server, never included in push subscriptions, and never shared with other profiles on this device.',
          'الخصوصية: يُحفظ هذا الاسم داخل هذا الملف المحلي في IndexedDB فقط. لا يُرسل أبدًا للخادم ولا يُدرج في اشتراكات الإشعارات ولا يُشارك مع أي ملف آخر على الجهاز.',
        )}
      </p>
    </section>
  );
}
